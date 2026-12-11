# Phase 8.62 — Final Project Handover Report

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Active Workspace:** `D:\SIH_26057_Release_Candidate`  
**Status:** Local Capstone Prototype Handover Complete (`27/27` automated unit tests PASS; **NOT** production/deployment-ready)

---

## 1. Final Architecture

- **Frontend:** React `19.3.1` + Vite `8.3.5` SPA (`frontend/src/`), `React.lazy` 7-page dashboard (`Overview`, `SonarAnalysis`, `DetectionResults`, `ModelEvaluation`, `SystemWorkflow`, `DatasetInfo`, `SettingsPage`), `VITE_API_URL` config, `requestSequence` race-condition guard, `%`-scaled bounding-box overlays.
- **Backend:** FastAPI `0.162.0` + Uvicorn `0.54.0` (`backend/app/main.py`) with `YOLO_AUTOINSTALL=false`, `15 MiB` upload cap, Pillow image verification, `[0, 1]` threshold validation, CORS (`BACKEND_CORS_ORIGINS`), and endpoints `/`, `/health`, `/models`, `/predict`.
- **AIML Layer:** Central `MODEL_REGISTRY` (`aiml/src/inference/registry.py`), thread-safe `InferenceManager` (`aiml/src/inference/manager.py`) with lazy loading, single-active-model CUDA switching, and automatic CPU OOM fallback.

---

## 2. Active Datasets, Models & Verified SHA-256 Hashes

| Role | Model ID | Checkpoint Path | Verified SHA-256 | Config `imgsz` |
|---|---|---|---|---:|
| **Active Crab-Pot** | `crab_pot` | `runs/phase_8_60/crab_pot_v3/weights/best.pt` | `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97` | `512` *(trained at `640`)* |
| **Active Pipeline** | `pipeline` | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` | `640` |
| *Preserved Crab-Pot Baseline* | — | `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt` | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` | `512` |
| *Preserved Crab-Pot v2* | — | `runs/phase_8_58/crab_pot_v2_640/weights/best.pt` | `d1f2992d99f9f201a8d6a04bcb45d30b49c3e7b1f90b5041631f1724b0f8ed19` | `640` |
| *Preserved Pipeline v2* | — | `runs/phase_8_58/pipeline_v2_manifest/weights/best.pt` | `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71` | `640` |

- **GhostVision Dataset:** `6,674` images (`640×640`); `crab_pot_manifest_v1.csv` recording-disjoint split (`train=3,529`, `val=749`, `candidate_test=773`). License conflict (`cc-by-sa-4.0` vs `GPL`) noted.
- **SubPipeMiniSSS Dataset:** `1,958` grayscale PNGs (`1,055` LF `2500×500`, `903` HF `5000×500`); `pipeline_manifest_v1.csv` (`train=1,351`, `excluded_guard=120`, `val=437`, `reserved_late=50`). License unspecified (`README.md` `0 B`).

---

## 3. Verified Metrics (Prototype Demo vs. Independent Generalization)

| Model & Evaluation | Split & Independence | `mAP@0.50` | `mAP@0.50:0.95` | Operating Metric (`IoU=0.50`) |
|---|---|---:|---:|---|
| **`crab_pot_v3` (`da9f1bac...`)** | `candidate_test` (`773` imgs, `1,024` objs, **recording-disjoint**) | **`0.3750`** | **`0.1316`** | `conf=0.10`: `P=0.3104, R=0.6533, F1=0.4209`; `conf=0.25`: `P=0.5105, R=0.1895, F1=0.2764` |
| **`pipeline` baseline (`410d3ab6...`)** | Legacy `test` (`185` imgs, **NOT INDEPENDENT: `185/185 <= 2.0s` from train**) | `0.9950` | `0.7458` | `conf=0.25`: `P=0.9771, R=0.9922, F1=0.9846` *(inflated by frame leakage)* |
| **`pipeline_v2_manifest` (`243e2ce9...`)** | `reserved_late` (`50` imgs, `28` objs, **`52m` temporal gap**) | `0.1697` | `0.0470` | `conf=0.25`: `P=0.0698, R=0.1071, F1=0.0845` *(weak cross-session generalization)* |

**Distinction:** Prototype demonstration checks confirm end-to-end API/UI execution (`pipeline` `0.7804` on `HF_1693569397.779.png`; `crab_pot_v3` `0.1212`/`0.1083` on `Rec11...00118.jpg` at `conf=0.10`), whereas independent generalization evidence (`mAP50=0.3750` for `crab_pot_v3`; `0.1697` for `pipeline_v2`) proves neither model is deployment-ready.

---

## 4. API/Frontend Integration & Unit Test Results

- **Backend API (`tests/test_backend_api.py`):** **12/12 PASS**
- **AIML Inference Manager (`tests/test_inference_manager.py`):** **7/7 PASS** (`test_registry_has_verified_paths_names_and_sizes` updated to validate `crab_pot_v3` path, existence, name, and size `512`).
- **Frontend Node Tests (`api.test.js`, `inferenceDisplay.test.js`):** **8/8 PASS**
- **Total Automated Unit Tests:** **27/27 PASS** (`0` failures, `0` skipped).
- **Live Integration (Phase 8.61):** FastAPI (`127.0.0.1:8004`) `/health`, `/models`, `/predict` (`cuda`) and headless Chrome SPA (`127.0.0.1:5176`) verified; interactive browser clicks remain `NOT TESTED` by automation.

---

## 5. Known Limitations

1. **Crab-Pot false positives & missed detections:** At `conf=0.10` (`F1=0.4209`), `v3` produces `1,486` FPs and misses `355/1,024` objects; at `conf=0.25`, recall is `0.1895`.
2. **Pipeline legacy test temporal contamination & weak `v2` late holdout:** Legacy `99.5% mAP50` reflects `<=2.0s` frame leakage; `pipeline_v2` drops to `0.1697` after a 52-minute gap.
3. **`MODEL_REGISTRY["crab_pot"].image_size`:** Still configured as `512` (whereas `v3` trained at `640`).
4. **Prototype constraints:** No API authentication/rate-limiting, host-level offline isolation unverified, and `DetectionResults.jsx` does not persist history across tabs.

---

## 6. Local Demo Instructions

1. **Terminal 1 (Backend on `127.0.0.1:8004`):**
   ```powershell
   Set-Location "D:\SIH_26057_Release_Candidate"
   $env:YOLO_AUTOINSTALL = "false"; $env:YOLO_OFFLINE = "True"; $env:BACKEND_CORS_ORIGINS = "http://127.0.0.1:5176"
   .\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8004
   ```
2. **Terminal 2 (Frontend on `127.0.0.1:5176`):**
   ```powershell
   Set-Location "D:\SIH_26057_Release_Candidate\frontend"
   $env:VITE_API_URL = "http://127.0.0.1:8004"
   npm run dev -- --host 127.0.0.1 --port 5176
   ```
3. Open `http://127.0.0.1:5176/`, select **Sonar Analysis**, test `pipeline` (`test_inputs/pipeline_positive/HF_1693569397.779.png` at `0.25`) and `crab_pot` (`Contact_0...jpg` for zero-detection / `Rec11...00118.jpg` at `0.10` for positive detection).

---

## 7. Future Improvements

1. Update `MODEL_REGISTRY["crab_pot"].image_size` from `512` to `640` (with matching test/API verification) to match `crab_pot_v3`'s native training resolution.
2. Acquire multi-survey independent acceptance datasets for both domains (resolving GhostVision license conflict and SubPipeMiniSSS domain shift).
3. Add `3–4` additional marine-debris classes cleanly via `MODEL_REGISTRY`.
