# AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery

**Smart India Hackathon (SIH) Problem Statement:** SIH 26057  
**Project Status:** Local Capstone Prototype (Development Validation & Controlled Runtime Verification Complete; Independent Acceptance & Deployment Not Performed)

**Submitted By:** `[PLACEHOLDER: Student Name(s) and Registration/Roll Number(s)]`  
**Under the Guidance of:** `[PLACEHOLDER: Faculty Guide Name and Designation]`  
**Institution:** `[PLACEHOLDER: Department, School/University Name, Academic Year]`

---

## Abstract

Manual inspection of side-scan sonar (SSS) imagery for underwater marine debris and subsea infrastructure anomalies is slow, error-prone, and requires domain expertise. This capstone prototype (SIH 26057) implements a modular web application combining an Ultralytics YOLOv8n inference layer, a FastAPI backend, and a React 19 / Vite 8 dashboard to detect two distinct acoustic targets through independent domain-specific checkpoints: **GhostVision (`crab_pot`)** for derelict crab pots and **SubPipeMiniSSS (`pipeline`)** for subsea pipelines.

Under hash-verified Phase 8.49 development validation on the Phase 8.23 GhostVision validation split (`749` images, `955` ground-truth boxes, `148` empty-label images), `crab_pot` achieved a peak `F1 = 0.4333` (`Precision = 0.3645`, `Recall = 0.5340`) at `conf = 0.10, IoU = 0.50`, `Recall = 0.7864` at `conf = 0.05`, and `Recall = 0.0052` at the default `0.25` threshold. Because `516/749` validation images overlap the legacy training population, these metrics constitute **development validation only**, not independent acceptance testing. Controlled runtime verification (Phases 8.52–8.53) confirmed FastAPI validation, CUDA inference with CPU OOM fallback, CORS alignment, and live SPA-to-backend `/health` connectivity, while interactive browser upload/overlay workflows remain `NOT TESTED` by automated browser drivers.

---

## 1. Introduction & Problem Statement

### 1.1 Problem Statement
**SIH 26057** addresses automated detection of underwater marine debris and seabed anomalies in side-scan sonar imagery. Optical underwater imaging suffers from severe light attenuation, scattering, and turbidity, making wide-area seabed surveys impractical with standard cameras. Side-scan sonar overcomes water-clarity limits by recording acoustic backscatter intensity across wide seabed swaths, but manual review of long waterfall/strip sonar logs is labor-intensive.

### 1.2 Existing System and Limitations
- Manual visual inspection by human operators leads to fatigue and missed small targets (such as submerged crab pots).
- Generic single-model optical detectors do not transfer cleanly across heterogeneous sonar domains (e.g., `640×640` consumer-grade Humminbird crab-pot contacts vs. `5000×500` subsea pipeline strips).
- Prior ad-hoc evaluation reports in the repository lacked checkpoint SHA-256 binding, reproducible evaluation scripts, or split-leakage controls.

### 1.3 Proposed System & Project Objectives
This project delivers a focused, extensible **local prototype** with the following objectives:
1. Convert and standardize GhostVision (`Crab-Pot`) and SubPipeMiniSSS (`Pipeline`) sonar datasets into YOLO format.
2. Train baseline YOLOv8n detectors independently per domain (`imgsz=512` for `crab_pot`, `imgsz=640` for `pipeline`).
3. Expose both models through a single central `MODEL_REGISTRY` and thread-safe `InferenceManager` with lazy loading, CUDA-to-CPU OOM fallback, and clean GPU memory switching.
4. Serve predictions over a validated FastAPI REST API (`YOLO_AUTOINSTALL=false`, 15 MiB limit, Pillow verification, strict `[0, 1]` thresholds).
5. Provide a React 19 + Vite 8 dashboard supporting dynamic model discovery, interactive confidence/IoU sliders, percentage-scaled bounding-box overlays, and race-condition-guarded async requests.
6. Audit dataset provenance, manifest integrity, and threshold behavior honestly without fabricating unverified metrics.

---

## 2. Background & Literature Review

`[PLACEHOLDER: Formal academic literature citations beyond repository dataset/framework documentation are not stored in this workspace and must be added by the authors prior to submission.]`

Within the repository, technical foundations rely on:
- **GhostVision Dataset (`aiml/datasets/raw/ghostvision/README.md`):** Ghost Pot Side-Scan Sonar Detection Dataset collected using consumer-grade Humminbird side-scan sonar in Delaware's Inland Bays and Delaware Bay (`6,674` images, JSON Lines `metadata.jsonl` bounding boxes).
- **SubPipeMiniSSS Dataset (`aiml/datasets/raw/subpipe/SubPipeMini2.zip`):** Contains high-frequency (`SSS_HF_images`) and low-frequency (`SSS_LF_images`) sonar strips with COCO JSON annotations (`aiml/datasets/raw/subpipe/README.md` is empty `0 B`).
- **Ultralytics YOLOv8n (`ultralytics==8.4.198`):** Single-stage anchor-free object detector initialized from `yolov8n.pt`.

---

## 3. System Architecture & Workflows

### 3.1 High-Level System Architecture

```mermaid
flowchart LR
    U[User / Browser] -->|HTTP & Multipart Image| F[React 19 + Vite 8 Dashboard]
    F -->|GET /health, /models, POST /predict| B[FastAPI Backend: backend/app/main.py]
    B -->|Lookup Metadata| R[MODEL_REGISTRY: registry.py]
    B -->|Run Prediction| M[InferenceManager: manager.py]
    M -->|Lazy Load / Switch| Y[Ultralytics YOLOv8n Checkpoints]
    Y -->|Pixel xyxy + Conf| D[Detection Objects: detection.py]
    D -->|JSON Response| B
    B -->|Scaled % Overlay| F
```

### 3.2 AIML Inference & Model-Switching Pipeline

```mermaid
flowchart TD
    REQ[POST /predict: file, model_id, conf, iou] --> VAL[Validate extension, <=15 MiB, Pillow verify, thresholds 0..1]
    VAL --> LOCK[Acquire InferenceManager RLock]
    LOCK --> CHK{Active model == model_id?}
    CHK -->|No| UNLOAD[Move prior model to CPU, del, cuda.empty_cache, gc.collect]
    UNLOAD --> LOAD[Load YOLO checkpoint & verify class_names]
    CHK -->|Yes| INF[Run YOLO.predict with imgsz, conf, iou on CUDA]
    LOAD --> INF
    INF -->|CUDA OOM| CPU[Reload on CPU & retry once]
    INF -->|Success| SORT[Sort detections by descending confidence -> JSON]
    CPU --> SORT
```

---

## 4. Technology Stack

| Layer | Technologies & Verified Versions (from `requirements-runtime.txt`, `requirements-torch-cu128.txt`, `frontend/package.json`) |
|---|---|
| **AIML & Vision** | Python 3.11.4 (`.venv`), PyTorch `2.11.0+cu128`, TorchVision `0.26.0+cu128`, Ultralytics `8.4.198`, Pillow `13.0.0` |
| **Backend API** | FastAPI `0.162.0`, Uvicorn `0.54.0`, `python-multipart==0.0.33` |
| **Frontend UI** | React `19.3.1`, Vite `8.3.5`, Tailwind CSS `3.4.17`, Lucide React `1.62.0`, `@xyflow/react`, `three`, Oxlint `1.89.0` |
| **Testing** | Python `unittest` (mocked backend/manager tests), Node built-in test runner (`node --test`) |
| **Hardware Tested** | NVIDIA GeForce RTX 3050 Laptop GPU (4 GiB VRAM, Driver `621.24`), 15.73 GiB RAM |

---

## 5. Datasets, Models & Implementation

### 5.1 Dataset Characteristics & Provenance Limitations
1. **GhostVision (`crab_pot`):**
   - **Splits (`aiml/src/convert_ghostvision_to_yolo.py`):** `6,674` images total (`5,721` train, `555` val, `398` test). Maps only `Crab-Pot` to class `0` and skips `Maybe-Crab-Pot`.
   - **Limitations:** Source README front matter specifies `cc-by-sa-4.0` while prose mentions `GPL license` (unresolved conflict). Processed `data.yaml` contains machine-specific paths; Phase 8.30 showed `516/749` Phase 8.23 validation images overlap legacy training.
2. **SubPipeMiniSSS (`pipeline`):**
   - **Splits (`aiml/src/convert_subpipe_to_yolo.py`):** `1,958` images total (`1,594` train, `179` val, `185` test) converted from PBM to single-channel grayscale PNG (`L`), class `0: Pipeline`.
   - **Limitations:** Splits were assigned via MD5 hash of filename rather than verified survey/session isolation (leakage risk). Dataset license is unspecified (`README.md` is `0 B`).

### 5.2 Registered Models (`aiml/src/inference/registry.py`)

| Model ID | Display Name | Class | `imgsz` | Training Run Settings (`args.yaml`) | Checkpoint SHA-256 |
|---|---|---|---:|---|---|
| `crab_pot` | GhostVision Crab-Pot Detector | `Crab-Pot` | `512` | YOLOv8n, 50 req / 33 logged rows, batch 2, CUDA, mosaic 1.0 | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` |
| `pipeline` | SubPipeMiniSSS Pipeline Detector | `Pipeline` | `640` | YOLOv8n, 30 epochs, batch 1, CUDA, mosaic 1.0 | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |

### 5.3 Backend (`backend/app/main.py`)
- Sets `os.environ["YOLO_AUTOINSTALL"] = "false"` before importing AIML modules.
- Endpoints: `GET /`, `GET /health` (reports `model_manager_ready`, `model_loaded`, `active_model_id`, `device`, checkpoint availability without eagerly loading weights), `GET /models`, and `POST /predict`.
- Enforces `15 MiB` streaming upload cap (`HTTP 413`), extension allowlist (`.png`, `.jpg`, `.jpeg`, `.bmp`, `.webp`), Pillow `verify()` + format match (`HTTP 400`), unknown `model_id` (`HTTP 404`), `[0, 1]` confidence/IoU validation (`HTTP 422`), and `finally` temp-file cleanup.
- Configures CORS for `http://localhost:5173,http://localhost:5174` plus comma-separated `BACKEND_CORS_ORIGINS`.

### 5.4 Frontend (`frontend/src/`)
- `App.jsx` lazy-loads 7 pages (`Overview`, `SonarAnalysis`, `DetectionResults`, `ModelEvaluation`, `SystemWorkflow`, `DatasetInfo`, `SettingsPage`) and polls `checkBackendHealth()` every `15s`.
- `services/api.js` reads `VITE_API_URL` (default `http://localhost:8000`) and posts multipart `FormData` (`file`, `model_id`, `confidence_threshold`, `iou_threshold`).
- `SonarAnalysis.jsx` defaults to `confidence = 0.25`, `iou = 0.45`, converts pixel `xyxy` boxes via `bboxToPercentStyle()`, renders confidence/class badges and tables, and guards against stale async responses using `requestSequence = useRef(0)` + `resetInference()` / `runInference()`. `DetectionResults.jsx` is currently a placeholder linking to `SonarAnalysis`.

---

## 6. Evaluation Results & Integrity Verification

### 6.1 GhostVision (`crab_pot`) Phase 8.49 Manifest-Bound Development Validation
Evaluated by isolated `scorer.py` (`experiments/phase_8_47_crab_pot_manifest_val_eval/`) against `crab_pot_manifest_v1.csv` (SHA-256 `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc`) and `best.pt` (`3af90d00...`). All metrics across `metrics.json`, `image_results.csv`, and `object_errors_005.csv` are 100% consistent:
- **Split population:** `749` images (`601` positive images, `148` empty-label images), `955` ground-truth objects (`310` small `<1024 px²`, `639` medium `<9216 px²`, `6` large `>=9216 px²`).

| Conf | Match IoU | TP | FP | FN | Precision | Recall | F1 | Empty Images w/ FP (of 148) | Empty FP Boxes |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `0.05` | `0.50` | 751 | 1,881 | 204 | 0.2853 | **0.7864** | 0.4187 | 72 (48.6%) | 214 |
| `0.05` | `0.75` | 286 | 2,346 | 669 | 0.1087 | 0.2995 | 0.1595 | — | — |
| `0.10` | `0.50` | 510 | 889 | 445 | 0.3645 | 0.5340 | **0.4333** | 36 (24.3%) | 51 |
| `0.10` | `0.75` | 182 | 1,217 | 773 | 0.1301 | 0.1906 | 0.1546 | — | — |
| `0.15` | `0.50` | 263 | 418 | 692 | 0.3862 | 0.2754 | 0.3215 | 8 (5.4%) | 9 |
| `0.25` | `0.50` | 5 | 5 | 950 | **0.5000** | 0.0052 | 0.0104 | 0 (0.0%) | 0 |

- **Object-Size Recall (`conf=0.05, IoU=0.50`):** Small `0.7484` (`232/310`), Medium `0.8028` (`513/639`), Large `1.0000` (`6/6`). At `conf=0.25, IoU=0.50`: Small `0.0000`, Medium `0.0078`, Large `0.0000`.
- **Mandatory Qualification:** **516 of 749 images overlap legacy training.** This is **development validation only** — independent acceptance testing was **not performed**.

### 6.2 SubPipeMiniSSS (`pipeline`) Recorded Metrics (Unverified Checkpoint Linkage & Temporal Leakage)
- **Training-loop validation (`results.csv`, epoch 29/30):** `P=0.99825, R=0.93548, mAP@0.50=0.99054, mAP@0.50:0.95=0.76462`.
- **Phase 8.56 reproducible legacy test (`185` images, `410d3ab6...`):** `mAP@0.50 = 0.9950`, `mAP@0.50:0.95 = 0.7458`, `F1 = 0.9846` at `conf=0.25`. **However, forensic leakage analysis proved `185/185` test frames sit within `<= 2.0` seconds (`171/185 <= 1.0s`) of training frames** (`NOT INDEPENDENT`).
- **Phase 8.58/8.59 temporal-generalization benchmark (`pipeline_v2_manifest`, `243e2ce9...`):** Removing leakage yields `mAP@0.50 = 0.8401` on 60s-guarded validation (`437` imgs), dropping to **`mAP@0.50 = 0.1697`, `mAP@0.50:0.95 = 0.0470`, `F1 = 0.0845` (`conf=0.25`)** on the 52-minute-separated `reserved_late` holdout (`50` imgs).

### 6.3 Reconciled Final Registry & Phase 8.60–8.61 `crab_pot_v3` Independent Evaluation
In Phase 8.61, `MODEL_REGISTRY["crab_pot"]` was updated to **`runs/phase_8_60/crab_pot_v3/weights/best.pt`** (`da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97`), trained on the recording-disjoint `crab_pot_manifest_v1.csv` split (`3,529` train, `imgsz=640`, `cls=1.0`, `0/773` overlap with `candidate_test`):
- **Recording-disjoint `candidate_test` (`773` images, `1,024` objects, `187` empty):** **`mAP@0.50 = 0.3750`**, **`mAP@0.50:0.95 = 0.1316`**; at `conf=0.10, IoU=0.50`: `P=0.3104, R=0.6533, F1=0.4209` (`669` TP, `1,486` FP, `355` FN, Small recall `0.6957`); at `conf=0.25, IoU=0.50`: `P=0.5105, R=0.1895, F1=0.2764` (`194` TP, `186` FP, `830` FN).
- **Prototype Demo vs. Independent Generalization:** Live API/frontend fixtures demonstrate end-to-end prototype integration (`crab_pot_v3` detects positive targets at `conf=0.10` and `pipeline` detects `HF_1693569397.779.png` at `0.7804`), but neither model meets production/deployment readiness due to Crab-Pot false positives/missed detections and Pipeline's weak cross-session generalization.

---

## 7. Testing & Runtime Verification Summary

- **Automated Unit Tests (Phase 8.62):** Backend `test_backend_api.py` (`12/12` PASS), `test_inference_manager.py` (`7/7` PASS), Frontend `node --test` (`8/8` PASS) — **Total: `27/27 PASS`**.
- **Controlled Live Runtime & API Checks (Phases 8.52–8.53, port `8004`, CUDA):**
  - `GET /`, `/health`, `/models`, CORS `OPTIONS /predict`: **PASS**.
  - `pipeline` (`test_inputs/pipeline_positive/HF_1693569397.779.png`, `conf=0.25`): `HTTP 200`, `1` detection (`Pipeline`, `0.7804`, `308.1–382.88 ms`).
  - `crab_pot` (`test_inputs/crab_pot/Contact_0...jpg`, `conf=0.25` & `0.10`): `HTTP 200`, `0` detections (`11.59 ms` warm).
  - Error handling: `400` (`.txt`/invalid/empty), `404` (unknown model), `413` (`>15 MiB`), `422` (invalid threshold) — **PASS**.
- **Headless Chrome SPA Check (Phase 8.53, port `5176`):** Initial dashboard load and live `/health` connection (`FastAPI Online`, `API LINK CONNECTED`, `Device: cuda`) verified (**PASS**); interactive UI clicks, upload, and box overlays remain **`NOT TESTED`** by browser automation.

---

## 8. Limitations, Future Scope & Conclusion

### 8.1 Limitations
1. **No Independent Acceptance Testing:** `516/749` GhostVision validation images overlap legacy training; SubPipeMiniSSS lacks hash-bound held-out evaluation and session-isolated splits.
2. **GhostVision Default Threshold Under-Detection:** `conf=0.25` yields `0.52%` recall (`max=0.3197`), and `IoU=0.75` drops TPs by `61.9%` at `conf=0.05`.
3. **Prototype Security & Offline Scope:** No authentication or rate limiting in FastAPI; host-level offline isolation remains **NOT VERIFIED**.
4. **Interactive Browser Automation `NOT TESTED`:** Requires manual pre-demo click-through.

### 8.2 Future Scope
- Acquire recording-isolated independent acceptance datasets for both domains.
- Retrain GhostVision with sonar-appropriate augmentations to improve confidence calibration above `0.25` and box tightness at `IoU=0.75`.
- Add 3–4 additional underwater debris/anomaly models cleanly via `MODEL_REGISTRY` (`docs/future-model-extensibility.md`).

### 8.3 Conclusion
SIH 26057 successfully delivers a working, verifiable local capstone prototype integrating two domain-specific YOLOv8n sonar detectors, a validated FastAPI backend, and a React/Vite dashboard. Through disciplined manifest-bound evaluation (Phase 8.49–8.50) and controlled runtime checks (Phase 8.52–8.54), both system capabilities and dataset/calibration limitations are transparently documented for academic review.

---

## 9. References (Repository-Verified Sources Only)

1. `aiml/datasets/raw/ghostvision/README.md` — Ghost Pot Side-Scan Sonar Detection Dataset documentation.
2. `aiml/datasets/raw/subpipe/SubPipeMini2.zip` & `archive_contents.txt` — SubPipeMiniSSS dataset archive (`aiml/datasets/raw/subpipe/README.md` is empty).
3. Ultralytics YOLOv8n (`ultralytics==8.4.198`) & PyTorch (`torch==2.11.0+cu128`) runtime specifications (`backend/requirements-runtime.txt`, `backend/requirements-torch-cu128.txt`).
4. Internal Phase Reports (`D:\SIH_26057_Release_Candidate\docs\`): `data-models-and-evaluation.md`, `api-and-frontend.md`, `phase-8.47` through `phase-8.55`.
5. `[PLACEHOLDER: Additional peer-reviewed sonar/YOLO literature references to be added by the capstone team.]`
