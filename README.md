# AI-Powered Underwater Marine Debris & Anomaly Detection

**Smart India Hackathon (SIH) — Problem Statement ID: 26057**

An end-to-end prototype web application for detecting targets in Side-Scan Sonar (SSS) imagery using two independently trained Ultralytics YOLOv8n models. A React/Vite dashboard uploads sonar images to a FastAPI service, which validates requests and delegates inference to a centralized model registry and memory-aware inference manager.

---

## 1. Key Features

- **Two Registered Sonar Detectors:**
  - `crab_pot` — **GhostVision Crab-Pot Detector** (dataset: `GhostVision`, class: `Crab-Pot`, `imgsz=512`).
  - `pipeline` — **SubPipeMiniSSS Pipeline Detector** (dataset: `SubPipeMiniSSS`, class: `Pipeline`, `imgsz=640`).
- **Centralized Registry & Single-Active-Model Manager:** Loads checkpoints lazily on demand, validates class names against `MODEL_REGISTRY`, unloads the prior model and clears CUDA cache on model switch, and falls back to CPU on CUDA unavailability or OOM.
- **Validated FastAPI Upload Pipeline:** Supports PNG, JPG/JPEG, BMP, and WebP up to **15 MiB** (`15 * 1024 * 1024` bytes), with Pillow format/header verification, decompression-bomb protection, `[0, 1]` threshold validation, and temporary-file cleanup.
- **Interactive React Dashboard:** Dynamically queries `GET /models` and `GET /health`, previews uploaded imagery, sends `POST /predict` multipart requests, and scales returned `xyxy` pixel coordinates onto the image overlay.

---

## 2. Architecture Overview

```text
React + Vite Frontend (SonarAnalysis.jsx)
  ├─ GET /health & GET /models
  └─ POST /predict (file, model_id, confidence_threshold, iou_threshold)
           ↓
FastAPI Backend (backend/app/main.py, API v1.1.0, YOLO_AUTOINSTALL=false)
           ↓
Central Registry (aiml/src/inference/registry.py)
           ↓
InferenceManager (aiml/src/inference/manager.py — RLock, CUDA → CPU OOM fallback)
           ↓
Ultralytics YOLOv8n Checkpoints (local .pt files under runs/, not tracked by Git)
           ↓
Detection JSON (class_id, class_name, confidence, bbox) → React Overlay
```

---

## 3. Technology Stack

- **AIML:** Python `3.11.4`, PyTorch `2.11.0+cu128`, TorchVision `0.26.0+cu128`, Ultralytics `8.4.198`, Pillow `13.0.0`
- **Backend:** FastAPI `0.162.0`, Uvicorn `0.54.0`, `python-multipart` `0.0.33`
- **Frontend:** React `19.3.1`, Vite `8.3.5`, Tailwind CSS `3.4.17`, Lucide React, Three.js, Oxlint `1.89.0`
- **Tests:** Python `unittest` (`tests/`) and Node built-in `node:test` (`frontend/src/**/*.test.js`)

---

## 4. Prerequisites & Versions

- **OS:** Windows 10/11 64-bit (tested on Windows PowerShell)
- **Python:** `3.11.4` (64-bit)
- **Node.js / npm:** Node `v24.15.0` / npm `11.12.1` (or compatible LTS)
- **GPU (optional):** NVIDIA GPU with CUDA 12.8-compatible driver; CPU fallback is automatic if CUDA is unavailable.

---

## 5. Repository Folder Structure

```text
.
├── aiml/
│   ├── outputs/evaluation/          # Historical SubPipe evaluation artifact (unverified provenance)
│   ├── requirements.txt             # Broad AIML environment export (training/notebooks)
│   └── src/
│       ├── convert_*.py             # GhostVision & SubPipe dataset conversion scripts
│       └── inference/               # registry.py, manager.py, detection.py, predict.py
├── backend/
│   ├── app/main.py                  # FastAPI service (sets YOLO_AUTOINSTALL=false)
│   ├── requirements-runtime.txt     # Minimal pinned backend + Ultralytics packages
│   ├── requirements-torch-cu128.txt # Pinned CUDA 12.8 PyTorch + TorchVision wheels
│   └── ENVIRONMENT.md               # Detailed Windows venv & verification guide
├── docs/                            # Guides, forensic audit, evaluation evidence, revised PDF report
├── frontend/
│   ├── package.json                 # Scripts: dev, build, lint, preview
│   └── src/                         # React pages, components, api.js, utilities, and unit tests
├── tests/                           # test_backend_api.py, test_inference_manager.py
├── .env.example                     # Example environment variables (no secrets)
├── .gitignore
└── LICENSE
```

---

## 6. Model Checkpoint Download & Placement (Required for Inference)

Trained `.pt` checkpoints are excluded from Git (`.gitignore` ignores `*.pt` and `runs/`). **You must obtain both checkpoints from the project owner's Google Drive storage before running real predictions:**

- **Google Drive Shared Folder:** `<INSERT_SHARED_GOOGLE_DRIVE_LINK_FROM_PROJECT_OWNER>` *(contact the project owner for read access if not already shared)*

Place the two downloaded files at these **exact project-root-relative paths**:

1. **GhostVision (`crab_pot`):**
   `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt`
2. **SubPipeMiniSSS (`pipeline`):**
   `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt`

---

## 7. Checkpoint SHA-256 Verification

After placing the checkpoints, verify their integrity from the repository root in PowerShell:

```powershell
Get-FileHash "runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt" -Algorithm SHA256
Get-FileHash "runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt" -Algorithm SHA256
```

Expected SHA-256 checksums:

| Model ID | Size (bytes) | Expected SHA-256 |
|---|---:|---|
| `crab_pot` (GhostVision) | `6,486,570` | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` |
| `pipeline` (SubPipeMiniSSS) | `6,462,890` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |

---

## 8. Backend Installation & Startup

From the repository root in PowerShell (see [backend/ENVIRONMENT.md](backend/ENVIRONMENT.md) for full details):

```powershell
# 1. Create and activate Python 3.11.4 virtual environment
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install CUDA 12.8 PyTorch + TorchVision first, then runtime dependencies
python -m pip install -r backend\requirements-torch-cu128.txt --index-url https://download.pytorch.org/whl/cu128
python -m pip install -r backend\requirements-runtime.txt
python -m pip check

# 3. Start FastAPI from the repository root (Terminal 1)
$env:YOLO_AUTOINSTALL = "false"
$env:BACKEND_CORS_ORIGINS = "http://localhost:5173,http://localhost:5174"
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Verify the backend in another terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:8000/models
```

---

## 9. Frontend Installation & Startup

In a **second PowerShell terminal**:

```powershell
cd frontend
npm ci

# Start Vite dev server (Terminal 2)
$env:VITE_API_URL = "http://127.0.0.1:8000"
npm run dev -- --host localhost --port 5173
```

Open `http://localhost:5173`, navigate to **Sonar Analysis**, select `crab_pot` or `pipeline`, upload a PNG/JPG/JPEG/BMP/WebP image (≤ 15 MiB), and click **Run inference**.

Other available frontend scripts in `frontend/package.json`:
- `npm run build` — production bundle to `frontend/dist/`
- `npm run lint` — run `oxlint src`
- `npm run preview` — preview production build

---

## 10. Environment Variable Configuration

See [.env.example](.env.example). All runtime URLs and CORS settings are configurable via environment variables without editing source code:

| Variable | Component | Default | Purpose |
|---|---|---|---|
| `VITE_API_URL` | Frontend | `http://localhost:8000` | FastAPI base URL (read at Vite dev/build time) |
| `BACKEND_CORS_ORIGINS` | Backend | `http://localhost:5173,http://localhost:5174` | Comma-separated extra allowed CORS origins |
| `YOLO_AUTOINSTALL` | Backend | `false` (set in `main.py`) | Prevents Ultralytics runtime pip auto-installs |

---

## 11. Running Automated Tests

```powershell
# Python backend & inference manager unit tests (uses mocked manager / FakeModel)
.\.venv\Scripts\python.exe -m unittest discover -s tests -v

# Frontend API & bounding-box utility tests (uses stubbed fetch)
cd frontend
node --test src/services/api.test.js src/utils/inferenceDisplay.test.js
```

---

## 12. Troubleshooting

- **`Checkpoint unavailable` in `/models`:** Verify both `best.pt` files are placed at the exact paths in Section 6 and that you started Uvicorn from the **repository root** (`backend.app.main:app`).
- **CORS errors in browser:** Ensure `BACKEND_CORS_ORIGINS` includes the exact frontend origin (protocol, host, and port) before starting Uvicorn.
- **CUDA unavailable / OOM:** `InferenceManager` automatically falls back to CPU if CUDA is unavailable or raises OOM.
- **Google Drive `npm ci` errors:** If cloning onto Google Drive causes npm write failures, clone onto a local drive (e.g., `C:\Projects\` or `D:\`).

---

## 13. Known Limitations

- **Unresolved UI Race Condition (`frontend/src/pages/SonarAnalysis.jsx`):** Switching the model dropdown while a `POST /predict` request is still in-flight does not abort or ignore the earlier response; wait for an active prediction to finish before switching models.
- **Evaluation Provenance:** Saved `results.csv` files are training-loop validation metrics, and `aiml/outputs/evaluation/subpipe_test_results.txt` is a historical report without checkpoint SHA-256 linkage. Neither registered checkpoint yet has a SHA-256-bound held-out test evaluation.
- **Dataset Leakage & Licensing:** SubPipeMiniSSS MD5 filename splitting has timestamp-bucket overlap across splits; GhostVision `README.md` has an unresolved `CC-BY-SA-4.0` vs `GPL` license conflict.
- **Unsupported Formats:** XTF/JSF ingestion, live CLAHE/slant-range preprocessing, acoustic-shadow height estimation, and authentication/rate limiting are not implemented.

---

## 14. Documentation

- [Technical Project Report (Revised PDF)](docs/SIH_26057_DETAILED_TECHNICAL_PROJECT_REPORT_REVISED.pdf) & [Revision Notes](docs/SIH_26057_REPORT_REVISION_NOTES.md)
- [Complete Project Forensic Audit](docs/COMPLETE_PROJECT_FORENSIC_AUDIT.md)
- [Model Evaluation Evidence](docs/MODEL_EVALUATION_EVIDENCE.md)
- [Project Progress Checkpoint](docs/PROJECT_PROGRESS_CHECKPOINT.md)
- [Backend Environment Guide](backend/ENVIRONMENT.md) & [Reproducibility and Testing](docs/reproducibility-and-testing.md)
