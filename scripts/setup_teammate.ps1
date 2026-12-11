param(
    [switch]$CpuOnly
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "=== SIH 26057 Inference-Only Teammate Setup ===" -ForegroundColor Cyan

if (-not (Test-Path ".venv\Scripts\python.exe")) {
    Write-Host "[1/4] Creating Python virtual environment (.venv)..." -ForegroundColor Yellow
    python -m venv .venv
} else {
    Write-Host "[1/4] Using existing .venv." -ForegroundColor Green
}

$Py = Join-Path $Root ".venv\Scripts\python.exe"
$Pip = Join-Path $Root ".venv\Scripts\pip.exe"

Write-Host "[2/4] Installing PyTorch and backend inference dependencies..." -ForegroundColor Yellow
& $Py -m pip install --upgrade pip
if ($CpuOnly) {
    & $Pip install torch torchvision
} else {
    & $Pip install -r backend\requirements-torch-cu128.txt
}
& $Pip install -r backend\requirements-runtime.txt

Write-Host "[3/4] Installing frontend dependencies (npm ci)..." -ForegroundColor Yellow
Push-Location (Join-Path $Root "frontend")
npm ci
Pop-Location

Write-Host "[4/4] Verifying pretrained model checkpoints..." -ForegroundColor Yellow
$Expected = @(
    @{ Name = "crab_pot_v3"; Path = "runs\phase_8_60\crab_pot_v3\weights\best.pt"; Sha = "DA9F1BAC569133A68E646283239FBA51912E45FC71B21B17358472705D062E97" },
    @{ Name = "pipeline"; Path = "runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt"; Sha = "410D3AB6E399176362EF9BD6C747D2C9622F88B0D0E18C2C0B02A328DAA02BD2" }
)

$AllPresent = $true
foreach ($item in $Expected) {
    $full = Join-Path $Root $item.Path
    if (Test-Path $full) {
        $hash = (Get-FileHash -Algorithm SHA256 $full).Hash
        if ($hash -eq $item.Sha) {
            Write-Host "  [OK] $($item.Name): $full (SHA-256 verified)" -ForegroundColor Green
        } else {
            Write-Host "  [WARN] $($item.Name): hash mismatch ($hash)" -ForegroundColor Yellow
        }
    } else {
        Write-Host "  [MISSING] $($item.Name): place checkpoint at $full" -ForegroundColor Red
        $AllPresent = $false
    }
}

if (-not $AllPresent) {
    Write-Host "`nObtain the two pretrained .pt checkpoints from the project owner's shared Drive and place them at the paths above." -ForegroundColor Yellow
} else {
    Write-Host "`nSetup complete! Run .\scripts\run_app.ps1 to start the backend and frontend." -ForegroundColor Green
}
