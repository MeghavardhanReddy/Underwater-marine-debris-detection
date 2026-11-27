"""Central registry for the independently trained sonar detection models."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from types import MappingProxyType
from typing import Mapping


PROJECT_ROOT = Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class ModelConfig:
    """Configuration needed to load and run one detection checkpoint."""

    model_id: str
    name: str
    checkpoint: str
    class_names: tuple[str, ...]
    image_size: int
    dataset: str = ""
    task: str = "detect"

    def resolve_checkpoint(self, project_root: Path = PROJECT_ROOT) -> Path:
        """Resolve an absolute or project-root-relative checkpoint path."""
        path = Path(self.checkpoint)
        return path if path.is_absolute() else project_root / path


MODEL_REGISTRY: Mapping[str, ModelConfig] = MappingProxyType(
    {
        "crab_pot": ModelConfig(
            model_id="crab_pot",
            name="GhostVision Crab-Pot Detector",
            checkpoint=(
                "runs/detect/training_results/ghostvision_yolo_baseline/"
                "weights/best.pt"
            ),
            class_names=("Crab-Pot",),
            image_size=512,
            dataset="GhostVision",
        ),
        "pipeline": ModelConfig(
            model_id="pipeline",
            name="SubPipeMiniSSS Pipeline Detector",
            checkpoint=(
                "runs/detect/runs/detect/subpipe_pipeline_baseline/"
                "weights/best.pt"
            ),
            class_names=("Pipeline",),
            image_size=640,
            dataset="SubPipeMiniSSS",
        ),
    }
)


def get_model_config(model_id: str) -> ModelConfig:
    """Return a registered model configuration or raise a clear error."""
    try:
        return MODEL_REGISTRY[model_id]
    except KeyError as exc:
        raise ValueError(f"Unknown model_id: {model_id}") from exc
