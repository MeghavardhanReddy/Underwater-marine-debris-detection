"""Memory-aware inference manager for the registered YOLO checkpoints."""

from __future__ import annotations

import gc
import ctypes
import importlib.util
import logging
import math
import os
import threading
from pathlib import Path
from typing import Callable, Mapping

from .detection import Detection
from .registry import MODEL_REGISTRY, PROJECT_ROOT, ModelConfig

logger = logging.getLogger(__name__)
_TORCH_DLL_DIRECTORY_HANDLES: list[object] = []
_TORCH_DLL_HANDLES: list[object] = []


def _default_model_loader(checkpoint: str):
    # Keep Ultralytics loading lazy so importing the registry stays lightweight.
    from ultralytics import YOLO

    return YOLO(checkpoint)


def _torch_module():
    if os.name == "nt":
        spec = importlib.util.find_spec("torch")
        if spec is not None and spec.origin:
            library_dir = Path(spec.origin).parent / "lib"
            if library_dir.is_dir():
                # On some Windows installs, loading torch's CUDA DLLs in the
                # loader's filesystem order fails with WinError 1114. Preload
                # the installed libraries in a stable order before torch's
                # own extension loader runs.
                _TORCH_DLL_DIRECTORY_HANDLES.append(
                    os.add_dll_directory(str(library_dir))
                )
                _TORCH_DLL_HANDLES.extend(
                    ctypes.WinDLL(str(dll_path))
                    for dll_path in sorted(library_dir.glob("*.dll"))
                )
    import torch

    return torch


class InferenceManager:
    """Load one model at a time and run threshold-configurable inference.

    The manager serializes load, prediction, and unload operations. A model
    switch drops the prior model and clears the CUDA cache before loading the
    requested checkpoint. CUDA OOM during loading retries on CPU; OOM during
    prediction reloads the selected checkpoint on CPU and retries once.
    """

    def __init__(
        self,
        registry: Mapping[str, ModelConfig] = MODEL_REGISTRY,
        *,
        project_root: str | Path = PROJECT_ROOT,
        model_loader: Callable[[str], object] | None = None,
        confidence_threshold: float = 0.25,
        iou_threshold: float = 0.45,
    ) -> None:
        self.registry = registry
        self.project_root = Path(project_root)
        self.model_loader = model_loader or _default_model_loader
        self.confidence_threshold = self._validate_threshold(
            confidence_threshold, "confidence_threshold"
        )
        self.iou_threshold = self._validate_threshold(iou_threshold, "iou_threshold")
        self._lock = threading.RLock()
        self._active_model_id: str | None = None
        self._model = None
        self._device = "cpu"

    @property
    def active_model_id(self) -> str | None:
        return self._active_model_id

    @property
    def device(self) -> str:
        return self._device

    @staticmethod
    def _validate_threshold(value: float, name: str) -> float:
        try:
            result = float(value)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"{name} must be a number between 0 and 1") from exc
        if not math.isfinite(result) or not 0.0 <= result <= 1.0:
            raise ValueError(f"{name} must be between 0 and 1")
        return result

    def _config(self, model_id: str) -> ModelConfig:
        if model_id not in self.registry:
            # Match the public registry helper's error while supporting injected
            # registries in tests and future deployments.
            raise ValueError(f"Unknown model_id: {model_id}")
        return self.registry[model_id]

    def _checkpoint(self, config: ModelConfig) -> Path:
        path = Path(config.checkpoint)
        if not path.is_absolute():
            path = self.project_root / path
        if not path.is_file():
            raise FileNotFoundError(f"Model checkpoint not found: {path}")
        return path

    @staticmethod
    def _normalize_names(names) -> dict[int, str]:
        if isinstance(names, (list, tuple)):
            return dict(enumerate(str(name) for name in names))
        if isinstance(names, dict):
            try:
                return {int(key): str(value) for key, value in names.items()}
            except (TypeError, ValueError) as exc:
                raise ValueError("Model class names must use integer class IDs") from exc
        raise ValueError("Model checkpoint does not expose class names")

    def _validate_model_names(self, model, config: ModelConfig) -> None:
        actual = self._normalize_names(getattr(model, "names", None))
        expected = dict(enumerate(config.class_names))
        if actual != expected:
            raise ValueError(
                f"Checkpoint class names for {config.model_id!r} do not match "
                f"the registry: expected {expected}, found {actual}"
            )

    @staticmethod
    def _is_cuda_oom(error: BaseException) -> bool:
        try:
            torch = _torch_module()
            oom_type = getattr(torch.cuda, "OutOfMemoryError", ())
            if oom_type and isinstance(error, oom_type):
                return True
        except (ImportError, AttributeError):
            pass
        message = str(error).lower()
        return "out of memory" in message and ("cuda" in message or "gpu" in message)

    @staticmethod
    def _clear_cuda_cache() -> None:
        try:
            torch = _torch_module()
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
        except (ImportError, RuntimeError):
            logger.debug("Could not clear CUDA cache", exc_info=True)
        gc.collect()

    def _drop_model(self) -> None:
        model, self._model = self._model, None
        self._active_model_id = None
        self._device = "cpu"
        if model is not None:
            # Best effort only; deleting the reference and collecting also
            # handles wrappers whose .cpu() operation fails during OOM.
            try:
                model.to("cpu")
            except Exception:
                logger.debug("Model CPU move during unload failed", exc_info=True)
            del model
        self._clear_cuda_cache()

    def close(self) -> None:
        """Unload the active model and release cached GPU memory."""
        with self._lock:
            self._drop_model()

    def load(self, model_id: str) -> None:
        """Explicitly load a model while keeping at most one model active."""
        config = self._config(model_id)
        checkpoint = self._checkpoint(config)
        with self._lock:
            self._ensure_loaded(config, checkpoint)

    def _load_on_device(self, config: ModelConfig, checkpoint: Path, device: str):
        model = self.model_loader(str(checkpoint))
        model.to(device)
        self._validate_model_names(model, config)
        self._model = model
        self._active_model_id = config.model_id
        self._device = device
        logger.info("Loaded %s on %s", config.model_id, device)

    def _ensure_loaded(self, config: ModelConfig, checkpoint: Path) -> None:
        if self._active_model_id == config.model_id and self._model is not None:
            return
        if self._model is not None:
            self._drop_model()

        try:
            torch = _torch_module()
            device = "cuda" if torch.cuda.is_available() else "cpu"
        except ImportError:
            device = "cpu"

        try:
            self._load_on_device(config, checkpoint, device)
        except Exception as exc:
            # A failed or mismatched partial load must not remain active.
            self._drop_model()
            if device != "cuda" or not self._is_cuda_oom(exc):
                raise
            logger.warning("CUDA OOM loading %s; retrying on CPU", config.model_id)
            self._load_on_device(config, checkpoint, "cpu")

    @staticmethod
    def _scalar(value) -> float:
        if hasattr(value, "item"):
            value = value.item()
        return float(value)

    def _run_prediction(
        self,
        image_path: Path,
        config: ModelConfig,
        confidence: float,
        iou: float,
    ) -> list[Detection]:
        results = self._model.predict(
            source=str(image_path),
            conf=confidence,
            iou=iou,
            imgsz=config.image_size,
            device=self._device,
            verbose=False,
        )
        detections: list[Detection] = []
        for result in results:
            boxes = getattr(result, "boxes", None)
            if boxes is None:
                continue
            result_names = self._normalize_names(
                getattr(result, "names", config.class_names)
            )
            for box in boxes:
                class_id = int(self._scalar(box.cls))
                class_name = result_names.get(class_id)
                if class_name is None:
                    raise ValueError(f"Prediction returned unknown class ID {class_id}")
                coordinates = box.xyxy[0]
                if hasattr(coordinates, "tolist"):
                    coordinates = coordinates.tolist()
                x1, y1, x2, y2 = (float(value) for value in coordinates)
                detections.append(
                    Detection(
                        class_id=class_id,
                        class_name=class_name,
                        confidence=self._scalar(box.conf),
                        x1=x1,
                        y1=y1,
                        x2=x2,
                        y2=y2,
                    )
                )
        detections.sort(key=lambda detection: detection.confidence, reverse=True)
        return detections

    def predict(
        self,
        model_id: str,
        image_path: str | Path,
        *,
        confidence_threshold: float | None = None,
        iou_threshold: float | None = None,
    ) -> list[Detection]:
        """Run one image through a registered model with per-call thresholds."""
        confidence = self._validate_threshold(
            self.confidence_threshold
            if confidence_threshold is None
            else confidence_threshold,
            "confidence_threshold",
        )
        iou = self._validate_threshold(
            self.iou_threshold if iou_threshold is None else iou_threshold,
            "iou_threshold",
        )
        config = self._config(model_id)
        checkpoint = self._checkpoint(config)
        image = Path(image_path)
        if not image.is_file():
            raise FileNotFoundError(f"Image not found: {image}")

        with self._lock:
            self._ensure_loaded(config, checkpoint)
            try:
                detections = self._run_prediction(image, config, confidence, iou)
            except Exception as exc:
                if self._device != "cuda" or not self._is_cuda_oom(exc):
                    raise
                logger.warning(
                    "CUDA OOM predicting with %s; reloading on CPU", model_id
                )
                self._drop_model()
                self._load_on_device(config, checkpoint, "cpu")
                detections = self._run_prediction(image, config, confidence, iou)

        logger.info("Found %d detection(s) in %s", len(detections), image.name)
        return detections
