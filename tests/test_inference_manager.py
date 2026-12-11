"""Focused unit tests for the model registry and memory-aware manager."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "aiml" / "src"))

from inference.detection import Detection
from inference.manager import InferenceManager
from inference.registry import MODEL_REGISTRY, ModelConfig, get_model_config


class FakeBox:
    def __init__(self, class_id: int, confidence: float, coordinates):
        self.cls = SimpleNamespace(item=lambda: class_id)
        self.conf = SimpleNamespace(item=lambda: confidence)
        self.xyxy = [SimpleNamespace(tolist=lambda: coordinates)]


class FakeModel:
    def __init__(self, names, *, fail_cuda=False, boxes=None, predict_error=None):
        self.names = names
        self.fail_cuda = fail_cuda
        self.boxes = boxes or []
        self.predict_error = predict_error
        self.devices = []
        self.predict_kwargs = None

    def to(self, device):
        self.devices.append(device)
        if device == "cuda" and self.fail_cuda:
            raise FakeCudaOOM("CUDA out of memory")
        return self

    def predict(self, **kwargs):
        self.predict_kwargs = kwargs
        if self.predict_error is not None:
            error, self.predict_error = self.predict_error, None
            raise error
        return [SimpleNamespace(boxes=self.boxes, names=self.names)]


class FakeCudaOOM(RuntimeError):
    pass


class InferenceManagerTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.root = Path(self.tempdir.name)
        self.checkpoint = self.root / "weights.pt"
        self.checkpoint.write_bytes(b"test checkpoint placeholder")
        self.image = self.root / "image.png"
        self.image.write_bytes(b"test image placeholder")
        self.config = ModelConfig(
            model_id="sample",
            name="Sample Detector",
            checkpoint="weights.pt",
            class_names=("Sample",),
            image_size=512,
        )
        self.cpu_torch = SimpleNamespace(
            cuda=SimpleNamespace(is_available=lambda: False, empty_cache=lambda: None)
        )

    def tearDown(self):
        self.tempdir.cleanup()

    def manager(self, loader, *, registry=None):
        return InferenceManager(
            registry=registry or {"sample": self.config},
            project_root=self.root,
            model_loader=loader,
        )

    def test_registry_has_verified_paths_names_and_sizes(self):
        crab = get_model_config("crab_pot")
        pipeline = get_model_config("pipeline")
        self.assertEqual(
            crab.checkpoint,
            "runs/phase_8_60/crab_pot_v3/weights/best.pt",
        )
        self.assertEqual(crab.name, "GhostVision Crab-Pot Detector")
        self.assertTrue(crab.resolve_checkpoint().is_file())
        self.assertEqual(crab.class_names, ("Crab-Pot",))
        self.assertEqual(crab.image_size, 640)
        self.assertEqual(
            pipeline.checkpoint,
            "runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt",
        )
        self.assertEqual(pipeline.name, "SubPipeMiniSSS Pipeline Detector")
        self.assertTrue(pipeline.resolve_checkpoint().is_file())
        self.assertEqual(pipeline.class_names, ("Pipeline",))
        self.assertEqual(pipeline.image_size, 640)
        self.assertEqual(set(MODEL_REGISTRY), {"crab_pot", "pipeline"})

    def test_predict_passes_thresholds_and_returns_common_detection(self):
        box = FakeBox(0, 0.91, [1, 2, 30, 40])
        model = FakeModel({0: "Sample"}, boxes=[box])
        manager = self.manager(lambda _path: model)
        with patch("inference.manager._torch_module", return_value=self.cpu_torch):
            result = manager.predict(
                "sample", self.image, confidence_threshold=0.62, iou_threshold=0.38
            )

        self.assertEqual(len(result), 1)
        self.assertIsInstance(result[0], Detection)
        self.assertEqual(result[0].class_name, "Sample")
        self.assertEqual(result[0].to_dict()["bbox"]["x2"], 30.0)
        self.assertEqual(model.predict_kwargs["conf"], 0.62)
        self.assertEqual(model.predict_kwargs["iou"], 0.38)
        self.assertEqual(model.predict_kwargs["imgsz"], 512)

    def test_switching_models_unloads_previous_model(self):
        second_checkpoint = self.root / "second.pt"
        second_checkpoint.write_bytes(b"test checkpoint placeholder")
        configs = {
            "sample": self.config,
            "other": ModelConfig(
                "other", "Other Detector", str(second_checkpoint), ("Other",), 640
            ),
        }
        first = FakeModel({0: "Sample"})
        second = FakeModel({0: "Other"})
        models = iter([first, second])
        manager = self.manager(lambda _path: next(models), registry=configs)
        with patch("inference.manager._torch_module", return_value=self.cpu_torch):
            manager.predict("sample", self.image)
            manager.predict("other", self.image)
        self.assertEqual(manager.active_model_id, "other")
        self.assertGreaterEqual(first.devices.count("cpu"), 2)

    def test_class_name_mismatch_is_rejected(self):
        model = FakeModel({0: "Wrong Class"})
        manager = self.manager(lambda _path: model)
        with patch("inference.manager._torch_module", return_value=self.cpu_torch):
            with self.assertRaisesRegex(ValueError, "do not match"):
                manager.predict("sample", self.image)
        self.assertIsNone(manager.active_model_id)

    def test_missing_checkpoint_and_invalid_threshold_are_rejected(self):
        missing = ModelConfig("sample", "Sample", "missing.pt", ("Sample",), 512)
        manager = self.manager(lambda _path: FakeModel({0: "Sample"}), registry={"sample": missing})
        with self.assertRaises(FileNotFoundError):
            manager.predict("sample", self.image)
        with self.assertRaisesRegex(ValueError, "between 0 and 1"):
            InferenceManager(confidence_threshold=1.1)

    def test_cuda_load_oom_retries_on_cpu(self):
        first = FakeModel({0: "Sample"}, fail_cuda=True)
        second = FakeModel({0: "Sample"})
        models = iter([first, second])
        cuda_torch = SimpleNamespace(
            cuda=SimpleNamespace(
                is_available=lambda: True,
                empty_cache=lambda: None,
                OutOfMemoryError=FakeCudaOOM,
            )
        )
        manager = self.manager(lambda _path: next(models))
        with patch("inference.manager._torch_module", return_value=cuda_torch):
            manager.predict("sample", self.image)
        self.assertEqual(manager.device, "cpu")
        self.assertEqual(first.devices, ["cuda"])
        self.assertEqual(second.devices, ["cpu"])

    def test_cuda_prediction_oom_reloads_on_cpu_and_retries_once(self):
        first = FakeModel({0: "Sample"}, predict_error=FakeCudaOOM("CUDA out of memory"))
        second = FakeModel({0: "Sample"})
        models = iter([first, second])
        cuda_torch = SimpleNamespace(
            cuda=SimpleNamespace(
                is_available=lambda: True,
                empty_cache=lambda: None,
                OutOfMemoryError=FakeCudaOOM,
            )
        )
        manager = self.manager(lambda _path: next(models))
        with patch("inference.manager._torch_module", return_value=cuda_torch):
            manager.predict("sample", self.image)
        self.assertEqual(manager.active_model_id, "sample")
        self.assertEqual(manager.device, "cpu")
        self.assertEqual(second.predict_kwargs["device"], "cpu")


if __name__ == "__main__":
    unittest.main()
