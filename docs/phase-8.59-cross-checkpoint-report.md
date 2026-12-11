# Phase 8.59 — Final Cross-Checkpoint Evaluation Report

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Hardware:** Local `NVIDIA GeForce RTX 3050 Laptop GPU` (4,096 MiB VRAM), Ultralytics `8.4.198`, PyTorch `2.11.0+cu128`  
**Evaluation Artifact:** `aiml/outputs/evaluation/phase_8_59/phase_8_59_cross_metrics.json`

---

## 1. Verified Checkpoint Identities

| Label | Checkpoint Path | Verified SHA-256 |
|---|---|---|
| **Crab-Pot baseline** | `runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt` | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` |
| **Crab-Pot v2 640** | `runs\phase_8_58\crab_pot_v2_640\weights\best.pt` | `d1f2992d99f9f201a8d6a04bcb45d30b49c3e7b1f90b5041631f1724b0f8ed19` |
| **Pipeline baseline** | `runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |
| **Pipeline v2** | `runs\phase_8_58\pipeline_v2_manifest\weights\best.pt` | `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71` |

---

## 2. Crab-Pot Cross-Checkpoint Comparison (`773`-Image `candidate_test`, `1,024` Objects, `187` Empty)

**Critical Independence Disclosure:**
- For **Crab-Pot baseline (`3af90d00...`)**, **`699/773` (`90.4%`)** images belong to its legacy training population (**NOT INDEPENDENT**).
- For **Crab-Pot v2 640 (`d1f2992d...`)**, **`0/773`** images were used in training, validation, or selection (**RECORDING-DISJOINT**).

| Checkpoint & `imgsz` | `mAP@0.50` | `mAP@0.50:0.95` | `conf=0.10, IoU=0.50` (`P / R / F1`, `TP/FP/FN`) | `conf=0.25, IoU=0.50` (`P / R / F1`, `TP/FP/FN`) | Small Recall (`0.10`) |
|---|---:|---:|---|---|---:|
| **Baseline (`3af90d00...`, `imgsz=640`)** *(699/773 overlap)* | `0.2563` | `0.0869` | `0.2820 / 0.4883 / 0.3575` (`500/1273/524`) | `0.4444 / 0.0039 / 0.0077` (`4/5/1020`) | `0.5696` (`131/230`) |
| **Baseline (`3af90d00...`, `imgsz=512`)** *(699/773 overlap)* | `0.3227` | `0.1173` | `0.2957 / 0.5391 / 0.3819` (`552/1315/472`) | `0.8696 / 0.0195 / 0.0382` (`20/3/1004`) | `0.6783` (`156/230`) |
| **Crab-Pot v2 (`d1f2992d...`, `imgsz=640`)** *(0/773 overlap)* | `0.2045` | `0.0660` | `0.2541 / 0.2725 / 0.2630` (`279/819/745`) | `0.0000 / 0.0000 / 0.0000` (`0/0/1024`) | `0.5130` (`118/230`) |

Both checkpoints produce `0` detections at `conf=0.50`.

---

## 3. Pipeline Cross-Checkpoint Comparison (`50`-Image `reserved_late`, `28` Objects, `22` Empty)

**Critical Independence Disclosure:**
- For **Pipeline baseline (`410d3ab6...`)**, **`44/50` (`88.0%`)** images were inside its legacy `subpipe_yolo/train` split, `2/50` in `val`, and `4/50` in `test` (**SEVERELY CONTAMINATED / NOT INDEPENDENT**).
- For **Pipeline v2 (`243e2ce9...`)**, **`0/50`** images were in training or validation, and all `50` frames sit after a **`3,119.86s` (~52-minute)** temporal gap (**WITHIN-SURVEY TEMPORAL HOLDOUT**).

| Checkpoint & `imgsz` | `mAP@0.50` | `mAP@0.50:0.95` | `conf=0.10, IoU=0.50` (`P / R / F1`, `TP/FP/FN`) | `conf=0.25, IoU=0.50` (`P / R / F1`, `TP/FP/FN`) | `conf=0.50, IoU=0.50` (`P / R / F1`, `TP/FP/FN`) |
|---|---:|---:|---|---|---|
| **Baseline (`410d3ab6...`, `640`)** *(44/50 in train!)* | `0.9926` | `0.7293` | `0.6829 / 1.0000 / 0.8116` (`28/13/0`) | `0.7568 / 1.0000 / 0.8615` (`28/9/0`) | `0.9310 / 0.9643 / 0.9474` (`27/2/1`) |
| **Pipeline v2 (`243e2ce9...`, `640`)** *(0/50 in train)* | `0.1697` | `0.0470` | `0.1039 / 0.2857 / 0.1524` (`8/69/20`) | `0.0698 / 0.1071 / 0.0845` (`3/40/25`) | `0.0714 / 0.0357 / 0.0476` (`1/13/27`) |

---

## 4. Visual Comparison & Root-Cause Diagnosis

Side-by-side / stacked visual pairs are saved in `aiml/outputs/evaluation/phase_8_59/visuals/`:
- **`crab_pot/` (`13` pairs at `conf=0.10`):**
  - `07_V2_TP_BASE_FN_Rec11_Sensor_Depth_wcp_ss_port_00118...png` shows `v2` detecting a tiny ~20×20 px crab pot (`0.13`) amidst dense vertical sonar banding where `baseline` missed it, while `04_BASE_TP_V2_FN...` shows cases where `baseline` wins due to prior legacy training exposure on `Rec11`.
  - **Root causes:** (1) **Training data leakage** (`699/773` overlap for baseline vs `0/773` + `38%` smaller train set for `v2`); (2) **Target size & clutter** (`230/1,024` objects `<1024 px²` in heavy seabed banding); (3) **Low confidence calibration** (neither `yolov8n` model exceeds `0.25` reliably).
- **`pipeline/` (`9` pairs at `conf=0.25`):**
  - `04_BASE_TP_V2_FN_HF_1693573388.869.png` shows `baseline` matching a diagonal pipe inside a dark acoustic trough that `v2` misses completely.
  - **Root causes:** (1) **Severe training-set memorization** (`44/50` `reserved_late` frames were in `baseline`'s training set); (2) **Temporal/domain shift** (`reserved_late` sits 52 minutes later and is `90%` LF `45/50` vs `10%` HF `5/50`).
