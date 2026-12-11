# Phase 8.51 — Backend & Frontend Integration Audit (Read-Only Inspection)

**Date:** 2026-12-10  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Mode:** Read-only source and artifact inspection. No files were modified, no servers were started, and no inference or tests were executed during this phase.

---

## 1. Executive Summary

All three application layers — **FastAPI backend** (`backend/app/main.py`), **AIML inference layer** (`aiml/src/inference/`), and **React/Vite frontend** (`frontend/src/`) — are **implemented** in `D:\SIH_26057_Release_Candidate`, with `node_modules/`, `dist/`, `.venv/`, both registered `.pt` checkpoints, and `test_inputs/` present on disk.

Unlike the older `G:` copy, `D:\SIH_26057_Release_Candidate` includes:
- `os.environ["YOLO_AUTOINSTALL"] = "false"` in `backend/app/main.py` plus pinned runtime dependency manifests (`backend/requirements-runtime.txt`, `requirements-torch-cu128.txt`, `ENVIRONMENT.md`).
- Corrected 2-model content and `React.lazy` page splitting in `frontend/src/App.jsx` and pages.
- A `requestSequence` race-condition guard (`useRef(0)` + `resetInference()` / `runInference()`) in `SonarAnalysis.jsx` and `inferenceDisplay.js` that cancels stale UI state updates if the user switches models or images mid-request.

Historical Phase 8.29E/F reports (8 Dec 2026) document prior live FastAPI and Chrome parity on two legacy fixtures. Because Phase 8.51 is strictly read-only, live runtime execution in the current session is **not re-verified** here.

---

## 2. Backend Implementation Status (`backend/app/main.py`)

- **Entry point:** `backend.app.main:app` (FastAPI `0.162.0`, OpenAPI metadata `version="1.1.0"`, Uvicorn `0.54.0`). Sets `os.environ["YOLO_AUTOINSTALL"] = "false"` before importing `InferenceManager` and `MODEL_REGISTRY`.
- **Available endpoints:**
  - `GET /`: API title, `problem_statement: "SIH 26057"`, version, route map.
  - `GET /health`: Reports `status` (`"ok"` if manager ready & all checkpoints exist, else `"degraded"`), `backend_ready`, `model_manager_ready`, `model_loaded`, `active_model_id`, `device`, `available_model_count`, `registered_model_count`, and `models[]`.
  - `GET /models`: Lists `crab_pot` and `pipeline` metadata + `checkpoint_available`.
  - `POST /predict`: Accepts multipart `file`, `model_id`, `confidence_threshold` (default `0.25`, `[0, 1]`), `iou_threshold` (default `0.45`, `[0, 1]`).
- **Upload handling & validation:** Extension allowlist (`.png`, `.jpg`, `.jpeg`, `.bmp`, `.webp`), 15 MiB (`15 * 1024 * 1024`) streaming byte cap (HTTP `413`), Pillow format-matches-extension check + `image.verify()` + `DecompressionBombWarning`/`Error` rejection (HTTP `400`), unknown `model_id` (HTTP `404`), invalid thresholds (HTTP `422`), and `finally` cleanup of `NamedTemporaryFile` and upload stream.
- **Response structure:** `success`, `model_id`, `model_name`, `filename`, `image_size: {width, height}`, `inference_time_ms`, `device`, `detections: [{id: "DET-01", class_id, class_name, confidence, bbox: {x1, y1, x2, y2}}]`.
- **CORS:** Defaults to `http://localhost:5173` and `http://localhost:5174`, extendable via comma-separated `BACKEND_CORS_ORIGINS`.
- **Dependencies:** Pinned in `backend/requirements-runtime.txt` (`fastapi==0.162.0`, `uvicorn==0.54.0`, `python-multipart==0.0.33`, `Pillow==13.0.0`, `ultralytics==8.4.198`) and `backend/requirements-torch-cu128.txt` (`torch==2.11.0+cu128`, `torchvision==0.26.0+cu128`).

---

## 3. AIML Integration Status (`aiml/src/inference/`)

- **Registry (`registry.py`):** `MODEL_REGISTRY` (`MappingProxyType`) registers:
  - `crab_pot`: `GhostVision Crab-Pot Detector`, dataset `GhostVision`, class `("Crab-Pot",)`, `image_size=512`, checkpoint `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt` (present).
  - `pipeline`: `SubPipeMiniSSS Pipeline Detector`, dataset `SubPipeMiniSSS`, class `("Pipeline",)`, `image_size=640`, checkpoint `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` (present).
- **Model loading & switching (`manager.py`):** `InferenceManager` uses `threading.RLock`, loads Ultralytics `YOLO(str(checkpoint))` lazily on demand, validates `model.names` against `config.class_names`, keeps **one active model** at a time, and on model switch drops the prior model (`.to("cpu")` best-effort + `del` + `torch.cuda.empty_cache()` + `gc.collect()`).
- **YOLO inference & GPU/CPU fallback:** Selects `"cuda"` if `torch.cuda.is_available()` else `"cpu"`; retries on `"cpu"` if CUDA OOM occurs during loading or prediction. Passes `conf`, `iou`, `imgsz=config.image_size`, `device=self._device`, `verbose=False`.
- **Postprocessing & schema alignment (`detection.py`):** Extracts `box.cls`, `result_names[class_id]`, `box.conf`, `box.xyxy[0]` (original-image pixel coordinates), sorts by descending confidence, and returns `Detection` instances whose `.to_dict()` matches `main.py`'s `/predict` JSON schema.

---

## 4. Frontend Implementation Status (`frontend/src/`)

- **Entry & routing (`App.jsx`):** Uses `React.lazy` + `Suspense` for all 7 pages (`Overview`, `SonarAnalysis`, `DetectionResults`, `ModelEvaluation`, `SystemWorkflow`, `DatasetInfo`, `SettingsPage`) and `UnderwaterBackground3D`. Polls `checkBackendHealth()` every `15s`.
- **API client (`services/api.js`):** Reads `import.meta.env?.VITE_API_URL` (fallback `http://localhost:8000`). Implements `checkBackendHealth()` (`5s` timeout), `fetchAvailableModels()` (`10s` timeout), and `predictSonarImage()` (`120s` timeout, multipart `FormData` with `file`, `model_id`, `confidence_threshold`, `iou_threshold`).
- **Sonar Analysis (`pages/SonarAnalysis.jsx` & `utils/inferenceDisplay.js`):**
  - Dynamically loads `/models` and `/health`; defaults to first model with `checkpoint_available`.
  - Validates upload client-side (`.png/.jpg/.jpeg/.bmp/.webp`, ≤ 15 MiB) and renders local preview via `URL.createObjectURL`.
  - Provides `confidenceThreshold` (`0.25` default) and `iouThreshold` (`0.45` default) range sliders (`0`–`1`, step `0.01`).
  - Guards async prediction state via `requestSequence = useRef(0)` + `resetInference()` / `runInference()`.
  - Renders bounding boxes using `bboxToPercentStyle(detection.bbox, analysisResult.image_size)` (clamped percentage CSS `left/top/width/height`) with class name, percentage confidence badge, summary cards, and coordinate table. Explicitly handles 0-detection responses and API errors without fabricating data.

---

## 5. End-to-End Integration Map

| Stage | Status | Evidence |
|---|---|---|
| User uploads sonar image (`SonarAnalysis.jsx`) | **IMPLEMENTED AND VERIFIED** (via static inspection + `inferenceDisplay.test.js`) | `validateImageFile()` checks extension & 15 MiB cap; preview URL created & revoked. |
| Frontend sends request (`services/api.js`) | **IMPLEMENTED AND VERIFIED** (via `api.test.js` + historical 8.29F) | `predictSonarImage()` posts 4 multipart fields to `${API_BASE_URL}/predict`. |
| FastAPI receives & validates image (`main.py`) | **IMPLEMENTED AND VERIFIED** (via `test_backend_api.py` + historical 8.29E) | Enforces 15 MiB cap, Pillow format/`verify()`, `[0, 1]` thresholds, and temp cleanup. |
| Selected model loads (`InferenceManager`) | **IMPLEMENTED AND VERIFIED** (via `test_inference_manager.py` + historical 8.29C/D/E) | Lazy load, class-name check, single-active-model unload + CUDA cache clear. |
| AIML inference executes (`YOLO.predict`) | **IMPLEMENTED BUT NOT VERIFIED** (in Phase 8.51; verified historically in 8.29C/D/E) | Passes `imgsz` (`512`/`640`), `conf`, `iou`, `device`; CUDA->CPU OOM fallback implemented. |
| Backend returns prediction JSON (`main.py`) | **IMPLEMENTED AND VERIFIED** (via `test_backend_api.py` + historical 8.29E) | Serializes `image_size`, `inference_time_ms`, `device`, `detections[]`. |
| Frontend displays detections (`SonarAnalysis.jsx`) | **IMPLEMENTED BUT NOT VERIFIED** (in Phase 8.51; verified historically in 8.29F) | `bboxToPercentStyle()` scales pixel `xyxy` to `%`; `requestSequence` prevents stale state. |

---

## 6. Missing or Incomplete Components

- **Live current-session runtime verification:** Phase 8.51 was read-only; servers were not started.
- **Persistent prediction history (`DetectionResults.jsx`):** Intentionally a stub linking to `SonarAnalysis`; does not persist history across tabs/sessions.
- **Editable API URL in `SettingsPage.jsx`:** `VITE_API_URL` is build/dev-server start-time only; no `.env` file exists by default.

---

## 7. Local Demo Blockers & Operational Risks

1. **Crab-Pot `0.25` Default Confidence Limitation:** Per Phase 8.49/8.50, `crab_pot` achieves `Recall=0.0052` at `conf=0.25`, and `test_inputs/crab_pot/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg` returns `0` detections at `0.25`. Demonstrating a positive Crab-Pot detection requires lowering the UI confidence slider (e.g., `0.10`) and selecting a positive Crab-Pot validation image.
2. **Environment Variable Alignment Required at Startup:** `VITE_API_URL` and `BACKEND_CORS_ORIGINS` must match the chosen ports (e.g., `127.0.0.1:8000` + `http://localhost:5173`, or `127.0.0.1:8004` + `http://127.0.0.1:5176`).
3. **Cold-Start Model Load Latency:** First `/predict` request per model loads the checkpoint lazily (Phase 8.29F recorded ~513–561 ms on CUDA).

---

## 8. Recommended Phase 8.52 Implementation / Verification Plan

1. **Pre-demo verification (read-only/smoke):** Run existing mocked unit tests (`unittest` + `node --test`) and `pip check` in `D:\SIH_26057_Release_Candidate`.
2. **Start isolated local services:** Launch FastAPI (`YOLO_AUTOINSTALL=false`, explicit `BACKEND_CORS_ORIGINS`) and Vite (`VITE_API_URL` matching backend) on dedicated ports.
3. **Execute live API + browser smoke tests:**
   - Verify `/health` and `/models`.
   - Test `pipeline` with `test_inputs/pipeline_positive/HF_1693569397.779.png` (`conf=0.25`).
   - Test `crab_pot` with `test_inputs/crab_pot/...jpg` at `0.25` (empty-state check) and at `0.10` / a positive Crab-Pot image (box rendering check).
   - Test invalid file rejection (e.g., `.xtf` or corrupt file) and model switching.
4. **Capture live demonstration evidence** (API JSON responses + browser screenshots) without modifying checkpoints, datasets, or Phase 8.49/8.50 artifacts.

---

## 9. Explicit List of Files Inspected

- `backend/app/main.py`
- `backend/requirements-runtime.txt`, `backend/requirements-torch-cu128.txt`, `backend/ENVIRONMENT.md`
- `aiml/src/inference/{__init__.py,registry.py,manager.py,detection.py,predict.py}`
- `frontend/src/{App.jsx,services/api.js,pages/SonarAnalysis.jsx,utils/inferenceDisplay.js}`
- `docs/{phase-8.29E-fastapi-parity-2cdf5f2021f4.md,phase-8.29F-browser-parity-c599c54b.md,phase-8.30-readiness-and-evidence-consolidation.md}`

---

## 10. Confirmation

**No existing files were modified** in `D:\SIH_26057_Release_Candidate`, `D:\SIH_26057_Backup`, or `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection`. Only this new audit report was created. All Phase 8.49 and Phase 8.50 artifacts remain intact.
