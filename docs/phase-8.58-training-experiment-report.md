# Phase 8.58 — Controlled Model Retraining and Independent Evaluation Report

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**GPU:** `NVIDIA GeForce RTX 3050 Laptop GPU` (4,096 MiB VRAM), Ultralytics `8.4.198`, PyTorch `2.11.0+cu128`  
**Preservation Status:** Both baseline checkpoints (`3af90d00...` and `410d3ab6...`), original datasets, manifests, backend, and frontend remain **100% untouched**. `MODEL_REGISTRY` was **not** modified.

---

## 1. P1 — Pipeline Temporal-Generalization Experiment (`pipeline_v2_manifest`)

### 1.1 Pre-Training Verification (`p1_preflight.json`)
- **Manifest:** `dataset_manifests/phase_8_23/pipeline_manifest_v1.csv` (SHA-256 `4939...` verified in `p1_preflight.json`).
- **Exact Split Counts:** `train = 1,351`, `validation = 437`, `reserved_late = 50`, `excluded_guard = 120`.
- **Independence Verification:** `0` image SHA-256 overlap between `reserved_late` and `train`/`validation`; `reserved_late` is separated from `validation` by **`3,119.86 seconds` (~52 minutes)**.
- **Limitations of `reserved_late`:** Only `50` frames (`5` HF, `45` LF, `28` objects, `22` empty) from the same survey day — a **within-survey temporal holdout**, not an external multi-survey acceptance dataset.

### 1.2 Training & Checkpoint Details
- **Run Directory:** `runs/phase_8_58/pipeline_v2_manifest/`
- **Settings:** `D:\SIH_26057_Backup\trained_models\yolov8n.pt`, `imgsz=640`, `batch=4`, `epochs=35`, `patience=10`, `cos_lr=True`, `amp=True`, `seed=0`, `deterministic=True`.
- **Runtime:** `423.13 seconds` (~`7.1 min`).
- **Best Checkpoint SHA-256:** `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71`

### 1.3 Post-Training Evaluation (`p1_results.json`)

**A. Temporally Guarded Validation (`437` images, `266` objects, `171` empty, `60s` guard from `train`):**
- Ultralytics `model.val(iou=0.45)`: `Box(P) = 0.7813`, `Box(R) = 0.8083`, **`mAP@0.50 = 0.8401`**, **`mAP@0.50:0.95 = 0.4613`**.
- Threshold sweeps (`IoU=0.50`):
  - `conf=0.10`: `TP=222, FP=211, FN=44`, `P=0.5127, R=0.8346, F1=0.6352` (`23/171` empty w/ FP, `24` boxes)
  - `conf=0.25`: `TP=222, FP=130, FN=44`, `P=0.6307, R=0.8346, F1=0.7184` (`14/171` empty w/ FP, `14` boxes)
  - `conf=0.50`: `TP=201, FP=77, FN=65`, `P=0.7230, R=0.7556, F1=0.7390` (`7/171` empty w/ FP, `7` boxes)

**B. Reserved Late Temporal Holdout (`50` images, `28` objects, `22` empty, `52m` gap after `validation`):**
- Ultralytics `model.val(iou=0.45)`: `Box(P) = 0.1617`, `Box(R) = 0.5000`, **`mAP@0.50 = 0.1697`**, **`mAP@0.50:0.95 = 0.0470`**.
- Threshold sweeps (`IoU=0.50`):
  - `conf=0.10`: `TP=8, FP=69, FN=20`, `P=0.1039, R=0.2857, F1=0.1524` (`21/22` empty w/ FP, `29` boxes)
  - `conf=0.25`: `TP=3, FP=40, FN=25`, `P=0.0698, R=0.1071, F1=0.0845` (`15/22` empty w/ FP, `18` boxes)
  - `conf=0.50`: `TP=1, FP=13, FN=27`, `P=0.0714, R=0.0357, F1=0.0476` (`4/22` empty w/ FP, `4` boxes)

---

## 2. P2 — Crab-Pot Native Resolution Experiment (`crab_pot_v2_640`)

### 2.1 Pre-Training Verification (`p2_preflight.json`)
- **Manifest:** `dataset_manifests/phase_8_23/crab_pot_manifest_v1.csv` (`train=3,529`, `validation=749`, `candidate_test=773`).
- **Independence Verification:** `0` shared recording IDs and `0` shared image SHA-256s across `train`, `validation`, and `candidate_test`. `candidate_test` (`Rec3, Rec11, Rec14, Rec20`) was strictly excluded from training, augmentation, and checkpoint selection.

### 2.2 Training & Checkpoint Details
- **Run Directory:** `runs/phase_8_58/crab_pot_v2_640/`
- **Settings:** `D:\SIH_26057_Backup\trained_models\yolov8n.pt`, `imgsz=640`, `batch=4`, `epochs=50` (early-stopped at **epoch 28** with `patience=15`), `cos_lr=True`, `amp=True`, `seed=0`, `deterministic=True`.
- **Runtime:** `1,666.29 seconds` (~`27.8 min`).
- **Best Checkpoint SHA-256:** `d1f2992d99f9f201a8d6a04bcb45d30b49c3e7b1f90b5041631f1724b0f8ed19`

### 2.3 Post-Training Evaluation (`p2_results.json`)

**A. Recording-Disjoint Validation (`749` images, `955` objects, `148` empty):**
- Ultralytics `model.val(iou=0.45)`: `Box(P) = 0.3084`, `Box(R) = 0.5916`, **`mAP@0.50 = 0.2962`**, **`mAP@0.50:0.95 = 0.0987`**.
- Threshold sweeps (`IoU=0.50`):
  - `conf=0.10`: `TP=342, FP=579, FN=613`, `P=0.3713, R=0.3581, F1=0.3646` (`46/148` empty w/ FP, `61` boxes). Small recall `0.5581` (`173/310`), Medium `0.2598` (`166/639`), Large `0.5000` (`3/6`).
  - `conf=0.25` & `0.50`: `TP=0, FP=0, FN=955` (`0` predictions `>= 0.25`).

**B. Recording-Disjoint Candidate Test (`773` images, `1,024` objects, `187` empty — unseen recordings):**
- Ultralytics `model.val(iou=0.45)`: `Box(P) = 0.2314`, `Box(R) = 0.5859`, **`mAP@0.50 = 0.2045`**, **`mAP@0.50:0.95 = 0.0660`**.
- Threshold sweeps (`IoU=0.50`):
  - `conf=0.10`: `TP=279, FP=819, FN=745`, `P=0.2541, R=0.2725, F1=0.2630` (`72/187` empty w/ FP, `84` boxes). Small recall `0.5130` (`118/230`), Medium `0.2161` (`158/731`), Large `0.0476` (`3/63`).
  - `conf=0.25` & `0.50`: `TP=0, FP=0, FN=1,024`.

---

## 3. Recommended Final Models (No Auto-Promotion)
- **Do NOT replace `MODEL_REGISTRY` entries automatically.**
  - Retain `crab_pot` baseline (`3af90d00...`) and `pipeline` baseline (`410d3ab6...`) in the running demo app, since `crab_pot` baseline still has higher F1 on `validation (749)` (`0.4333` vs `0.3646` at `0.10`, though assisted by `516/749` legacy overlap) and `pipeline` baseline already powers verified demo fixtures.
  - Report `pipeline_v2_manifest` (`243e2ce9...`) and `crab_pot_v2_640` (`d1f2992d...`) alongside the baselines in the capstone report as **uncontaminated, manifest-disjoint generalization benchmarks** proving why independent multi-survey data and stronger small-object/confidence calibration are needed.
