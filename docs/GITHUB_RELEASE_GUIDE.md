# GitHub Release Guide

- **Repository:** `https://github.com/MeghavardhanReddy/Underwater-marine-debris-detection.git`
- **Primary Stable Branch:** `main`
- **Teammate Experimental Branch:** `origin/django-dual-model` (kept separate on remote; not merged blindly into `main`)

## Included in Git
- `aiml/src/`, `backend/`, `frontend/src/`, `scripts/`, `tests/`, `docs/`, `.gitignore`, `.env.example`, `README.md`.

## Excluded from Git (`.gitignore`)
- Datasets (`datasets/`, `processed_datasets/`, `aiml/datasets/`)
- Model checkpoints (`*.pt`, `*.pth`, `*.onnx`, `runs/`, `trained_models/`)
- Virtual environments & build artifacts (`.venv/`, `node_modules/`, `frontend/dist/`)
- Secrets (`.env`, `.env.*` except `.env.example`)
- Cache & temporary diagnostic outputs (`aiml/outputs/*`, `__pycache__/`)

## Model Distribution Policy
Checkpoints are stored out-of-band (shared Drive / release assets) and verified locally by `scripts/setup_teammate.ps1` using SHA-256 checksums.
