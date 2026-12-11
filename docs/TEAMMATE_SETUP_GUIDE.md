# Teammate Setup Guide (Inference-Only, Windows PowerShell)

Teammates **do not** need to download training datasets, run preprocessing, or train models.

## Prerequisites
- Python `3.11.x`
- Node.js `20+` and `npm`
- Git

## Automated Setup & Launch

```powershell
# 1. Clone repository
git clone https://github.com/MeghavardhanReddy/Underwater-marine-debris-detection.git
Set-Location .\Underwater-marine-debris-detection

# 2. Run setup script (creates .venv, installs CUDA/CPU inference deps + npm ci, checks weights)
.\scripts\setup_teammate.ps1
# Or for CPU-only laptops:
# .\scripts\setup_teammate.ps1 -CpuOnly

# 3. Place the two pretrained .pt weights (from project owner's shared Drive) at:
#    runs\phase_8_60\crab_pot_v3\weights\best.pt
#    runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt

# 4. Launch Backend (port 8000) and Frontend (port 5173)
.\scripts\run_app.ps1
```

## Manual PowerShell Commands

```powershell
# Terminal 1: Backend
Set-Location .\Underwater-marine-debris-detection
.\.venv\Scripts\Activate.ps1
$env:BACKEND_CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
$env:YOLO_OFFLINE = "True"
$env:YOLO_AUTOINSTALL = "false"
.\.venv\Scripts\uvicorn.exe backend.app.main:app --host 127.0.0.1 --port 8000

# Terminal 2: Frontend
Set-Location .\Underwater-marine-debris-detection\frontend
$env:VITE_API_URL = "http://127.0.0.1:8000"
npm run dev -- --host localhost --port 5173
```

## Verification & Troubleshooting
1. Open `http://localhost:5173` and verify the header shows **FastAPI Connected**.
2. Check `http://127.0.0.1:8000/health` (`available_model_count: 2`).
3. Upload a sonar image in **Sonar Detection**, test `crab_pot` (`conf=0.15` recommended for Crab-Pot prototype demo) and `pipeline` (`conf=0.25`).
4. **If `checkpoint_available` is `false`:** verify the two `.pt` paths and SHA-256 hashes (`da9f1bac...` and `410d3ab6...`).
5. **If CORS error appears:** ensure `BACKEND_CORS_ORIGINS` matches the exact browser origin (`http://localhost:5173`).
