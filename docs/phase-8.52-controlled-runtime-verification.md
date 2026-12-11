# Phase 8.52 — Controlled Local Runtime Verification Report

**Date:** 2026-12-10  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Host-Isolation Limitation:** Host-level offline isolation remains **NOT VERIFIED**; do not claim telemetry safety.

---

## 1. Preflight Results (Phase 1)
- **Workspace:** `D:\SIH_26057_Release_Candidate` verified present (no `.git`); `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection` untouched (`62` git status entries).
- **Processes & ports:** Zero Python backend/training processes and zero listeners on `5173/5174/5176/8000/8001/8002/8004` prior to start.
- **Resources:** `164.69 GB` free on `D:`, `2.86 GB` free RAM of `15.73 GB`, `NVIDIA GeForce RTX 3050 Laptop GPU` (`3,962 MiB` free of `4,096 MiB`, driver `621.24`).
- **Pre-run SHA-256 checks:** `crab_pot best.pt` (`3af90d00...`), `pipeline best.pt` (`410d3ab6...`), `crab_pot_manifest_v1.csv` (`e404e08f...`), `scorer.py` (`222a0fbe...`), Phase 8.49 `metrics.json`/`report.md`, and Phase 8.50/8.51 docs all matched expected digests.

---

## 2. Backend Endpoint Results (Phase 2)
Started Uvicorn (`backend.app.main:app`) on `http://127.0.0.1:8004` with `YOLO_AUTOINSTALL=false`, `YOLO_OFFLINE=True`, `POWERSHELL_TELEMETRY_OPTOUT=1`, and `BACKEND_CORS_ORIGINS=http://127.0.0.1:5176,http://localhost:5173`.

| Endpoint | HTTP Status | Observed Response |
|---|---:|---|
| `GET /` | `200` | `message: "Underwater Marine Detection API"`, `problem_statement: "SIH 26057"`, `version: "1.1.0"`, route map |
| `GET /health` | `200` | `status: "ok"`, `backend_ready: true`, `model_manager_ready: true`, `model_loaded: false`, `active_model_id: null`, `device: null`, `available_model_count: 2`, `registered_model_count: 2` |
| `GET /models` | `200` | Returns `crab_pot` (`Crab-Pot`, `512`, `checkpoint_available: true`) and `pipeline` (`Pipeline`, `640`, `checkpoint_available: true`) |
| `OPTIONS /predict` (CORS) | `200` | Origin `http://127.0.0.1:5176` → `Access-Control-Allow-Origin: http://127.0.0.1:5176` |

---

## 3. Crab-Pot Runtime Inference (Phase 3)
Fixture: `test_inputs/crab_pot/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg` (`640 × 640`).

| Run | HTTP | Device | Backend `inference_time_ms` | Wall Time | Detections | Notes |
|---|---:|---|---:|---:|---:|---|
| `crab_pot` (`conf=0.25, iou=0.45`) | `200` | `cuda` | `10,829.23 ms` | `10,865.65 ms` | `0` (`[]`) | Cold checkpoint load + CUDA warmup |
| `crab_pot` (`conf=0.10, iou=0.45`) | `200` | `cuda` | `11.59 ms` | `28.59 ms` | `0` (`[]`) | Warm inference; consistent with Phase 8.34d1 (`Contact_0` had FP at `0.05`, none at `0.10`) |

---

## 4. Pipeline Runtime Inference (Phase 3)
Fixture: `test_inputs/pipeline_positive/HF_1693569397.779.png` (`5000 × 500`).

| Run | HTTP | Device | Backend `inference_time_ms` | Wall Time | Detections |
|---|---:|---|---:|---:|---|
| `pipeline` (`conf=0.25, iou=0.45`) | `200` | `cuda` | `382.88 ms` | `429.64 ms` | `1` (`DET-01`, `class_id: 0`, `class_name: "Pipeline"`, `confidence: 0.7803584337234497`, `bbox: {x1: 3452.705322265625, y1: 7.368326187133789, x2: 4034.29931640625, y2: 498.5191345214844}`) |

Model switch from `crab_pot` to `pipeline` succeeded cleanly on CUDA, and all returned JSON fields match the frontend's `api.js` / `SonarAnalysis.jsx` schema.

---

## 5. API Error Handling (Phase 4)

| Test Case | HTTP Status | Returned Detail / Behavior |
|---|---:|---|
| Invalid extension (`bad.xtf`) | `400` | `Unsupported image format. Upload PNG, JPG, JPEG, BMP, or WebP.` |
| Invalid image content (`fake.png`) | `400` | `Could not process the uploaded image.` *(see Section 9 note on `pi_heif`)* |
| Empty upload (`empty.png`, 0 B) | `400` | `Uploaded file is empty.` |
| Unknown `model_id` (`nonexistent`) | `404` | `Unknown model_id: nonexistent` |
| Confidence out of range (`1.5`) | `422` | `Input should be less than or equal to 1` |
| IoU out of range (`-0.1`) | `422` | `Input should be greater than or equal to 0` |
| Oversized upload (`15 MiB + 1 B`) | `413` | `Image exceeds the 15 MB upload limit.` |

---

## 6. Frontend Runtime Results (Phase 5)
- **Vite dev server:** Started cleanly (`VITE v8.3.5 ready in 705 ms` at `http://127.0.0.1:5176/`, `VITE_API_URL=http://127.0.0.1:8004`); `GET http://127.0.0.1:5176/` returned `HTTP 200` (`1,672` bytes).
- **Frontend Node unit tests:** `node --test src/services/api.test.js src/utils/inferenceDisplay.test.js` → **8/8 PASS** (`184.86 ms`; mocked `fetch` + utility scaling/validation).
- **Live Browser UI Verification:** **NOT TESTED** in Phase 8.52 — `chrome_devtools` MCP could not connect because Google Chrome was not running with remote debugging enabled (`DevToolsActivePort` ENOENT).

---

## 7. End-to-End Integration Results (Phase 6)

| Stage | Status | Evidence |
|---|---|---|
| Frontend dev server & CORS preflight (`5176` → `8004`) | **PASS** | `GET /` on `5176` HTTP `200`; `OPTIONS /predict` HTTP `200` with `Access-Control-Allow-Origin: http://127.0.0.1:5176`. |
| API request / FastAPI validation / Model selection / AIML CUDA inference / JSON response | **PASS** | Live `GET /`, `/health`, `/models`, 3 `/predict` runs (`crab_pot` + `pipeline`), and 7 error-handling checks all passed. |
| Frontend upload, live model switching, and bounding-box display in Chrome | **NOT TESTED** | `chrome_devtools` MCP unavailable (`DevToolsActivePort` ENOENT); covered only by 8/8 mocked Node unit tests and historical Phase 8.29F. |

---

## 8. Logs and Evidence Locations
- Backend Uvicorn session log (`task-557`, shut down after testing) & API test log (`task-560`).
- Vite dev server log (`task-566`, shut down after testing).
- Both Phase 8.52 services were cleanly terminated after verification.

---

## 9. Known Issues
1. **Ultralytics `Image.open` + missing `pi_heif` on corrupt PNG (`backend/app/main.py`):** In the Uvicorn log for `fake.png`, Ultralytics' monkey-patched `ultralytics/utils/patches.py:image_open` caught `UnidentifiedImageError` and attempted `from pi_heif import register_heif_opener`, raising `ModuleNotFoundError`. `main.py` caught it in the outer `except Exception` and still returned HTTP `400` (`"Could not process the uploaded image."`), rather than `"Uploaded file is not a valid supported image."`.
2. **Live browser UI verification:** Requires Chrome launched with remote debugging (`chrome://inspect/#remote-debugging`) or manual interactive check.
3. **Crab-Pot `0.25` default sensitivity:** Confirmed `0` detections at `0.25` on the Crab-Pot fixture (consistent with Phase 8.49/8.50).

---

## 10. Demo Readiness & 11. Final Readiness Matrix

| Area | Status | Basis |
|---|---|---|
| FastAPI backend & error handling | **PASS** | Live `200`/`400`/`404`/`413`/`422` verified on port `8004` + CORS `5176`. |
| AIML CUDA inference & switching | **PASS** | Live `crab_pot` (`cuda`) and `pipeline` (`cuda`, `0.7804`) verified. |
| Vite frontend server & unit tests | **PASS** | `HTTP 200` on `5176`, `8/8` Node tests pass. |
| Live Chrome UI interaction | **NOT TESTED** | Blocked by missing Chrome remote-debugging session (`DevToolsActivePort`). |
| Host-level offline isolation | **NOT VERIFIED** | Unverified outer host telemetry boundary. |

**Demo Readiness:** **CONDITIONALLY READY for local demonstration** (backend + AIML + CORS + Vite server verified live; complete a quick interactive browser click-through on `http://localhost:5173` / `5176` before presenting).

---

## 12. Files Modified & 13. Preservation Confirmation
- **Files modified:** **None.** Only this report (`docs\phase-8.52-controlled-runtime-verification.md`) was created.
- **Preservation confirmed:** `crab_pot best.pt` (`3af90d00...`), `pipeline best.pt` (`410d3ab6...`), `crab_pot_manifest_v1.csv` (`e404e08f...`), `scorer.py` (`222a0fbe...`), Phase 8.49 `metrics.json`, Phase 8.50/8.51 docs, and `G:` (`62` git status entries) are all verified unchanged.
