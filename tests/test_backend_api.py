"""FastAPI contract and upload-validation tests with a mocked model manager."""

from __future__ import annotations

import io
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT / "backend"))

from app import main
from inference.detection import Detection


def png_bytes() -> bytes:
    stream = io.BytesIO()
    Image.new("RGB", (12, 8), color=(10, 20, 30)).save(stream, format="PNG")
    return stream.getvalue()


def jpeg_bytes() -> bytes:
    stream = io.BytesIO()
    Image.new("RGB", (12, 8), color=(10, 20, 30)).save(stream, format="JPEG")
    return stream.getvalue()


class BackendApiTests(unittest.TestCase):
    def setUp(self):
        self.manager = Mock()
        self.manager.active_model_id = None
        self.manager.device = "cpu"
        self.manager.predict.return_value = []
        self.manager_patch = patch.object(main, "inference_manager", self.manager)
        self.manager_patch.start()
        self.addCleanup(self.manager_patch.stop)
        self.client = TestClient(main.app)

    def valid_upload(self, filename="sonar.png", content=None):
        return {"file": (filename, content or png_bytes(), "image/png")}

    def post_prediction(self, *, filename="sonar.png", content=None, data=None):
        fields = {"model_id": "pipeline"}
        if data:
            fields.update(data)
        return self.client.post(
            "/predict", data=fields, files=self.valid_upload(filename, content)
        )

    def test_root_returns_api_information(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["problem_statement"], "SIH 26057")
        self.assertEqual(body["models"], "/models")

    def test_health_reports_manager_state_without_claiming_models_are_loaded(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["model_manager_ready"])
        self.assertFalse(body["model_loaded"])
        self.assertIsNone(body["active_model_id"])
        self.assertEqual(body["registered_model_count"], 2)

    def test_models_come_from_registry_and_include_metadata(self):
        response = self.client.get("/models")
        self.assertEqual(response.status_code, 200)
        models = {item["model_id"]: item for item in response.json()["models"]}
        self.assertEqual(models["crab_pot"]["dataset"], "GhostVision")
        self.assertEqual(models["crab_pot"]["task"], "detect")
        self.assertEqual(models["crab_pot"]["class_names"], ["Crab-Pot"])
        self.assertEqual(models["crab_pot"]["image_size"], 640)
        self.assertEqual(models["pipeline"]["dataset"], "SubPipeMiniSSS")
        self.assertEqual(models["pipeline"]["class_names"], ["Pipeline"])
        self.assertEqual(models["pipeline"]["image_size"], 640)

    def test_missing_image_is_rejected(self):
        response = self.client.post("/predict", data={"model_id": "pipeline"})
        self.assertEqual(response.status_code, 422)
        self.manager.predict.assert_not_called()

    def test_unsupported_extension_is_rejected(self):
        response = self.post_prediction(filename="sonar.xtf", content=b"not an image")
        self.assertEqual(response.status_code, 400)
        self.assertIn("PNG", response.json()["detail"])
        self.manager.predict.assert_not_called()

    def test_invalid_image_content_is_rejected(self):
        response = self.post_prediction(content=b"not a PNG")
        self.assertEqual(response.status_code, 400)
        self.assertIn("valid", response.json()["detail"])
        self.manager.predict.assert_not_called()

    def test_image_content_must_match_its_extension(self):
        response = self.post_prediction(filename="sonar.png", content=jpeg_bytes())
        self.assertEqual(response.status_code, 400)
        self.manager.predict.assert_not_called()

    def test_oversized_upload_is_rejected(self):
        content = b"x" * (main.MAX_UPLOAD_BYTES + 1)
        response = self.post_prediction(content=content)
        self.assertEqual(response.status_code, 413)
        self.assertIn("15 MB", response.json()["detail"])
        self.manager.predict.assert_not_called()

    def test_unknown_model_id_is_rejected(self):
        response = self.client.post(
            "/predict",
            data={"model_id": "unknown"},
            files=self.valid_upload(),
        )
        self.assertEqual(response.status_code, 404)
        self.manager.predict.assert_not_called()

    def test_thresholds_outside_zero_to_one_are_rejected(self):
        for data in (
            {"confidence_threshold": "1.1"},
            {"confidence_threshold": "-0.1"},
            {"iou_threshold": "1.1"},
            {"iou_threshold": "-0.1"},
        ):
            with self.subTest(data=data):
                response = self.post_prediction(data=data)
                self.assertEqual(response.status_code, 422)
        self.manager.predict.assert_not_called()

    def test_prediction_response_has_consistent_detection_schema(self):
        self.manager.active_model_id = "crab_pot"
        self.manager.device = "cuda"
        self.manager.predict.return_value = [
            Detection(0, "Crab-Pot", 0.93, 1, 2, 8, 10)
        ]
        response = self.client.post(
            "/predict",
            data={
                "model_id": "crab_pot",
                "confidence_threshold": "0.72",
                "iou_threshold": "0.31",
            },
            files=self.valid_upload("input.png"),
        )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(body["success"], True)
        self.assertEqual(body["model_id"], "crab_pot")
        self.assertEqual(body["model_name"], "GhostVision Crab-Pot Detector")
        self.assertEqual(body["filename"], "input.png")
        self.assertEqual(body["image_size"], {"width": 12, "height": 8})
        self.assertGreaterEqual(body["inference_time_ms"], 0)
        self.assertEqual(body["device"], "cuda")
        self.assertEqual(
            body["detections"],
            [
                {
                    "id": "DET-01",
                    "class_id": 0,
                    "class_name": "Crab-Pot",
                    "confidence": 0.93,
                    "bbox": {"x1": 1, "y1": 2, "x2": 8, "y2": 10},
                }
            ],
        )
        self.manager.predict.assert_called_once()
        args, kwargs = self.manager.predict.call_args
        self.assertEqual(args[0], "crab_pot")
        self.assertEqual(kwargs["confidence_threshold"], 0.72)
        self.assertEqual(kwargs["iou_threshold"], 0.31)
        self.assertFalse(Path(args[1]).exists(), "temporary upload should be removed")

    def test_no_detections_returns_an_empty_array(self):
        response = self.post_prediction()
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["detections"], [])


if __name__ == "__main__":
    unittest.main()
