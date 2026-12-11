# Backend API Documentation (`backend/app/main.py`)

- **Framework:** FastAPI `0.162.0` + Uvicorn `0.54.0` (Python `3.11.4`), `YOLO_AUTOINSTALL=false`.
- **Upload Limits & Validation:** Max `15 MiB` (`15 * 1024 * 1024`), allowed extensions `{.png, .jpg, .jpeg, .bmp, .webp}`, strict PIL format verification + `Image.verify()` + `DecompressionBombWarning` guard.
- **CORS:** Defaults to `http://localhost:5173, http://localhost:5174`; configurable via `BACKEND_CORS_ORIGINS`.

## Endpoints
- `GET /`: API metadata (`message`, `problem_statement: "SIH 26057"`, `version: "1.1.0"`).
- `GET /health`: Returns `status` (`ok` / `degraded`), `backend_ready`, `model_manager_ready`, `model_loaded`, `active_model_id`, `device`, `available_model_count`, `registered_model_count`, and per-model checkpoint availability.
- `GET /models`: Lists registered models from `MODEL_REGISTRY` (`model_id`, `model_name`, `dataset`, `task`, `class_names`, `image_size`, `checkpoint_available`).
- `POST /predict`: Accepts multipart `file`, `model_id`, `confidence_threshold` (`0.0–1.0`, default `0.25`), `iou_threshold` (`0.0–1.0`, default `0.45`). Returns `{ success, model_id, model_name, filename, image_size: { width, height }, inference_time_ms, device, detections: [{ id, class_id, class_name, confidence, bbox: { x1, y1, x2, y2 } }] }`.

## Teammate Backend Comparison (`origin/django-dual-model`, commit `e725d60`)

| Feature | Current FastAPI Backend | Teammate Django Backend (`e725d60`) | Better Implementation | Reason |
|---|---|---|---|---|
| **API Framework & Contracts** | FastAPI + Pydantic + `MODEL_REGISTRY` | Django + DRF + SQLite | **Current FastAPI** | Matches redesigned React frontend & `test_backend_api.py` without DB overhead |
| **Inference Honesty** | Real YOLO output only (`[]` on empty) | Includes simulated benchmark fallback | **Current FastAPI** | Never fabricates detections or hardcoded acoustic physics (`acoustic_physics.py`) |
| **Checkpoints & Resolution** | `crab_pot_v3` (`640`), `pipeline` (`640`) | Legacy `ghostvisionbest.pt` (`512`) | **Current FastAPI** | Uses verified Phase 8.60/8.63 registry & hashes |
| **GPU / OOM Handling** | Lazy single-model load + CUDA-to-CPU OOM retry | Dual CPU load | **Current FastAPI** | Safe on 4 GB VRAM GPUs (`test_inference_manager.py`) |
| **Upload Security** | 15 MiB stream cap + PIL format/bomb check | Basic serializer validation | **Current FastAPI** | Stronger malformed/spoofed file rejection |
| **Scan History** | Stateless backend + React session history | SQLite `/records/` persistence | **Hybrid (Session UI)** | Avoids DB migrations for inference-only setup while keeping UX |
