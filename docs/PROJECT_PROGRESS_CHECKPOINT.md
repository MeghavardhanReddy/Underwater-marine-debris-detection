# SIH 26057 — Project Progress Checkpoint

**Project:** AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Date:** 2026-11-27  
**Authoritative Source (Original):** `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection`  
**Assembled Release Candidate:** `D:\SIH_26057_Release_Candidate`  
**Verified Backup:** `D:\SIH_26057_Backup`

---

## 1. Current Phase

**Phase 8.19 / Forensic Audit & Release Stabilization** — Core 2-model YOLO inference, FastAPI backend, and React frontend are implemented; a clean release candidate exists on `D:`, while `G:` has 31 uncommitted Git entries and lags behind `D:` on frontend content fixes and backend runtime safeguards.

---

## 2. Completed Work

- **Datasets converted to YOLO format:**
  - GhostVision (`aiml/datasets/processed/ghostvision_yolo`): 6,674 images (5,721 train / 555 val / 398 test), 9,311 `Crab-Pot` annotations (`640×640` sampled).
  - SubPipeMiniSSS (`aiml/datasets/processed/subpipe_yolo`): 1,958 annotated images (1,594 train / 179 val / 185 test), 1,319 `Pipeline` annotations (`2500×500` LF, `5000×500` HF).
- **Models trained:**
  - GhostVision YOLOv8n baseline (`imgsz=512`, 33/50 epochs).
  - SubPipeMiniSSS YOLOv8n baseline (`imgsz=640`, 30/30 epochs).
- **AIML inference layer:** Central `MODEL_REGISTRY`, thread-safe single-active-model `InferenceManager` with CUDA/CPU OOM fallback, shared `Detection` dataclass, and legacy `SonarPipelineDetector` wrapper (`aiml/src/inference/`).
- **FastAPI backend:** `GET /`, `GET /health`, `GET /models`, `POST /predict` with 15 MiB cap, Pillow validation, temp-file cleanup, and CORS (`backend/app/main.py`).
- **React/Vite frontend:** 7-page dashboard (`frontend/src/`) with live `/models`, `/health`, `/predict` integration on `SonarAnalysis.jsx`.
- **Unit tests:** 19 Python unit tests (`tests/`) and 8 Node frontend tests (`frontend/src/**/*.test.js`) passing.

---

## 3. Pending Work

1. **Synchronize `G:` and `D:\SIH_26057_Release_Candidate`:** Bring `YOLO_AUTOINSTALL=false`, backend requirements files, and corrected lazy-loaded frontend pages into one authoritative Git-committed tree.
2. **Reproducible held-out test evaluation:** Run `model.val(..., split="test")` for both registered checkpoints and bind outputs to checkpoint SHA-256 hashes.
3. **Fix `SonarAnalysis.jsx` race condition:** Disable model selector during `isAnalyzing` or add `AbortController` / request-ID guard so stale responses cannot render after model switching; style overlays using `analysisResult.model_id`.
4. **Live browser acceptance testing:** Execute and document real browser verification across all 7 pages.
5. **Address dataset portability & leakage:** Replace hardcoded `G:` paths in `data.yaml` files and plan survey-separated splits for SubPipeMiniSSS next semester.

---

## 4. Exact Model Checkpoint Paths & SHA-256 Hashes

| Model ID | Class (ID) | `imgsz` | Relative Checkpoint Path | Size (bytes) | Verified SHA-256 |
|---|---|---:|---|---:|---|
| `crab_pot` | `Crab-Pot` (0) | 512 | `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt` | 6,486,570 | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` |
| `pipeline` | `Pipeline` (0) | 640 | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | 6,462,890 | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |

---

## 5. Backend & Frontend Status

- **Backend (`G:`):** Implemented, passes 12/12 mocked API tests; missing `YOLO_AUTOINSTALL=false` and `requirements-runtime.txt` / `requirements-torch-cu128.txt` / `ENVIRONMENT.md` (which exist on `D:\SIH_26057_Release_Candidate`).
- **Frontend (`G:`):** `SonarAnalysis.jsx` and `api.js` are updated, but `Overview.jsx`, `DatasetInfo.jsx`, `SystemWorkflow.jsx`, `SettingsPage.jsx`, `Header.jsx`, and `App.jsx` still contain stale 5-class / XTF / synthetic-engine claims and lack `React.lazy`. (Corrected versions exist in `D:\SIH_26057_Release_Candidate\frontend`).

---

## 6. Known Bugs & Limitations

1. **Async race condition in `frontend/src/pages/SonarAnalysis.jsx`:** Switching `selectedModelId` while `predictSonarImage` is in-flight does not cancel or ignore the earlier response.
2. **Read-only API URL input in `SettingsPage.jsx`:** Editing the URL input does not change `API_BASE_URL` (which is build/env-time `VITE_API_URL`).
3. **SubPipeMiniSSS split leakage:** MD5 filename hashing puts frames from the same 100-second survey window into train, val, and test (`12/12` bucket overlap).
4. **GhostVision license ambiguity:** `README.md` frontmatter says `cc-by-sa-4.0`; prose says `GPL`.
5. **Hardcoded `G:` paths in processed `data.yaml` files.**

---

## 7. Latest Verified Test Results (2026-11-27 on `G:`)

- `.\.venv\Scripts\python.exe -m unittest discover -s tests -v` → **19/19 PASS** (64.725s; mocked manager & fake YOLO models).
- `node --test frontend/src/services/api.test.js frontend/src/utils/inferenceDisplay.test.js` → **8/8 PASS** (393 ms; stubbed `fetch`).
- `.\.venv\Scripts\python.exe -m pip check` → **PASS** (`No broken requirements found.` on both `G:` and `D:` `.venv`).
- Live browser integration & unmocked test-set evaluation → **NOT TESTED** in this audit.

---

## 8. Instructions for Safely Continuing with Another AI Assistant

1. **Do NOT run `git reset`, `git clean`, or overwrite `G:` without backing up first.** `G:` has 31 uncommitted files.
2. **Do NOT retrain or overwrite** the two `best.pt` checkpoints listed in Section 4.
3. **Clarify target workspace first:** Use `D:\SIH_26057_Release_Candidate` for running/demoing the clean build, and `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection` only when explicitly syncing/committing approved changes.
4. **Never report mocked unit tests or historical `results.csv` / `subpipe_test_results.txt` numbers as verified held-out test metrics for the current checkpoints.**
