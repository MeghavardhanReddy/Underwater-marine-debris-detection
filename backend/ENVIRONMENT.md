# Backend and AIML Inference Environment

This guide describes the Windows environment used for the isolated backend verification. It records the tested package versions and gives fresh-environment commands. **A fresh environment was not created or installed during Phase 8.17.** The commands below are an installation specification, not a claim that a clean install has been tested.

## Tested platform

- Windows, 64-bit
- CPython 3.11.4, 64-bit
- PyTorch 2.11.0+cu128
- TorchVision 0.26.0+cu128
- Ultralytics 8.4.198
- NVIDIA CUDA runtime bundled with the PyTorch cu128 wheels; the installed PyTorch reports CUDA 12.8 support. A compatible NVIDIA driver is still required for GPU use.

The tested environment is `D:\SIH_26057_Integration_Test.venv`. The registry resolves checkpoints relative to the integration workspace, so preserve the workspace layout and its `runs` directory.

## Dependency files and scope

- `requirements-runtime.txt` pins the direct Python packages used by the FastAPI upload/API layer and YOLO inference integration: FastAPI, Uvicorn, python-multipart, Pillow, and Ultralytics.
- `requirements-torch-cu128.txt` pins the CUDA-enabled PyTorch and TorchVision wheels separately. TorchVision is needed by the Ultralytics runtime. The application does not import torchaudio, so it is not included.
- `..\aiml\requirements.txt` is a much broader environment export containing training, notebook and analysis packages. It is not the minimal backend install file and should not be installed wholesale for backend-only use.

Pillow validates and reads the accepted PNG, JPG/JPEG, BMP and WebP formats. `pi-heif` is not required for these formats and is not listed. Backend startup sets `YOLO_AUTOINSTALL=false` before importing the inference manager/Ultralytics, preventing Ultralytics' runtime dependency checks from invoking package installation. This disables automatic installation; it does not supply missing dependencies, so install required packages explicitly and resolve missing-dependency errors before running the service.

The two requirements files pin the direct runtime packages and the CUDA torch pair. They are not a complete hash-locked transitive dependency lock. Pip resolves transitive packages according to the pinned packages' metadata; for byte-for-byte environment reproduction, maintain a separately reviewed lock artifact for the target platform.

## Fresh Windows setup

Run PowerShell from the root of a copy of the integration workspace. Use Python 3.11.4 x64.

```powershell
py -0p
# Replace this placeholder with the exact Python 3.11.4 executable shown above.
& 'C:\Path\To\Python3114\python.exe' -m venv .venv
.\.venv\Scripts\Activate.ps1
python --version
python -c "import sys, struct; print(sys.executable); print(sys.prefix); print(struct.calcsize('P') * 8)"
```

Confirm the output shows Python 3.11.4, the workspace `.venv` executable/prefix, and `64` bits. If PowerShell blocks environment activation, use the environment's executable explicitly as shown below; do not install packages globally.

Install the CUDA pair from the official PyTorch CUDA 12.8 wheel index first. The official PyTorch previous-versions page lists the 2.11.0 / 0.26.0 / 2.11.0 CUDA 12.8 combination for Windows and Linux. This environment's installed torch package version includes the local build suffix `+cu128`.

```powershell
python -m pip install -r backend\requirements-torch-cu128.txt --index-url https://download.pytorch.org/whl/cu128
```

Then install the backend/inference packages from the normal package index. This second command does not select the PyTorch-only index:

```powershell
python -m pip install -r backend\requirements-runtime.txt
python -m pip check
```

The pins request the versions observed in the tested environment. Package availability can change; if a pinned wheel is unavailable, stop and investigate rather than silently changing versions or installing a CPU-only torch build.

## Verify Python, CUDA, and dependencies

```powershell
python -c "import sys, torch, ultralytics; print(sys.executable); print(sys.version); print(torch.__version__); print(torch.version.cuda); print(torch.cuda.is_available()); print(ultralytics.__version__); print(torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CUDA unavailable')"
python -c "import fastapi, uvicorn, multipart; from PIL import Image; print(fastapi.__version__, uvicorn.__version__, Image.__version__)"
python -m pip check
```

CUDA availability depends on the local NVIDIA driver and hardware. CPU inference remains available when CUDA is unavailable; do not describe a run as GPU inference unless `torch.cuda.is_available()` is true and the inference response/log confirms CUDA was selected.

## Backend startup

The backend entry point is `backend.app.main:app`. Start from the workspace root so the `backend` package and sibling `aiml` tree resolve correctly. Use the virtual environment Python, not a global `uvicorn` executable.

```powershell
$env:YOLO_AUTOINSTALL = 'false'
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8002
```

`backend/app/main.py` also sets `YOLO_AUTOINSTALL=false` before importing the AIML inference manager. The shell setting makes the intent explicit for startup; no persistent machine-level environment change is needed. Use a free port chosen for the local demonstration, and configure `BACKEND_CORS_ORIGINS` for the exact frontend origins if they differ from the built-in development origins.

In another PowerShell window, verify the intended process and service:

```powershell
.\.venv\Scripts\python.exe -c "import sys; print(sys.executable)"
Invoke-RestMethod http://127.0.0.1:8002/
Invoke-RestMethod http://127.0.0.1:8002/health
Invoke-RestMethod http://127.0.0.1:8002/models
```

The `/models` endpoint reports registry entries and checkpoint availability. Registration/checkpoint availability does not mean a checkpoint is loaded; the inference manager loads a requested model on demand and keeps one model active at a time.

## Package roles

| Package | Role | Required for this service? |
| --- | --- | --- |
| FastAPI | HTTP routes, multipart forms, CORS | Yes |
| Uvicorn | ASGI server | Yes |
| python-multipart | Uploaded form/file parsing | Yes |
| Pillow | Image verification/format handling | Yes |
| Ultralytics | YOLO model loading and prediction | Yes |
| PyTorch (CUDA 12.8 build) | Model execution; CUDA acceleration when compatible | Yes |
| TorchVision (matching CUDA build) | Ultralytics/PyTorch vision operations | Yes |
| NumPy, OpenCV, Matplotlib, PyYAML, Requests, SciPy and other Ultralytics requirements | Ultralytics transitive runtime dependencies | Installed through Ultralytics dependency metadata; exact versions are not individually pinned here |
| TorchAudio | Audio support | No; not imported by this application |
| pi-heif | HEIF/HEIC decoding integration | No for the supported upload formats; not a required dependency |
| Jupyter, pandas, scikit-learn, seaborn and training/analysis packages in the broad AIML requirements export | Development, training, notebooks or analysis | Not required for backend serving unless a separate workflow needs them |

## Reproducibility limitations

1. The D: environment verifies the package versions above, but installed package metadata did not retain the original index URL used to install PyTorch. The CUDA build tag is directly verified; the documented CUDA 12.8 index is the official source for recreating that wheel combination.
2. This is a pinned direct-dependency specification, not a complete transitive lock with hashes. Transitive package resolution may change over time.
3. A compatible NVIDIA driver is external to Python package installation and must be present for CUDA use.
4. Both registered checkpoint files and the expected project-relative paths must be available. The model checkpoints are not installed by these dependency files.
5. Fresh installation commands have not been run as part of this phase.

## Verification record for Phase 8.17

- Existing interpreter: CPython 3.11.4, 64-bit, `D:\SIH_26057_Integration_Test.venv\Scripts\python.exe`.
- Existing key versions: torch 2.11.0+cu128; torchvision 0.26.0+cu128; Ultralytics 8.4.198; FastAPI 0.162.0; Uvicorn 0.54.0; python-multipart 0.0.33; Pillow 13.0.0.
- `pip check`: no broken requirements found.
- No package installation, environment recreation, model loading or inference was performed for this phase.
