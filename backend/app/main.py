
"""FastAPI service for multi-model underwater sonar inference."""

from __future__ import annotations

import logging
import math
import os

# Prevent Ultralytics from modifying this environment at runtime.
os.environ["YOLO_AUTOINSTALL"] = "false"
import sys
import time
import warnings
from pathlib import Path
from tempfile import NamedTemporaryFile

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
AIML_SRC = PROJECT_ROOT / "aiml" / "src"
if str(AIML_SRC) not in sys.path:
    sys.path.insert(0, str(AIML_SRC))

from inference.manager import InferenceManager
from inference.registry import MODEL_REGISTRY

MAX_UPLOAD_BYTES = 15 * 1024 * 1024
UPLOAD_CHUNK_BYTES = 1024 * 1024
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".bmp", ".webp"}
EXPECTED_PIL_FORMAT = {
    ".png": "PNG",
    ".jpg": "JPEG",
    ".jpeg": "JPEG",
    ".bmp": "BMP",
    ".webp": "WEBP",
}
DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
)
EXTRA_CORS_ORIGINS = tuple(
    origin.strip()
    for origin in os.getenv("BACKEND_CORS_ORIGINS", "").split(",")
    if origin.strip()
)
CORS_ORIGINS = list(dict.fromkeys((*DEFAULT_CORS_ORIGINS, *EXTRA_CORS_ORIGINS)))

# One shared manager for the process. It loads models only when requested and
# owns the single-active-model / CUDA cleanup behavior from the AIML layer.
inference_manager: InferenceManager | None = InferenceManager(
    project_root=PROJECT_ROOT
)

app = FastAPI(
    title="Underwater Marine Detection API",
    description="SIH 26057 - Sonar image detection",
    version="1.1.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _model_status(config) -> dict:
    checkpoint = config.resolve_checkpoint(PROJECT_ROOT)
    return {
        "model_id": config.model_id,
        "model_name": config.name,
        "dataset": config.dataset,
        "task": config.task,
        "class_names": list(config.class_names),
        "image_size": config.image_size,
        "checkpoint_available": checkpoint.is_file(),
    }


@app.get("/")
def root():
    return {
        "message": "Underwater Marine Detection API",
        "problem_statement": "SIH 26057",
        "version": app.version,
        "docs": "/docs",
        "health": "/health",
        "models": "/models",
        "predict": "/predict",
    }


@app.get("/health")
def health_check():
    manager = inference_manager
    model_statuses = [_model_status(config) for config in MODEL_REGISTRY.values()]
    available_count = sum(item["checkpoint_available"] for item in model_statuses)
    manager_ready = manager is not None
    healthy = manager_ready and available_count == len(model_statuses)
    return {
        "status": "ok" if healthy else "degraded",
        "backend_ready": True,
        "model_manager_ready": manager_ready,
        "model_loaded": bool(manager and manager.active_model_id),
        "active_model_id": manager.active_model_id if manager else None,
        "device": manager.device if manager and manager.active_model_id else None,
        "available_model_count": available_count,
        "registered_model_count": len(MODEL_REGISTRY),
        "models": model_statuses,
    }


@app.get("/models")
def list_models():
    return {"models": [_model_status(config) for config in MODEL_REGISTRY.values()]}


@app.post("/predict")
def predict_sonar_image(
    file: UploadFile = File(...),
    model_id: str = Form(...),
    confidence_threshold: float = Form(0.25, ge=0.0, le=1.0),
    iou_threshold: float = Form(0.45, ge=0.0, le=1.0),
):
    manager = inference_manager
    if manager is None:
        file.file.close()
        raise HTTPException(status_code=503, detail="Model manager is unavailable.")
    if model_id not in MODEL_REGISTRY:
        file.file.close()
        raise HTTPException(status_code=404, detail=f"Unknown model_id: {model_id}")
    if not math.isfinite(confidence_threshold) or not 0.0 <= confidence_threshold <= 1.0:
        file.file.close()
        raise HTTPException(status_code=422, detail="confidence_threshold must be between 0 and 1.")
    if not math.isfinite(iou_threshold) or not 0.0 <= iou_threshold <= 1.0:
        file.file.close()
        raise HTTPException(status_code=422, detail="iou_threshold must be between 0 and 1.")

    filename = Path(file.filename or "").name
    suffix = Path(filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        file.file.close()
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Upload PNG, JPG, JPEG, BMP, or WebP.",
        )

    temp_path: Path | None = None
    try:
        with NamedTemporaryFile(delete=False, suffix=suffix) as temp:
            temp_path = Path(temp.name)
            total_bytes = 0
            while True:
                chunk = file.file.read(UPLOAD_CHUNK_BYTES)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail="Image exceeds the 15 MB upload limit.",
                    )
                temp.write(chunk)

        if total_bytes == 0:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")

        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(temp_path) as image:
                    if image.format != EXPECTED_PIL_FORMAT[suffix]:
                        raise ValueError("Image content does not match its extension")
                    image.verify()
                with Image.open(temp_path) as image:
                    width, height = image.size
                    image.load()
        except (
            UnidentifiedImageError,
            OSError,
            ValueError,
            Image.DecompressionBombError,
            Image.DecompressionBombWarning,
        ) as exc:
            raise HTTPException(
                status_code=400,
                detail="Uploaded file is not a valid supported image.",
            ) from exc

        config = MODEL_REGISTRY[model_id]
        start_time = time.perf_counter()
        try:
            detections = manager.predict(
                model_id,
                temp_path,
                confidence_threshold=confidence_threshold,
                iou_threshold=iou_threshold,
            )
        except FileNotFoundError as exc:
            logger.warning("Requested model checkpoint unavailable: %s", model_id)
            raise HTTPException(
                status_code=503,
                detail="The selected model checkpoint is unavailable.",
            ) from exc
        except Exception as exc:
            logger.exception("Prediction failed for model %s", model_id)
            raise HTTPException(
                status_code=500,
                detail="Prediction failed. Please try again or check backend logs.",
            ) from exc
        inference_time_ms = (time.perf_counter() - start_time) * 1000

        return {
            "success": True,
            "model_id": model_id,
            "model_name": config.name,
            "filename": filename,
            "image_size": {"width": width, "height": height},
            "inference_time_ms": round(inference_time_ms, 2),
            "device": manager.device,
            "detections": [
                {"id": f"DET-{index:02d}", **detection.to_dict()}
                for index, detection in enumerate(detections, start=1)
            ],
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Image request failed")
        raise HTTPException(
            status_code=400,
            detail="Could not process the uploaded image.",
        ) from exc
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)
        file.file.close()
