# AI-Powered Underwater Marine Debris & Anomaly Detection

**SIH 26057 — Side-Scan Sonar Imagery**

This application provides an inference-ready web dashboard for running two registered YOLOv8n object-detection models on side-scan sonar (SSS) imagery. A redesigned React + Vite dashboard sends uploaded images to a FastAPI backend, which validates uploads and delegates inference to a shared `InferenceManager` with lazy checkpoint loading and automatic CUDA-to-CPU fallback.

## Current Detection Models

| Model ID | Model Name | Dataset | Class | Inference Size | Checkpoint Path |
|---|---|---|---|---:|---|
| `crab_pot` | GhostVision Crab-Pot Detector (`crab_pot_v3`) | GhostVision | `Crab-Pot` | `640` | `runs/phase_8_60/crab_pot_v3/weights/best.pt` |
| `pipeline` | SubPipeMiniSSS Pipeline Detector | SubPipeMiniSSS | `Pipeline` | `640` | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` |

> Model checkpoints (`.pt`) and training datasets are excluded from Git. Teammates only need the two pretrained `.pt` files to run inference — **no dataset download or training is required**.

## Teammate Quick Start (Windows PowerShell)

```powershell
# 1. Clone and direct into repository
git clone https://github.com/MeghavardhanReddy/Underwater-marine-debris-detection.git
Set-Location .\Underwater-marine-debris-detection

# 2. Run one-command setup (creates .venv, installs inference deps + npm ci, checks weights)
.\scripts\setup_teammate.ps1

# 3. Place the two .pt checkpoints (requested from project owner) at:
#    runs\phase_8_60\crab_pot_v3\weights\best.pt
#    runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt

# 4. Launch Backend (port 8000) and Frontend (port 5173)
.\scripts\run_app.ps1
```

Open `http://localhost:5173` and verify `http://127.0.0.1:8000/health` and `http://127.0.0.1:8000/models`.

## Project Documentation (`docs/`)

1. [Project Overview](docs/PROJECT_OVERVIEW.md)
2. [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
3. [AIML Model Documentation](docs/AIML_MODEL_DOCUMENTATION.md)
4. [Dataset and Preprocessing](docs/DATASET_AND_PREPROCESSING.md)
5. [Training History and Evaluation](docs/TRAINING_HISTORY_AND_EVALUATION.md)
6. [Backend API Documentation](docs/BACKEND_API_DOCUMENTATION.md)
7. [Frontend Documentation](docs/FRONTEND_DOCUMENTATION.md)
8. [Teammate Setup Guide](docs/TEAMMATE_SETUP_GUIDE.md)
9. [GitHub Release Guide](docs/GITHUB_RELEASE_GUIDE.md)
10. [Known Issues and Future Work](docs/KNOWN_ISSUES_AND_FUTURE_WORK.md)
