"""
AIML Module Integration and Safe Loader Module.
SIH Problem Statement ID: 26057

Provides path discovery and safe module loading for the existing
AIML inference code located at aiml/src/inference/predict.py.

Guarantees:
1. Dynamically resolves aiml/src relative to Django settings.PROJECT_ROOT.
2. Avoids machine-specific or hardcoded absolute paths.
3. Does not fail or crash Django startup when optional ML libraries
   (such as ultralytics) are not yet installed.
4. Reports exact integration status honestly without faking live inference.
"""

import sys
import logging
import importlib.util
from pathlib import Path
from typing import Tuple, Any, Optional, Dict
from django.conf import settings

logger = logging.getLogger(__name__)


def configure_aiml_paths() -> Tuple[Path, Path]:
    """
    Configures sys.path dynamically from Django settings.
    Ensures aiml/src and aiml directories are available on Python's module search path.
    Idempotent and safe to call multiple times.
    """
    aiml_dir = getattr(settings, "AIML_DIR", settings.PROJECT_ROOT / "aiml")
    aiml_src = getattr(settings, "AIML_SRC_DIR", aiml_dir / "src")

    for p in (aiml_src, aiml_dir):
        p_str = str(p)
        if p.exists() and p_str not in sys.path:
            sys.path.insert(0, p_str)
            logger.debug("Added to sys.path: %s", p_str)

    return aiml_dir, aiml_src


def is_aiml_module_available() -> Tuple[bool, Optional[str]]:
    """
    Checks whether the existing AIML inference module (inference.predict)
    is discoverable on sys.path without executing top-level code that might
    fail on missing optional dependencies.
    """
    configure_aiml_paths()
    try:
        spec = importlib.util.find_spec("inference.predict")
        if spec is not None and spec.origin:
            return True, None
        return False, "inference.predict specification could not be located on sys.path"
    except Exception as e:
        return False, str(e)


def load_aiml_detector_class() -> Tuple[Optional[type], Optional[str]]:
    """
    Safely attempts to import a detector compatible with SonarPipelineDetector(model_path, image_size).
    Supports both legacy SonarPipelineDetector and origin/main InferenceManager+ModelConfig.
    """
    configure_aiml_paths()

    # First verify module spec can be found
    found, err = is_aiml_module_available()
    if not found:
        return None, err or "inference.predict module not found"

    try:
        from inference.predict import SonarPipelineDetector
    except ModuleNotFoundError as e:
        reason = f"Missing optional ML dependency: {e.name}"
        logger.info("AIML detector unavailable: %s", reason)
        return None, reason
    except ImportError as e:
        reason = f"Import error loading detector: {str(e)}"
        logger.warning(reason)
        return None, reason
    except Exception as e:
        reason = f"Unexpected error importing detector: {str(e)}"
        logger.error(reason)
        return None, reason

    # Check if origin/main InferenceManager + ModelConfig are present (supports non-pipeline classes like Crab-Pot)
    try:
        from inference.manager import InferenceManager
        from inference.registry import ModelConfig, PROJECT_ROOT

        class RegistryAwareDetectorAdapter:
            """Adapts origin/main InferenceManager for single-checkpoint dual-model orchestration."""

            def __init__(
                self,
                model_path: str | Path,
                confidence_threshold: float = 0.25,
                iou_threshold: float = 0.45,
                image_size: int = 640,
                class_names: Tuple[str, ...] = ("Pipeline",),
                model_id: str = "custom",
            ) -> None:
                checkpoint = Path(model_path)
                if not checkpoint.is_absolute():
                    checkpoint = PROJECT_ROOT / checkpoint
                config = ModelConfig(
                    model_id=model_id,
                    name=model_id,
                    checkpoint=str(checkpoint),
                    class_names=class_names,
                    image_size=image_size,
                )
                self.manager = InferenceManager(
                    registry={model_id: config},
                    project_root=PROJECT_ROOT,
                    confidence_threshold=confidence_threshold,
                    iou_threshold=iou_threshold,
                )
                self.manager.load(model_id)
                self._model_id = model_id
                self.device = self.manager.device
                self.confidence_threshold = confidence_threshold
                self.iou_threshold = iou_threshold
                self.image_size = image_size

            @property
            def model(self):
                return self.manager._model

            def predict(self, image_path: str | Path):
                detections = self.manager.predict(
                    self._model_id,
                    image_path,
                    confidence_threshold=self.confidence_threshold,
                    iou_threshold=self.iou_threshold,
                )
                self.device = self.manager.device
                return detections

        return RegistryAwareDetectorAdapter, None
    except ImportError:
        return SonarPipelineDetector, None


def get_aiml_integration_status() -> Dict[str, Any]:
    """
    Returns diagnostic status of the AIML module integration.
    """
    aiml_dir, aiml_src = configure_aiml_paths()
    module_found, module_err = is_aiml_module_available()
    detector_cls, load_err = load_aiml_detector_class()

    return {
        "aiml_dir": str(aiml_dir),
        "aiml_src": str(aiml_src),
        "module_discovered": module_found,
        "detector_class_available": detector_cls is not None,
        "status_reason": load_err if not detector_cls else "Detector class successfully loaded",
    }
