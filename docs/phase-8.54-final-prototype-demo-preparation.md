# Phase 8.54 — Final Prototype Demo Preparation and Reproducible Walkthrough

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Active Workspace:** `D:\SIH_26057_Release_Candidate`  
**Mode:** Read-only inspection + new documentation only (no source/config changes, no inference, no training, no Phase 8.23 validation fixtures used).

---

## 1. Demo Fixture Inventory

All fixtures below reside strictly inside `D:\SIH_26057_Release_Candidate\test_inputs\` (none are drawn from the Phase 8.23 validation set):

| Category | Relative Path | Model ID | Image Dimensions | Label File & Contents |
|---|---|---|---:|---|
| **Pipeline Positive** | `test_inputs/pipeline_positive/HF_1693569397.779.png` | `pipeline` | `5000 × 500` | `HF_1693569397.779.txt` (37 B, 1 class-`0` box) |
| **Crab-Pot Sample** | `test_inputs/crab_pot/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg` | `crab_pot` | `640 × 640` | `Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.txt` (115 B, 3 class-`0` boxes) |
| **Empty-Label Pipeline Sample** | `test_inputs/pipeline/HF_1693569222.750.png` | `pipeline` | `5000 × 500` | `HF_1693569222.750.txt` (0 B, empty label) |
| **Invalid Non-Image File** | `test_inputs/pipeline/HF_1693569222.750.txt` | Any | N/A (`0 B` `.txt`) | N/A |

---

## 2. Verified and Unverified Fixture Outcomes

| Fixture | Documented Runtime Outcome | Verification Status | Demo Suitability |
|---|---|---|---|
| `test_inputs/pipeline_positive/HF_1693569397.779.png` | **Phase 8.52 & 8.53 (`conf=0.25, iou=0.45`, CUDA):** `HTTP 200`, `308.1–382.88 ms`, `1` detection (`DET-01`, `Pipeline`, confidence `0.7803584337234497`, bbox `{x1: 3452.71, y1: 7.37, x2: 4034.30, y2: 498.52}`). | **VERIFIED** (API + AIML inference) | **Suitable (Primary Positive Demo)** |
| `test_inputs/crab_pot/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg` | **Phase 8.52 & 8.53 (`conf=0.25`, CUDA):** `HTTP 200`, `0` detections (`[]`). **Phase 8.52 (`conf=0.10`, CUDA):** `HTTP 200`, `11.59 ms` warm inference, `0` detections (`[]`). Consistent with Phase 8.34d1 (FP only at `0.05`, none at `0.10`). | **VERIFIED** (API + AIML inference) | **Suitable (with honest disclosure)** — demonstrates `crab_pot` switching, fast CUDA inference, and baseline sensitivity limitation (`0` detections at `0.25` and `0.10`). Do **not** claim a Crab-Pot detection on this file. |
| `test_inputs/pipeline/HF_1693569222.750.png` | Empty-label file (`0 B`), **not executed** through `/predict` in Phase 8.52 or 8.53. | **NOT TESTED / ASSUMED** (label is empty, runtime model output is unverified) | **Optional secondary check only** — if uploaded live, report the actual observed backend output rather than assuming zero detections. |
| `test_inputs/pipeline/HF_1693569222.750.txt` | **Phase 8.53 (`/predict`):** `HTTP 400`, `{"detail": "Unsupported image format. Upload PNG, JPG, JPEG, BMP, or WebP."}`. Client-side `validateImageFile()` also rejects non-image extensions before upload. | **VERIFIED** (API); client-side validation verified via Phase 8.52 unit tests (`8/8`) | **Suitable** for invalid-input error-handling demo. |

---

## 3. Demo Configuration

All values below reflect the existing unmodified codebase in `D:\SIH_26057_Release_Candidate`:

- **Backend URL:** `http://127.0.0.1:8004` (local demo port used in Phases 8.52–8.53; FastAPI default fallback in `frontend/src/services/api.js` is `http://localhost:8000` when `VITE_API_URL` is unset).
- **Frontend URL:** `http://127.0.0.1:5176` (local demo port used in Phases 8.52–8.53).
- **Environment Variables (passed per-shell at launch; no `.env` file exists by default):**
  - Backend:
    - `YOLO_AUTOINSTALL=false` (also enforced in `backend/app/main.py` before AIML imports)
    - `YOLO_OFFLINE=True`
    - `POWERSHELL_TELEMETRY_OPTOUT=1`
    - `BACKEND_CORS_ORIGINS=http://127.0.0.1:5176` (extends default `http://localhost:5173,http://localhost:5174`)
  - Frontend:
    - `VITE_API_URL=http://127.0.0.1:8004`
- **Registered Models (`aiml/src/inference/registry.py`):**
  1. `pipeline` — **SubPipeMiniSSS Pipeline Detector** (`dataset: SubPipeMiniSSS`, `class_names: ("Pipeline",)`, `image_size: 640`, checkpoint: `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt`)
  2. `crab_pot` — **GhostVision Crab-Pot Detector** (`dataset: GhostVision`, `class_names: ("Crab-Pot",)`, `image_size: 512`, checkpoint: `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt`)
- **UI & API Threshold Defaults (`SonarAnalysis.jsx` / `backend/app/main.py`):**
  - `confidence_threshold`: `0.25` (valid range `[0.0, 1.0]`, UI slider step `0.01`)
  - `iou_threshold`: `0.45` (valid range `[0.0, 1.0]`, UI slider step `0.01`)
- **Upload Limits:** Max `15 MiB` (`15 * 1024 * 1024` bytes); allowed formats `.png`, `.jpg`, `.jpeg`, `.bmp`, `.webp`.
- **GPU/CPU Behavior (`InferenceManager`):** Automatically selects `"cuda"` if `torch.cuda.is_available()` else `"cpu"`, keeps one active model loaded at a time, clears CUDA cache on model switch, and falls back to `"cpu"` on CUDA OOM.

---

## 4. Manual Walkthrough (14 Steps)

1. **Start Backend (Terminal 1):**
   ```powershell
   Set-Location "D:\SIH_26057_Release_Candidate"
   $env:YOLO_AUTOINSTALL = "false"
   $env:YOLO_OFFLINE = "True"
   $env:POWERSHELL_TELEMETRY_OPTOUT = "1"
   $env:BACKEND_CORS_ORIGINS = "http://127.0.0.1:5176"
   .\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8004
   ```
2. **Verify Backend Health (Terminal 2 or Browser):**
   Open `http://127.0.0.1:8004/health` and `http://127.0.0.1:8004/models` and confirm `"status": "ok"`, `"model_manager_ready": true`, and `"checkpoint_available": true` for both `crab_pot` and `pipeline`.
3. **Start Frontend (Terminal 2):**
   ```powershell
   Set-Location "D:\SIH_26057_Release_Candidate\frontend"
   $env:VITE_API_URL = "http://127.0.0.1:8004"
   npm run dev -- --host 127.0.0.1 --port 5176
   ```
4. **Open Dashboard:**
   Navigate to `http://127.0.0.1:5176/` in a desktop browser. Confirm the header shows `FastAPI Online` and `API LINK CONNECTED`, then click **Sonar Analysis** in the sidebar.
5. **Select Pipeline Model:**
   In the model selector, choose **SubPipeMiniSSS Pipeline Detector** (`pipeline`, `imgsz=640`). Leave sliders at defaults (`Confidence = 0.25`, `IoU = 0.45`).
6. **Upload Verified Pipeline Fixture:**
   Select `D:\SIH_26057_Release_Candidate\test_inputs\pipeline_positive\HF_1693569397.779.png` (`5000 × 500`).
7. **Run & Observe Prediction + Bounding Box:**
   Click Run Analysis. Confirm the loading indicator appears and the bounding box renders on the right-hand portion of the wide sonar strip (`x1 ≈ 3452.7, x2 ≈ 4034.3`).
8. **Record Class and Confidence:**
   Verify the detection card/table displays `DET-01`, class **`Pipeline`**, confidence **`~78.0%`** (`0.7804`), and device **`cuda`** (or `cpu` if GPU is unavailable).
9. **Select Crab-Pot Model:**
   Switch the model selector to **GhostVision Crab-Pot Detector** (`crab_pot`, `imgsz=512`). Point out that switching models resets prior detections cleanly (`resetInference`) and unloads the previous model from GPU memory on the next backend call.
10. **Upload Crab-Pot Fixture:**
    Select `D:\SIH_26057_Release_Candidate\test_inputs\crab_pot\Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg` (`640 × 640`) and run inference at default `Confidence = 0.25`.
11. **Explain Zero-Detection Result Honestly:**
    Observe `0` detections returned cleanly (no fabricated boxes). Explain that Phase 8.49/8.50 development validation proved the `crab_pot` YOLOv8n baseline has low confidence calibration (`max = 0.3197`, `Recall = 0.0052` at `0.25`), so missing targets at `0.25` is an expected measured limitation of the current baseline.
12. **Adjust Confidence to `0.10` (Development Sensitivity Demonstration):**
    Lower the UI confidence slider from `0.25` to **`0.10`** and re-run. Disclose clearly to faculty that `0.10` is a **development/diagnostic setting** (Phase 8.50 best F1 `0.4333` on the dev validation split) rather than a deployment threshold, and note that on this specific `Contact_0` fixture it also returns `0` detections (`11.59 ms` warm GPU inference).
13. **Demonstrate Invalid File Handling:**
    Select `D:\SIH_26057_Release_Candidate\test_inputs\pipeline\HF_1693569222.750.txt` (by switching the file dialog filter to *All Files* or drag-and-drop) to show client-side format rejection (`Unsupported image format`), or send `.txt` to `http://127.0.0.1:8004/docs` (`/predict`) to show backend `HTTP 400` rejection.
14. **Explain Current Model & Evaluation Limitations:**
    Summarize the Phase 8.49–8.53 caveats transparently (see Section 7).

---

## 5. 5–10 Minute Faculty Presentation Script

- **[0:00–1:00] Problem Statement & Why Side-Scan Sonar:**
  *"Our capstone, SIH 26057, addresses automated detection of underwater marine debris and seabed anomalies—specifically derelict crab pots and subsea pipelines—using side-scan sonar (SSS) imagery. Optical cameras fail in turbid or deep water due to light attenuation, whereas side-scan sonar maps acoustic backscatter across wide seabed swaths regardless of water clarity."*
- **[1:00–2:30] AI/ML Approach & Two-Model Architecture:**
  *"Rather than forcing two distinct sonar domains and resolutions into one mixed model, we built a modular two-model YOLOv8n architecture managed by a central `MODEL_REGISTRY` and single-active-model `InferenceManager`: `SubPipeMiniSSS` (`pipeline`, `imgsz=640`) for wide-swath `5000×500` pipeline tracks, and `GhostVision` (`crab_pot`, `imgsz=512`) for high-frequency `640×640` crab-pot contacts. The manager loads checkpoints lazily on CUDA with automatic CPU OOM fallback."*
- **[2:30–3:30] Backend & Frontend Integration:**
  *"The backend uses FastAPI (`backend/app/main.py`) with `YOLO_AUTOINSTALL=false`, strict 15 MiB upload limits, Pillow image verification, and percentage-normalized `xyxy` bounding-box serialization. The React 19 + Vite 8 dashboard connects over CORS, polls `/health`, exposes live confidence/IoU sliders, and uses a `requestSequence` ref guard to prevent stale async responses when switching models."*
- **[3:30–6:30] Live Demonstration Sequence:**
  Run Steps 4–13 above: show `FastAPI Online`, run `pipeline` (`HF_1693569397.779.png` → `Pipeline` at `~78.0%`), switch to `crab_pot` (`Contact_0...jpg` → `0` detections at `0.25` and `0.10`), and show invalid `.txt` rejection.
- **[6:30–8:00] Verified Evaluation Metrics & Honest Limitations:**
  *"In Phase 8.49, we ran a hash-verified, manifest-bound development validation of GhostVision on all `749` Phase 8.23 validation images (`955` boxes, `148` empty frames). At `conf=0.10, IoU=0.50`, it reached `F1=0.4333` (`Precision=0.3645`, `Recall=0.5340`); at `conf=0.05`, recall reached `0.7864` with `1,881` FPs; at default `0.25`, recall collapsed to `0.0052`. Critically, `516/749` images overlap legacy training, so this is development validation only—not independent acceptance testing."*
- **[8:00–9:00] Future Improvements:**
  *"Next steps are acquiring recording-isolated independent acceptance datasets, retraining GhostVision with sonar-specific augmentations to raise confidence calibration above `0.25` and tighten `IoU=0.75` localization, and adding 3–4 new marine-debris classes via `MODEL_REGISTRY`."*

---

## 6. Readiness & Troubleshooting Checklist

| Area | Check / Requirement | Troubleshooting Action |
|---|---|---|
| **Laptop & GPU** | `NVIDIA GeForce RTX 3050 Laptop GPU` (4 GiB VRAM), CUDA driver active | If CUDA is busy or OOM occurs, `InferenceManager` automatically falls back to `cpu`. |
| **Python Environment** | `D:\SIH_26057_Release_Candidate\.venv` (`FastAPI 0.162.0`, `Ultralytics 8.4.198`, `Torch 2.11.0+cu128`) | Always launch with `.\.venv\Scripts\python.exe`, not global Python. |
| **Frontend Dependencies** | `D:\SIH_26057_Release_Candidate\frontend\node_modules` installed (`React 19.3.1`, `Vite 8.3.5`) | Run `npm run dev` inside `frontend\`. Do **not** run `npm install` offline. |
| **Model Checkpoints** | Both `best.pt` files present (`crab_pot`: `3af90d00...`, `pipeline`: `410d3ab6...`) | Verify `/health` shows `"available_model_count": 2`. |
| **Test Fixtures** | `test_inputs\pipeline_positive\HF_1693569397.779.png`, `test_inputs\crab_pot\Contact_0...jpg`, `test_inputs\pipeline\HF_1693569222.750.txt` | Confirm files exist before starting; do not use `Phase 8.23` validation images. |
| **API URL & CORS** | `VITE_API_URL=http://127.0.0.1:8004` matches `BACKEND_CORS_ORIGINS=http://127.0.0.1:5176` | If UI shows `Backend Offline` or CORS error, verify both env vars match exact scheme/host/port. |
| **Ports** | `8004` (backend) and `5176` (frontend) free | Check with `Get-NetTCPConnection -LocalPort 8004,5176` before launching. |
| **Browser** | Desktop Chrome / Edge on `http://127.0.0.1:5176/` | Complete a 1-minute manual click-through before faculty enter (interactive UI clicks were `NOT TESTED` in Phase 8.53). |
| **Backup Evidence** | Keep `frontend_853.png` (Phase 8.53 live SPA screenshot) and Phase 8.49–8.53 docs open as fallback | If live GPU/port fails during presentation, show `frontend_853.png` and `phase-8.52` / `phase-8.53` API logs. |

---

## 7. Demo Limitations (Must Be Disclosed)

1. **Interactive browser automation `NOT TESTED`:** Phase 8.53 verified live SPA + `/health` in headless Chrome and direct `/predict` API calls, but interactive UI upload/box rendering was not exercised by an automated browser driver.
2. **Development validation only:** Phase 8.49 GhostVision metrics (`516/749` legacy-train overlap) and SubPipeMiniSSS checkpoint evaluations are not independent acceptance tests.
3. **GhostVision `0.25` under-detection:** Default threshold yields `0.52%` recall on Phase 8.49 validation and `0` detections on the Crab-Pot demo fixture.
4. **Host-level offline isolation `NOT VERIFIED`:** Python process isolation was audited, but outer host telemetry/firewall isolation is unverified.

---

## 8. Final Readiness Assessment

- **API & AIML Inference:** **VERIFIED** (`200`/`400`/`404`/`413`/`422` + CUDA inference on both models).
- **Initial Live SPA & `/health` Link:** **VERIFIED** (headless Chrome Phase 8.53).
- **Interactive Browser Walkthrough:** **NEEDS MANUAL PRE-DEMO CHECK** (untested by automation).
- **Overall Prototype Demo Status:** **CONDITIONALLY READY FOR LOCAL FACULTY DEMONSTRATION** (all scripts, fixtures, configurations, and honest technical disclosures are in place).

---

## 9. Files Modified

- **Existing source, config, checkpoints, datasets, or Git state modified:** **None (`0` files modified).**
- **New deliverable created:** `docs\phase-8.54-final-prototype-demo-preparation.md`.

---

## 10. Preservation Verification

All 8 protected artifacts in `D:\SIH_26057_Release_Candidate` were SHA-256 verified intact before writing this document:
- `crab_pot` `best.pt`: `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68`
- `pipeline` `best.pt`: `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2`
- `crab_pot_manifest_v1.csv`: `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc`
- Phase 8.49 `metrics.json`: `f12bf5a504c253e298428308b10c625666e8c64d954da43d715e7a206bd01c6b`
- `docs\phase-8.50-evaluation-interpretation-demo-readiness.md`: `596bd821276eb3e163981c7f1aabd7fe3be7ab7f51716da41776124ad3f9827b`
- `docs\phase-8.51-backend-frontend-integration-audit.md`: `b0ce0a04bf412204bc3a9a35d00afe5d2ed65894ac31795f3eba3e2431f9e117`
- `docs\phase-8.52-controlled-runtime-verification.md`: `ac28f66440641daa74d99d05751058aefe9035b1ecdc4f69c69257e04b4267d3`
- `docs\phase-8.53-live-browser-ui-verification.md`: `2e2ffc94aacb80fe42b204fa33d6c5a3ee3bc96b0438287bde9e4540a06a0273`
