"""Inference registry, manager, and shared result types."""

from .detection import Detection
from .manager import InferenceManager
from .predict import SonarPipelineDetector
from .registry import MODEL_REGISTRY, ModelConfig, get_model_config

__all__ = [
    "Detection",
    "InferenceManager",
    "MODEL_REGISTRY",
    "ModelConfig",
    "SonarPipelineDetector",
    "get_model_config",
]
