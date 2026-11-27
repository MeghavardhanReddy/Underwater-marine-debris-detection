"""Sonar inference compatibility adapter backed by the model manager."""

from __future__ import annotations

import logging
import sys
from pathlib import Path

from .detection import Detection
from .manager import InferenceManager
from .registry import MODEL_REGISTRY, PROJECT_ROOT

logger = logging.getLogger(__name__)
DEFAULT_MODEL_REL_PATH = MODEL_REGISTRY["pipeline"].checkpoint


class SonarPipelineDetector:
    """Backward-compatible pipeline-only wrapper around :class:`InferenceManager`.

    Existing callers can continue to construct this class and call
    ``predict(image_path)``. New integrations should use ``InferenceManager``
    and provide a model ID.
    """

    def __init__(
        self,
        model_path: str | Path | None = None,
        confidence_threshold: float = 0.25,
        iou_threshold: float = 0.45,
        image_size: int = 640,
    ) -> None:
        config = MODEL_REGISTRY["pipeline"]
        if model_path is not None:
            checkpoint = Path(model_path)
            if not checkpoint.is_absolute():
                checkpoint = PROJECT_ROOT / checkpoint
            config = type(config)(
                model_id=config.model_id,
                name=config.name,
                checkpoint=str(checkpoint),
                class_names=config.class_names,
                image_size=image_size,
            )
        elif image_size != config.image_size:
            config = type(config)(
                model_id=config.model_id,
                name=config.name,
                checkpoint=config.checkpoint,
                class_names=config.class_names,
                image_size=image_size,
            )
        self.manager = InferenceManager(
            registry={"pipeline": config},
            project_root=PROJECT_ROOT,
            confidence_threshold=confidence_threshold,
            iou_threshold=iou_threshold,
        )
        self.manager.load("pipeline")
        self.device = self.manager.device
        self.confidence_threshold = confidence_threshold
        self.iou_threshold = iou_threshold
        self.image_size = image_size

    @property
    def model(self):
        """Expose the loaded YOLO wrapper for legacy callers."""
        return self.manager._model

    def predict(self, image_path: str | Path) -> list[Detection]:
        detections = self.manager.predict("pipeline", image_path)
        self.device = self.manager.device
        return detections

    def close(self) -> None:
        self.manager.close()


if __name__ == "__main__":
    import sys

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    if len(sys.argv) < 2:
        print(f"Usage: python {Path(__file__).name} <image_path> [model_path]")
        raise SystemExit(1)

    image_path = sys.argv[1]
    checkpoint = sys.argv[2] if len(sys.argv) > 2 else None
    detector = SonarPipelineDetector(model_path=checkpoint)
    detections = detector.predict(image_path)
    if not detections:
        print("No detections.")
    for index, detection in enumerate(detections, start=1):
        print(
            f"[{index}] {detection.class_name} (id={detection.class_id}) "
            f"conf={detection.confidence:.4f} "
            f"bbox=({detection.x1:.1f}, {detection.y1:.1f}, "
            f"{detection.x2:.1f}, {detection.y2:.1f})"
        )

