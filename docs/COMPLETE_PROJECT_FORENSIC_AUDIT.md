# SIH 26057 — Complete Project Forensic Audit

**Project Title:** AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Audited Workspace:** `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection`  
**Audit Date:** 2026-11-27  
**Audit Mode:** Read-only forensic inspection of source files, configurations, datasets, training logs, checkpoints, tests, and sibling `D:` workspaces. No source code, models, datasets, or configurations were modified.

---

## Executive Summary

The project implements a two-model Ultralytics YOLOv8n side-scan sonar object detection system (`crab_pot` for GhostVision `Crab-Pot` at `imgsz=512`, and `pipeline` for SubPipeMiniSSS `Pipeline` at `imgsz=640`) served via a FastAPI backend and a React/Vite frontend.

However, **the original `G:` workspace is not clean or synchronized with the latest verified fixes on `D:`**:
1. **Uncommitted Git state on `G:`:** `git status --short` shows **31** uncommitted entries (11 modified tracked files and 20 untracked files/directories, including the entire `backend/app/`, `aiml/src/inference/` additions, `tests/`, and `docs/`).
2. **Workspace drift between `G:` and `D:\SIH_26057_Release_Candidate`:**
   - `G:\...\frontend` still contains **stale/synthetic content** (`DatasetInfo.jsx` lists 5 fictitious debris classes and 3,207 swaths; `Overview.jsx` claims 5 subsea classes, ±0.15 m shadow height, and 38.4 ms edge latency; `SystemWorkflow.jsx` claims XTF/JSF ingestion, TensorRT FP16, 94.8% mAP@0.5, and 43.7 ms Jetson latency; `SettingsPage.jsx` claims a "Calibrated Synthetic Inspection Engine"; `Header.jsx` advertises `.xtf/.png` upload). Those stale claims were corrected in `D:\SIH_26057_Frontend_Build_Test` and `D:\SIH_26057_Release_Candidate\frontend`, **not** in `G:`.
   - `G:\...\backend\app\main.py` lacks `os.environ["YOLO_AUTOINSTALL"] = "false"` prior to importing Ultralytics, whereas `D:\SIH_26057_Release_Candidate\backend\app\main.py` includes it, along with `backend/requirements-runtime.txt`, `backend/requirements-torch-cu128.txt`, and `backend/ENVIRONMENT.md` (all absent from `G:`).
3. **Evaluation provenance gaps:** Saved `results.csv` files record training-time validation metrics, not held-out test metrics, and lack checkpoint SHA-256 bindings. Historical SubPipe test metrics (`aiml/outputs/evaluation/subpipe_test_results.txt`) and Phase 5 validation records also lack checkpoint hashes and reproducible evaluation commands.
4. **Frontend race condition:** `frontend/src/pages/SonarAnalysis.jsx` does not cancel in-flight `POST /predict` requests or guard `setAnalysisResult(result)` when the user switches models mid-request.

---

## PART 1 — Complete Project Structure (`G:`)

### 1.1 Top-Level Folder Inventory & Storage Footprint

Measured directly on `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection`:

| Path | File Count | Approx. Size | Notes |
|---|---:|---:|---|
| `aiml/` | 32,622 | 16,832.40 MB (~16.44 GB) | Raw/processed datasets, scripts, outputs, inference module |
| `runs/` | 203 | 84.63 MB | Ultralytics training, validation, and audit outputs |
| `frontend/` | 9,917 | 75.56 MB | React/Vite app + `node_modules/` + `.phase5-*` staging |
| `trained_models/` | 4 | 18.62 MB | Base `yolov8n.pt` + 2 GhostVision epoch-33 backups + `README.md` |
| `yolov8n.pt` (root) | 1 | 6.25 MB (6,396.29 KB) | Root copy of base YOLOv8n weights |
| `docs/` | 7 (now 10) | 0.11 MB | Markdown guides + `.gitkeep` |
| `tests/` | 5 | 0.04 MB | `test_backend_api.py`, `test_inference_manager.py`, `.gitkeep`, `__pycache__` |
| `backend/` | 5 | 0.02 MB | `app/main.py`, `app/__init__.py`, `.gitkeep`, `__pycache__` |
| `README.md`, `LICENSE`, `.gitignore` | 3 | 6.73 KB | Root project metadata |
| `datasets/`, `processed_datasets/`, `predictions/`, `training_results/`, `research_papers/` | 1 each | 0 MB | Placeholder directories containing only `README.md` or `.gitkeep` |
| `test_images/` | 0 | 0 MB | **Empty directory** |
| `.git/`, `.venv/` | Excluded from scan | — | Git repository metadata and Python 3.11.4 virtual environment |

### 1.2 Empty or Placeholder Directories

- `test_images/` — 0 files (empty).
- `research_papers/` — only `.gitkeep` (0 bytes).
- `datasets/`, `processed_datasets/`, `predictions/`, `training_results/` — contain only `README.md` placeholders; actual data and runs live under `aiml/datasets/` and `runs/`.
- `aiml/models/`, `aiml/configs/`, `aiml/notebooks/`, `aiml/src/preprocessing/`, `aiml/src/training/`, `aiml/src/evaluation/` — empty/unused scaffold directories; scripts were placed directly in `aiml/` and `aiml/src/`.

### 1.3 Git State (Uncommitted Modified & Untracked Files)

Last commit: `6cfa3ad Add frontend dashboard with 3D sonar visualization and telemetry`.  
`git status --short` reports **11 modified** and **20 untracked** entries:
- **Modified (11):** `README.md`, `aiml/src/inference/__init__.py`, `aiml/src/inference/predict.py`, `frontend/README.md`, `frontend/package.json`, `frontend/src/App.jsx`, `frontend/src/components/Sidebar.jsx`, `frontend/src/pages/DetectionResults.jsx`, `frontend/src/pages/ModelEvaluation.jsx`, `frontend/src/pages/SonarAnalysis.jsx`, `frontend/src/services/api.js`.
- **Untracked (20):** `aiml/apply_clahe.py`, `aiml/evaluate_baseline.py`, `aiml/evaluate_model.py`, `aiml/src/inference/{detection.py,manager.py,registry.py}`, `aiml/train_{ghostvision_mosaic_05,recording_aware,sonar_augmentation}.py`, `backend/app/`, `docs/{api-and-frontend,data-models-and-evaluation,demo-and-viva-guide,future-model-extensibility,reproducibility-and-testing,SIH_26057_Project_Progress_Checkpoint_2026-11-27}.md`, `frontend/src/services/api.test.js`, `frontend/src/utils/inferenceDisplay.{js,test.js}`, `tests/test_{backend_api,inference_manager}.py`.

### 1.4 Duplicate, Outdated, or Unfinished Files

- **Duplicate checkpoints:** `trained_models/ghostvision_best_epoch33_backup.pt` (SHA-256 `3af90d00...`) and `ghostvision_last_epoch33_backup.pt` (`67f3af0b...`) are byte-identical duplicates of `runs/detect/training_results/ghostvision_yolo_baseline/weights/{best,last}.pt`. `yolov8n.pt` appears in both root and `trained_models/`.
- **Legacy/abandoned runs:** `runs/detect/train/` (trained on `coco8.yaml` using GhostVision `last.pt`, 0.00 mAP), `runs/detect/runs/detect/ghostvision_finetune_from_best/` (13 epochs, lower mAP than baseline), and `runs/detect/val` through `val-7`.
- **Unfinished/experimental scripts:** `aiml/train_recording_aware.py`, `aiml/train_sonar_augmentation.py`, `aiml/apply_clahe.py` reference non-existent `D:\SIH_26057_Underwater_Detection\...` folders.
- **Unfinished/stale frontend files on `G:`:** `frontend/.phase5-incomplete`, `frontend/.phase5-staging`, plus stale UI copy in `Overview.jsx`, `DatasetInfo.jsx`, `SystemWorkflow.jsx`, `SettingsPage.jsx`, `Header.jsx`, and `frontend/README.md` (incorrectly describes React 18, XTF, TensorRT, etc.).

---

## PART 2 — AIML Implementation Audit

### 2.1 Registered Models (`aiml/src/inference/registry.py`)

Only **two** models are registered in `MODEL_REGISTRY`:

| Model ID | Display Name | Dataset | Class (ID) | `imgsz` | Registered Checkpoint Path |
|---|---|---|---|---:|---|
| `crab_pot` | GhostVision Crab-Pot Detector | `GhostVision` | `Crab-Pot` (0) | 512 | `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt` |
| `pipeline` | SubPipeMiniSSS Pipeline Detector | `SubPipeMiniSSS` | `Pipeline` (0) | 640 | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` |

### 2.2 Training Runs Inventory (All Discovered Runs)

| Run Directory | Base Model | Dataset YAML | Requested / Recorded Epochs | `imgsz` / `batch` | Status & Notes |
|---|---|---|---:|---:|---|
| `runs/detect/training_results/ghostvision_yolo_baseline/` | `.\trained_models\yolov8n.pt` | `.\aiml\datasets\processed\ghostvision_yolo\data.yaml` | 50 / **33** | 512 / 2 | **Registered (`crab_pot`).** Stopped at epoch 33 (reason not logged in `args.yaml`/`results.csv`; `patience=10`, peak `mAP50-95` was epoch 23 at `0.14338`, matching 10-epoch patience stop at 33). |
| `runs/detect/runs/detect/subpipe_pipeline_baseline/` | `yolov8n.pt` | `.\aiml\datasets\processed\subpipe_yolo\data.yaml` | 30 / **30** | 640 / 1 | **Registered (`pipeline`).** Completed all 30 epochs (`results.csv` has 30 rows; peak `mAP50-95` at epoch 29: `0.76462`). |
| `runs/detect/runs/detect/ghostvision_finetune_from_best/` | `ghostvision_yolo_baseline/weights/best.pt` | `.\aiml\datasets\processed\ghostvision_yolo\data.yaml` | 20 / **13** | 512 / 2 | **Unregistered experiment.** Reached epoch 13 (`mAP50-95=0.11329`), did not beat baseline (`0.14338`). |
| `runs/detect/train/` | `ghostvision_yolo_baseline/weights/last.pt` | `coco8.yaml` | 100 / **100** | 512 / 16 | **Abandoned/accidental run.** Trained on `coco8.yaml`; all validation metrics `0.000`. |

### 2.3 Checkpoint Provenance & Inference Pipeline

- **Inference architecture:** `aiml/src/inference/registry.py` (`ModelConfig`, `MODEL_REGISTRY`), `manager.py` (`InferenceManager`), `detection.py` (`Detection`), and `predict.py` (`SonarPipelineDetector` backward-compatible wrapper).
- **Behavior verified from source:** Lazy on-demand YOLO loading (`from ultralytics import YOLO`), single-active-model lock (`threading.RLock`), explicit class-name agreement check against `config.class_names`, CUDA selection with CPU OOM fallback on both load and predict, and per-call `conf` / `iou` validation in `[0, 1]`.
- **Standalone/unintegrated scripts:** `aiml/evaluate_baseline.py` and `aiml/evaluate_model.py` exist to run `model.val()` on GhostVision `val` split (`conf=0.001, iou=0.7`), while `aiml/train_ghostvision_mosaic_05.py`, `train_recording_aware.py`, and `train_sonar_augmentation.py` are experimental training scripts not wired into any automated pipeline.

---

## PART 3 — Dataset Audit

Both processed dataset YAML files (`aiml/datasets/processed/ghostvision_yolo/data.yaml` and `subpipe_yolo/data.yaml`) contain **hardcoded absolute `G:` paths** (`path: G:/My Drive/Projects_LPU/SIH_26057_Underwater_Detection/...`), limiting portability.

| Attribute | GhostVision (`ghostvision_yolo`) | SubPipeMiniSSS (`subpipe_yolo`) |
|---|---|---|
| **Dataset name** | Ghost Pot Side-Scan Sonar Detection Dataset (GhostVision) | SubPipeMiniSSS (from `SubPipeMini2.zip`) |
| **Source** | Local: `aiml/datasets/raw/ghostvision/` (Hugging Face `PINGEcosystem/sss-crab-pot-detection-ds`, Delaware Inland Bays / Delaware Bay, Humminbird SSS) | Local: `aiml/datasets/raw/subpipe/SubPipeMini2.zip` (20,090 archive entries; 10,030 total raw SSS images: 5,000 LF + 5,030 HF) |
| **License** | **CONFLICT:** `README.md` YAML frontmatter states `cc-by-sa-4.0`, while prose line 192 states `GPL license`. Unresolved. | `aiml/datasets/raw/subpipe/README.md` is empty; no license file verified in `aiml/datasets/raw/subpipe/`. |
| **Total images (processed)** | **6,674** | **1,958** (extracted annotated subset: 903 HF + 1,055 LF) |
| **Total annotations** | **9,311** (`Crab-Pot` only; `Maybe-Crab-Pot` skipped by `convert_ghostvision_to_yolo.py`) | **1,319** (`Pipeline` only: 593 HF + 726 LF) |
| **Classes** | `0: Crab-Pot` (`nc: 1`) | `0: Pipeline` (`nc: 1`) |
| **Image dimensions** | Sampled 300 images (100/split): **100% `640×640`** | From `coco_format.json`: **`(2500, 500)`** for all 1,055 LF; **`(5000, 500)`** for all 903 HF |
| **Train split** | 5,721 images / 7,469 annotations | 1,594 images / 1,066 annotations |
| **Validation split** | 555 images / 1,275 annotations | 179 images / 124 annotations |
| **Test split** | 398 images / 567 annotations | 185 images / 129 annotations |
| **Annotation quality** | `convert_ghostvision_to_yolo.py` clips out-of-bounds boxes and drops invalid boxes; maps pixel `xywh` to YOLO normalized center `xywh`. | `convert_subpipe_to_yolo.py` converts `.pbm` to 8-bit grayscale PNG (`L`) and maps COCO `xywh` to YOLO normalized `xywh`. |
| **Empty labels** | Train: 1,431; Val: 53; Test: 64 (Total: 1,548; preserved from source `metadata.jsonl`) | Train: 577; Val: 58; Test: 61 (Total: 696; **images with 0 annotations in `coco_format.json`**) |
| **Duplicate images** | Not audited by perceptual/MD5 hash across splits in this pass (`NOT TESTED` for pixel duplicates). | Same-named HF/LF timestamps are grouped into the same split via MD5 hash of filename. |
| **Data leakage** | **Low/partial prefix overlap:** Grouping by recording/contact prefix (`Rec*`, `Contact_*`) yields 117 train, 555 val, 7 test groups with `train∩val=0`, `val∩test=0`, `train∩test=1`. However, `val` contains `rf`-hashed Roboflow filenames whose original recording session cannot be guaranteed independent from `train`/`test`. | **HIGH LEAKAGE RISK:** Split uses `md5(filename) % 100` (80/10/10). Grouping Unix timestamps into 100-second buckets yields **12 buckets in train, 12 in val, and 12 in test — 100% bucket overlap (`12/12`) across all three splits**. Consecutive sonar frames from the same survey pass appear in train, val, and test. |

---

## PART 4 — Model Evaluation and Metrics

Formulas used:
$$\text{Precision} = \frac{\text{TP}}{\text{TP} + \text{FP}}, \quad \text{Recall} = \frac{\text{TP}}{\text{TP} + \text{FN}}, \quad \text{F1} = \frac{2 \times \text{Precision} \times \text{Recall}}{\text{Precision} + \text{Recall}}$$

### 4.1 Registered Checkpoints (Verified SHA-256 on `G:`)

1. **`crab_pot` (GhostVision):** `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt` — `6,486,570` bytes — SHA-256: `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68`
2. **`pipeline` (SubPipeMiniSSS):** `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` — `6,462,890` bytes — SHA-256: `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2`

### 4.2 Metric Classification & Provenance Status

| Category | Model | Source | Values | Provenance / Verification Status |
|---|---|---|---|---|
| **Training-run validation** | `crab_pot` | `runs/detect/training_results/ghostvision_yolo_baseline/results.csv` | Peak `mAP50-95` at Epoch 23: `P=0.52915`, `R=0.42667`, `mAP@50=0.41344`, `mAP@50-95=0.14338`. Epoch 33: `P=0.49433`, `R=0.37333`, `mAP@50=0.36245`, `mAP@50-95=0.11646`. | **Validation metrics from Ultralytics training loop** (`imgsz=512`, `iou=0.7`). Not a held-out test result; CSV lacks SHA-256 binding. |
| **Training-run validation** | `pipeline` | `runs/detect/runs/detect/subpipe_pipeline_baseline/results.csv` | Peak `mAP50-95` at Epoch 29: `P=0.99825`, `R=0.93548`, `mAP@50=0.99054`, `mAP@50-95=0.76462`. Epoch 30: `P=0.99905`, `R=0.93548`, `mAP@50=0.98266`, `mAP@50-95=0.76096`. | **Validation metrics from Ultralytics training loop** (`imgsz=640`, `iou=0.7`). Not a held-out test result; CSV lacks SHA-256 binding. |
| **Historical / Phase 5 validation** | `crab_pot` | `docs/data-models-and-evaluation.md` (Phase 5 record) | 555 val images (1,275 GT boxes, IoU≥0.50, NMS 0.45): at `conf=0.05`: `TP=701, FP=605, FN=574, P=0.537, R=0.550, F1=0.543`; at `conf=0.25`: `TP=4, FP=1, FN=1271, P=0.800, R=0.003, F1=0.006`. | **UNVERIFIED provenance:** No checked-in script or checkpoint SHA-256 links this sweep to the current `best.pt`. |
| **Historical / Phase 5 validation** | `pipeline` | `docs/data-models-and-evaluation.md` (Phase 5 record) | 179 val images (124 GT boxes, `conf=0.25`): `TP=116, FP=8, FN=8, P=0.935, R=0.935, F1=0.935`. | **UNVERIFIED provenance:** No checked-in script or checkpoint SHA-256 links this to the current `best.pt`. |
| **Historical test report** | `pipeline` | `aiml/outputs/evaluation/subpipe_test_results.txt` | 185 test images, 129 instances, RTX 3050 Laptop GPU: `P=0.992`, `R=0.992`, `mAP@50=0.995`, `mAP@50-95=0.748`, `10.9 ms/img` inference (`0.8 ms` pre, `1.3 ms` post). | **UNVERIFIED provenance:** Report does not name checkpoint path, SHA-256 hash, `conf`/`iou` thresholds, or evaluator command, and explicitly warns of split leakage. |
| **Held-out test metrics (current checkpoints)** | `crab_pot` & `pipeline` | — | **None verified.** | **UNVERIFIED / MISSING:** No reproducible test-split evaluation bound to the current checkpoint SHA-256 hashes exists in the repository. |

---

## PART 5 — Backend Audit (`G:\...\backend\app\main.py`)

- **Framework & entry point:** FastAPI `1.1.0` (`backend.app.main:app`), using a single process-wide `InferenceManager(project_root=PROJECT_ROOT)`.
- **Endpoints:**
  - `GET /`: Returns API metadata (`message`, `problem_statement: "SIH 26057"`, `version`, route map).
  - `GET /health`: Returns `status` (`"ok"` if manager ready & both checkpoints exist, else `"degraded"`), `backend_ready`, `model_manager_ready`, `model_loaded`, `active_model_id`, `device`, `available_model_count`, `registered_model_count`, `models[]`.
  - `GET /models`: Returns `{"models": [_model_status(config), ...]}` with `model_id`, `model_name`, `dataset`, `task`, `class_names`, `image_size`, `checkpoint_available`.
  - `POST /predict`: Multipart form (`file`, `model_id`, `confidence_threshold=0.25`, `iou_threshold=0.45`). Enforces extension allowlist (`.png`, `.jpg`, `.jpeg`, `.bmp`, `.webp`), 15 MiB (`15 * 1024 * 1024`) streaming read cap (413), Pillow format-matches-extension + `verify()` + decompression-bomb check (400), finite threshold `[0, 1]` check (422), unknown `model_id` (404), and `finally` cleanup of `NamedTemporaryFile` and upload stream. Returns `success`, `model_id`, `model_name`, `filename`, `image_size: {width, height}`, `inference_time_ms`, `device`, `detections: [{id, class_id, class_name, confidence, bbox: {x1, y1, x2, y2}}]`.
- **CORS:** Defaults to `http://localhost:5173` and `http://localhost:5174`, extendable via `BACKEND_CORS_ORIGINS`.
- **Gaps on `G:`:**
  1. Missing `os.environ["YOLO_AUTOINSTALL"] = "false"` (present in `D:\SIH_26057_Release_Candidate\backend\app\main.py`).
  2. Missing `backend/requirements-runtime.txt`, `backend/requirements-torch-cu128.txt`, and `backend/ENVIRONMENT.md` (present in `D:\SIH_26057_Release_Candidate\backend\`).
  3. No authentication, rate limiting, or production WSGI/process supervisor (capstone/local demo grade only).

---

## PART 6 — Frontend Audit (`G:\...\frontend\`)

Observed via source inspection on `G:` (live browser testing on `G:` was **NOT TESTED** in this read-only audit):

| Page | Purpose | Backend Integration | Status on `G:` | Known Bugs / Discrepancies on `G:` |
|---|---|---|---|---|
| `Overview.jsx` | Project landing & summary | None | **Stale content** | Claims "5 Subsea Classes", "360 / 900 kHz", "± 0.15 m" shadow height, "38.4 ms" edge latency, and "Member 1" workstream matrix. |
| `SonarAnalysis.jsx` | Upload image, select model, run `/predict`, render boxes | `GET /models`, `GET /health`, `POST /predict` | **Implemented** | **Race condition:** `<select>` is not disabled during `isAnalyzing` and `handleRunInference` lacks `AbortController`/request-token check; box styling uses `selectedModelId` instead of `analysisResult.model_id`. |
| `DetectionResults.jsx` | Empty-state / link to Sonar Analysis | None | **Implemented (stub)** | Displays "No saved prediction in this view" with button to open Sonar Analysis; no persistence. |
| `ModelEvaluation.jsx` | Display historical SubPipe report | None | **Implemented** | Hardcodes `subpipe_test_results.txt` numbers with disclaimer; GhostVision shows "No identified held-out evaluation report". |
| `SystemWorkflow.jsx` | 6-column architecture diagram | None | **Stale/aspirational** | Claims XTF/JSF ingestion, CLAHE, TensorRT FP16, 94.8% mAP@0.5, 43.7 ms Jetson Orin, GCS bucket `gs://sih-26057-archive/`, and shadow height formula—none implemented in runtime. |
| `DatasetInfo.jsx` | Dataset & class inventory | None | **Stale/incorrect** | Lists **5 fictitious classes** (`Sunken Containers`, `Ghost Fishing Nets`, `Tires & Rubber`, `Pipelines & Cables`, `Natural Reef Outcrops`), 3,207 swaths, and 70/15/15 survey-separated splits. |
| `SettingsPage.jsx` | API URL & health check | `GET /health` | **Misleading/partial** | Editable `apiUrl` input does **not** update `API_BASE_URL`; offline banner claims `"Using Calibrated Synthetic Inspection Engine"` / `"DEMO MODE ACTIVE"` even though mock fallback was removed from `api.js`. |

Also on `G:`: `App.jsx` statically imports all 7 pages and `UnderwaterBackground3D.jsx` (no `React.lazy`/`Suspense`), and `Header.jsx` still shows `"Upload Sonar Raw (.xtf/.png)"` and `"Calibrated Demo Engine"` when offline.

---

## PART 7 — End-to-End Integration

Workflow: `SonarAnalysis.jsx` → `api.js` (`POST /predict`) → `backend/app/main.py` → `InferenceManager.predict` → Ultralytics YOLO → JSON → `bboxToPercentStyle()` overlay.
- **Verified by code + mocked tests:** Request/response contract, multipart field names (`file`, `model_id`, `confidence_threshold`, `iou_threshold`), pixel-to-percent coordinate scaling (`inferenceDisplay.js`), and error propagation.
- **Race condition identified:** In `frontend/src/pages/SonarAnalysis.jsx` lines 92–114 & 160–168, switching models while `predictSonarImage` is in-flight does not abort the prior request or discard its response; when the old request resolves, `setAnalysisResult(result)` overwrites the cleared state with the previous model's detections.
- **Live end-to-end execution on `G:`:** `NOT TESTED` in this audit (live services are hosted from `D:\SIH_26057_Release_Candidate`, not `G:`).

---

## PART 8 — Testing and Quality Assurance

### Freshly Executed Read-Only Tests on `G:` (2026-11-27)

| Test Suite | Command | Result | Scope & Limitations |
|---|---|---|---|
| Backend API tests (`tests/test_backend_api.py`) | `.\.venv\Scripts\python.exe -m unittest discover -s tests -v` | **12/12 PASS** | Uses `TestClient` + mocked `InferenceManager` + synthetic Pillow images. No real `.pt` weights or GPU/CUDA executed. |
| Inference manager tests (`tests/test_inference_manager.py`) | Same `unittest` run (19 total in 64.725s) | **7/7 PASS** | Uses `FakeModel`, placeholder bytes, and patched `_torch_module`. Tests registry, switching, class mismatch, missing weights, and simulated CUDA OOM CPU fallback. |
| Frontend API & utility tests (`api.test.js`, `inferenceDisplay.test.js`) | `node --test frontend/src/services/api.test.js frontend/src/utils/inferenceDisplay.test.js` | **8/8 PASS** (393 ms) | Stubs `globalThis.fetch`; tests `/models`, `/health`, `/predict` multipart payload, error surfacing, file validation, and `bboxToPercentStyle`. |
| Python dependency consistency | `.\.venv\Scripts\python.exe -m pip check` | **PASS** (`No broken requirements found.`) | Tested on both `G:\...\.venv` and `D:\SIH_26057_Release_Candidate\.venv`. |
| Frontend production build (`npm run build`) on `G:` | — | **NOT TESTED** | Not run on `G:` to avoid mutating `G:` or hitting Google Drive npm write issues. |
| Live CORS, real YOLO inference, and browser UI on `G:` | — | **NOT TESTED** | Not executed on `G:`. |

---

## PART 9 — Release and Deployment

All four `D:` workspaces exist (`D:\SIH_26057_Backup`, `D:\SIH_26057_Frontend_Build_Test`, `D:\SIH_26057_Integration_Test`, `D:\SIH_26057_Release_Candidate`).
- **Environment observed:** Python `3.11.4` (`.venv`), PyTorch `2.11.0+cu128` (`cuda_available=True`), Ultralytics `8.4.198`, FastAPI `0.162.0`, Node `v24.15.0`, npm `11.12.1`.
- **Discrepancies between `G:` and `D:\SIH_26057_Release_Candidate`:**
  1. `D:\SIH_26057_Release_Candidate\backend\app\main.py` has `os.environ["YOLO_AUTOINSTALL"] = "false"`, plus `requirements-runtime.txt`, `requirements-torch-cu128.txt`, and `ENVIRONMENT.md` — **missing on `G:`**.
  2. `D:\SIH_26057_Release_Candidate\frontend` has `React.lazy` page splitting and corrected 2-model content in `Overview.jsx`, `DatasetInfo.jsx`, `ModelEvaluation.jsx`, `SystemWorkflow.jsx`, `SettingsPage.jsx`, `Header.jsx`, `Sidebar.jsx`, plus pre-built `dist/` — **`G:` still has the stale pre-Phase-8.15 frontend**.
  3. Neither workspace contains `.env` files or Dockerfiles (`NOT IMPLEMENTED`).

---

## PART 10 — Current Project Status

| Workstream | Status | Evidence | Remaining Work |
|---|---|---|---|
| Dataset acquisition | **COMPLETED AND VERIFIED** | `aiml/datasets/raw/ghostvision/` (6,674 imgs) & `subpipe/SubPipeMini2.zip` (10,030 SSS imgs) | Resolve GhostVision `cc-by-sa-4.0` vs `GPL` license conflict. |
| Dataset preparation | **PARTIALLY COMPLETED** | `convert_ghostvision_to_yolo.py`, `convert_subpipe_to_yolo.py`, processed YOLO splits (6,674 + 1,958) | Fix hardcoded `G:` paths in `data.yaml`; address SubPipe MD5 split leakage (100% 100s-bucket overlap). |
| Annotation verification | **PARTIALLY COMPLETED** | JSONL/COCO counts verified (9,311 GhostVision; 1,319 SubPipe); empty-label counts recorded | Audit whether empty-label images are true negatives vs filtered `Maybe-Crab-Pot` / unannotated frames. |
| Model training | **COMPLETED AND VERIFIED** | `ghostvision_yolo_baseline` (33 epochs, `best.pt`) & `subpipe_pipeline_baseline` (30 epochs, `best.pt`) | Document why GhostVision stopped at 33/50 epochs (patience=10); clean up `runs/detect/train` (`coco8.yaml`). |
| Model evaluation | **PARTIALLY COMPLETED** | Training `results.csv` exists; historical `subpipe_test_results.txt` & Phase 5 records exist | Run reproducible held-out test evaluations bound to current checkpoint SHA-256 hashes. |
| AIML integration | **COMPLETED AND VERIFIED** | `registry.py`, `manager.py`, `detection.py`, `predict.py`; 7/7 mocked unit tests pass | None for 2-model YOLO detection; future non-YOLO models need adapters. |
| Backend | **IMPLEMENTED BUT NOT VERIFIED** (on `G:`) | `backend/app/main.py` on `G:` passes 12/12 mocked API tests; lacks `YOLO_AUTOINSTALL` guard & runtime manifests present on `D:` | Sync `YOLO_AUTOINSTALL=false` and `requirements-runtime.txt` / `requirements-torch-cu128.txt` / `ENVIRONMENT.md` from `D:` or commit authoritative tree. |
| Frontend | **PARTIALLY COMPLETED** (on `G:`) | `SonarAnalysis.jsx` & `api.js` implemented (8/8 Node tests pass), but `G:` has stale 5-class UI & lacks `React.lazy` | Sync corrected `D:` frontend to `G:` (after approval) and fix `SonarAnalysis.jsx` model-switch race condition. |
| API integration | **IMPLEMENTED BUT NOT VERIFIED** (on `G:`) | Contract verified via mocked unit tests (`test_backend_api.py`, `api.test.js`) | Execute live `G:` or `D:\SIH_26057_Release_Candidate` API integration test. |
| Browser testing | **NOT TESTED** | No browser automation / Playwright / screenshot evidence recorded in `G:` | Perform full 7-page + live inference browser acceptance test. |
| Quality assurance | **PARTIALLY COMPLETED** | 19/19 Python unit tests + 8/8 Node tests + `pip check` pass | Add end-to-end unmocked inference test, frontend lint/build check, and race-condition test. |
| Deployment | **PARTIALLY COMPLETED** | `D:\SIH_26057_Release_Candidate` assembled; `ENVIRONMENT.md` written on `D:` | Decide authoritative workspace (`D:` release vs `G:`), add `.env.example` / startup scripts / optional Docker. |
| Documentation | **COMPLETED AND VERIFIED** | 5 guides in `docs/`, `README.md`, plus these 3 forensic audit docs | Update `frontend/README.md` or sync with `D:` release state. |

*(No single percentage score is claimed because no weighted rubric was predefined in the project.)*

---

## PART 11 — Future Semester Readiness (3–4 Additional Sonar Datasets/Models)

| Requirement | Current Support | Assessment |
|---|---|---|
| Additional YOLO checkpoints | **Supported** | Add `ModelConfig` entry in `aiml/src/inference/registry.py`. |
| Different image sizes | **Supported** | `ModelConfig.image_size` is per-model (`512`, `640`, etc.) and passed to `model.predict(imgsz=...)`. |
| Different class names & counts | **Supported** | `ModelConfig.class_names` is a `tuple[str, ...]` validated against `model.names`; `Detection` and `SonarAnalysis.jsx` handle arbitrary class counts/names dynamically. |
| Model-specific preprocessing | **NOT IMPLEMENTED** | `InferenceManager` passes raw image path directly to Ultralytics `predict()`. Adding CLAHE, slant-range, or channel transforms requires a new preprocessing hook in `ModelConfig` / `InferenceManager`. |
| Dynamic model selection | **Supported** | `GET /models` and `SonarAnalysis.jsx` populate dynamically from `MODEL_REGISTRY` (requires backend restart when `registry.py` is edited). |
| Consistent prediction response | **Supported** | All models return `Detection` (`class_id`, `class_name`, `confidence`, `x1,y1,x2,y2`) serialized identically by `/predict`. |
| Hardware constraint | **4 GB VRAM (RTX 3050)** | Single-active-model switching (`_drop_model` + `empty_cache`) mitigates VRAM exhaustion, assuming each individual model fits within 4 GB. |
