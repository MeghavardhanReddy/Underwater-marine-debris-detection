# Reproducibility, Environment Setup, and Testing

This guide is for the release candidate at `D:\SIH_26057_Release_Candidate`. It distinguishes running the included checkpoints from recreating model training or held-out evaluation. **No fresh environment installation, training, inference, or test suite was run while updating this guide.**

## Release contents and reproducibility scope

The candidate includes the FastAPI backend, AIML inference registry/manager, React/Vite frontend, two registered `best.pt` checkpoints, training `args.yaml`/`results.csv` records, six sample image/label files under `test_inputs`, and two backend/inference test files.

It does not include raw or processed training datasets, processed dataset YAML files, the original training scripts, or the base `trained_models/yolov8n.pt` checkpoint. Therefore:

- **Checkpoint inference:** Supported by the included registry checkpoints, runtime packages, and a valid supported sonar image. No raw training dataset is required for prediction. The sample files are examples, not a replacement for the full datasets.
- **Original model training:** Not reproducible from this package. Dataset contents/manifests and training code/base weights are missing. The included run arguments/results describe recorded runs but are not sufficient to repeat them.
- **Held-out model evaluation:** Not reproducible from this package. The full labelled validation/test splits and a reproducible evaluation command tied to the registered checkpoint hashes are not included. `aiml/outputs/evaluation/subpipe_test_results.txt` is a historical report, not a rerunnable evaluation bundle.

The processed dataset YAML files are not part of this release. Earlier project copies used absolute paths rooted in the original G: project; this candidate does not provide those datasets or YAMLs.

## Prerequisites and recorded environment

| Component | Requirement or recorded version | Notes |
|---|---|---|
| Operating system | Windows 64-bit | PowerShell commands below assume Windows. |
| Python | CPython 3.11.4, 64-bit | This is the version used in the prior isolated environment verification. The release does not bundle Python. |
| PyTorch | 2.11.0+cu128 | CUDA 12.8 wheel build. |
| TorchVision | 0.26.0+cu128 | Matching CUDA build. |
| Ultralytics | 8.4.198 | YOLO inference. |
| FastAPI / Uvicorn | 0.162.0 / 0.54.0 | Pinned in the backend runtime specification. |
| Multipart / Pillow | python-multipart 0.0.33 / Pillow 13.0.0 | Upload parsing and image validation. |
| Node.js / npm | Not pinned by the release manifest | A prior environment record reported Node 24.15.0 and npm 11.12.1; these versions were not rechecked for this candidate. The frontend lockfile is npm lockfile version 3. |

GPU acceleration is optional for inference. The included CUDA wheels require a compatible NVIDIA driver; the tested hardware was an RTX 3050 Laptop GPU with 4 GB VRAM. The inference manager selects CPU when CUDA is unavailable and has CUDA out-of-memory CPU retry logic. CPU-only installation is not specified by the included CUDA requirements.

No complete RAM or disk minimum is declared. The candidate itself includes both best checkpoints (about 6.49 MB and 6.46 MB), build output, and sample inputs. It omits the large raw/processed datasets, so the prior estimate of roughly 17.65 GB for a full dataset copy does not apply to this inference-only package.

## Dependency specifications

| File | Purpose |
|---|---|
| `backend/requirements-torch-cu128.txt` | Exact CUDA 12.8 PyTorch/TorchVision pair. Install from the PyTorch CUDA wheel index separately from normal packages. |
| `backend/requirements-runtime.txt` | Direct backend/inference runtime pins: FastAPI, Uvicorn, python-multipart, Pillow, and Ultralytics. Install from the normal Python package index. |
| `aiml/requirements.txt` | Broad AIML environment snapshot; it includes unrelated training, analysis, and notebook packages. It is not the backend runtime requirements file and should not be installed wholesale for serving. |

The runtime specification pins direct packages and the CUDA pair, but does not hash-lock every transitive dependency. Ultralytics dependency metadata supplies packages such as NumPy and OpenCV; their resolved versions are not individually locked here. `pi-heif` is not required for the supported PNG/JPG/JPEG/BMP/WebP upload formats and is not included. Backend startup sets `YOLO_AUTOINSTALL=false` before importing the inference manager, preventing Ultralytics from installing missing packages at runtime; missing dependencies must be installed explicitly.

The API tests use FastAPI `TestClient`, which requires `httpx`. `httpx` is not in `requirements-runtime.txt` because it is not needed to serve requests, and the release has no separate test requirements file. The broad AIML snapshot contains an `httpx` pin, but installing that entire snapshot is not recommended just to run tests. This is a remaining test-environment specification gap.

## Environment variables

There is no `.env` file in the release.

| Variable | Required? | Behavior |
|---|---|---|
| `VITE_API_URL` | No for the default local setup | Frontend API base URL; defaults to `http://localhost:8000`. Set before starting Vite when the backend uses another URL. |
| `BACKEND_CORS_ORIGINS` | No for the default `http://localhost:5173` frontend | Optional comma-separated additional allowed browser origins. Backend defaults include `http://localhost:5173` and `http://localhost:5174`. |
| `YOLO_AUTOINSTALL` | Enforced by backend source | `backend/app/main.py` sets it to `false` before importing the AIML inference manager. It may also be set in the launch shell for clarity. |

Do not put credentials in frontend variables; Vite variables are exposed to browser code. No API credentials are required by the current local inference flow.

## Windows PowerShell setup

Open PowerShell and work from the release root:

```powershell
Set-Location 'D:\SIH_26057_Release_Candidate'
py -0p
py -3.11 -V
```

Use Python 3.11.4 specifically. If `py -3.11 -V` does not report `3.11.4`, create the environment with the full path to the 3.11.4 interpreter shown by `py -0p` instead of using the launcher:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python --version
python -c "import sys, struct; print(sys.executable); print(struct.calcsize('P') * 8)"
```

The final checks should report Python 3.11.4 and 64-bit. Keep all package installation inside this release-local `.venv`; do not install globally.

### Install CUDA PyTorch and runtime dependencies

From the release root, install the CUDA pair first from the dedicated PyTorch CUDA 12.8 index:

```powershell
python -m pip install -r backend\requirements-torch-cu128.txt --index-url https://download.pytorch.org/whl/cu128
```

Then install the remaining backend/inference dependencies through the normal package index:

```powershell
python -m pip install -r backend\requirements-runtime.txt
python -m pip check
```

These commands match the included requirement files. They have not been run against a fresh release-local environment. If the pinned CUDA wheel cannot be obtained, stop and investigate; do not silently substitute CPU-only PyTorch or change versions.

Verify the selected interpreter and CUDA build:

```powershell
python -c "import sys, torch, ultralytics; print(sys.executable); print(sys.version); print(torch.__version__); print(torch.version.cuda); print(torch.cuda.is_available()); print(ultralytics.__version__); print(torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CUDA unavailable')"
```

CUDA availability depends on the installed NVIDIA driver and hardware. A reported available device only verifies CUDA initialization; only an actual prediction with the response/log device field verifies the device used for that inference.

### Install frontend dependencies

The frontend includes `package.json` and its matching `package-lock.json`; use npm and `npm ci` from the frontend directory. The candidate does not include `node_modules`. `npm ci` recreates that directory, so use it only in this release workspace or another fresh working copy where replacing dependencies is acceptable.

```powershell
Set-Location 'D:\SIH_26057_Release_Candidate\frontend'
npm ci
```

No package manifest or lockfile changes are needed for this setup.

## Start the backend and frontend

Start FastAPI from the **release root** so `backend.app.main` resolves and the backend can calculate its project root. Use the release virtual environment’s Python:

```powershell
Set-Location 'D:\SIH_26057_Release_Candidate'
.\.venv\Scripts\Activate.ps1
$env:YOLO_AUTOINSTALL = 'false'
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Port `8000` is the documented local example; choose another free port if it is already occupied. The source-level safeguard remains active even when the shell variable is not set. `BACKEND_CORS_ORIGINS` is only needed when the frontend browser origin differs from the two built-in localhost origins.

In another terminal, start Vite:

```powershell
Set-Location 'D:\SIH_26057_Release_Candidate\frontend'
$env:VITE_API_URL = 'http://localhost:8000'
npm run dev -- --host localhost --port 5173
```

If the backend uses a different port or hostname, set `VITE_API_URL` to that exact backend URL. For a non-default frontend origin, add its exact origin to `BACKEND_CORS_ORIGINS` before starting FastAPI.

After startup, the API routes are `GET /`, `GET /health`, `GET /models`, and `POST /predict`. The health and model-list responses report checkpoint availability separately from whether a model is currently loaded. Checkpoints are loaded on demand, with one active model at a time.

## Build, lint, and tests

The commands below describe the available scripts/tests; they were not run in this documentation correction phase.

Frontend, from `frontend`:

```powershell
npm run build
npm run lint
node --test src/services/api.test.js src/utils/inferenceDisplay.test.js
```

The package manifest has no `test` script; frontend API and coordinate utility tests use Node's built-in test runner.

Backend/inference, from the release root with the release `.venv` active:

```powershell
python -m unittest discover -s tests -p 'test_*.py' -v
```

Backend API tests mock the inference manager and use small Pillow-generated images; they do not load checkpoints. Inference-manager tests use fake models and patched CUDA/OOM behavior; they do not verify actual hardware inference. The prior Phase 5.1 report recorded 19 passing backend/inference tests; that historical result was not rerun for this release guide. Earlier Phase 8.15 reports recorded a frontend build; no fresh build or lint run is claimed here.

## Checkpoints and model evaluation provenance

The registry expects these release-relative files:

| Model ID | Relative checkpoint path | Class | `imgsz` |
|---|---|---|---:|
| `crab_pot` | `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt` | Crab-Pot (ID 0) | 512 |
| `pipeline` | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | Pipeline (ID 0) | 640 |

Check presence without loading the models:

```powershell
Test-Path '.\runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt'
Test-Path '.\runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt'
```

The candidate includes both registered best checkpoints and their run argument/result files. It does not include raw/processed train, validation, or test sets, dataset YAML manifests, training scripts, or the base pretrained model. Consequently it supports inference from the registered checkpoints when a suitable image is supplied, but cannot reproduce the original training pipeline or independently recreate held-out metrics. Historical validation/test metrics remain report artifacts and must not be presented as fresh results for these checkpoint hashes.

## Remaining reproducibility limitations

1. Direct runtime packages and CUDA PyTorch are pinned, but transitive dependencies are not fully locked or hash-pinned.
2. Fresh release-local Python and npm installation have not been tested.
3. Backend test-only `httpx` is not captured in a dedicated test dependency file.
4. Full raw/processed datasets, dataset YAMLs, training code, and the pretrained base checkpoint are absent; original training cannot be reproduced from this package.
5. Held-out evaluation cannot be reproduced from this package, and historical metrics are not all tied to current checkpoint hashes by a reproducible evaluation command.
6. No authentication or rate limiting is implemented. Treat the service as a local capstone demonstration, not a production-hardened public API.
7. CUDA requires a compatible NVIDIA driver. No minimum driver version is specified here.

## Phase 8.19.3 record

This phase corrected this guide to the release candidate layout and corrected the HTML description in both `frontend/index.html` and the existing `frontend/dist/index.html`. It did not install packages, run tests, rebuild the frontend, start services, or run inference. The generated HTML metadata was edited directly to match the source HTML; generated JavaScript assets were not changed.

## Related documentation

- [Project overview](../README.md)
- [Data, models, and evaluation provenance](data-models-and-evaluation.md)
- [Backend API and frontend integration](api-and-frontend.md)
- [Demonstration and technical viva guide](demo-and-viva-guide.md)
- [Future model extensibility](future-model-extensibility.md)
