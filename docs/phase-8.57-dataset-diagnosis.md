# Phase 8.57 — Rapid Dataset Diagnosis Report

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Analysis Artifact:** `aiml/outputs/evaluation/phase_8_57/diagnosis_summary.json` (generated read-only by `diagnose_datasets.py`)

---

## 1. GhostVision (`crab_pot`) Diagnosis

### 1.1 Image Dimensions, Label Validity, and Resizing Effect
- **Image dimensions:** All `6,674` processed images (`train=5,721`, `val=555`, `test=398`) are **`640 × 640`**.
- **Label validity:** **`0` invalid or malformed boxes** across all `9,310` boxes (`train=7,468`, `val=1,275`, `test=567`).
- **Box geometry at native `640 × 640` vs. baseline `imgsz=512` (`0.64×` area scaling):**

| Metric | Native `640 × 640` | Downsampled `512 × 512` | Impact |
|---|---:|---:|---|
| **Width (min / p10 / median / p90 / max)** | `0.96 / 16.50 / 38.50 / 85.00 / 231.10 px` | `0.77 / 13.20 / 30.80 / 68.00 / 184.88 px` | Extreme-small boxes shrink below 1 px |
| **Height (min / p10 / median / p90 / max)** | `0.66 / 14.66 / 38.67 / 87.13 / 236.27 px` | `0.53 / 11.73 / 30.94 / 69.70 / 189.02 px` | Weakens fine sonar shadow features |
| **Area (min / p10 / median / p90 / max)** | `16.19 / 255.00 / 1,494.69 / 6,853.47 / 32,904.30 px²` | `10.36 / 163.20 / 956.60 / 4,386.22 / 21,058.75 px²` | Median box drops below `1,024 px²` |
| **Small (`<1024 px²`)** | `3,819` (`41.0%`) | **`4,800` (`51.6%`)** | **+981 boxes forced into small tier** |
| **Medium (`1024–9216 px²`)** | `5,124` (`55.0%`) | `4,468` (`48.0%`) | — |
| **Large (`>=9216 px²`)** | `367` (`3.9%`) | `42` (`0.5%`) | — |

### 1.2 Smallest-Object Performance & Error Patterns
- **Phase 8.56 Legacy Test (`398` imgs, `567` objects):**
  - At `conf=0.25, IoU=0.50`: Small (`117` boxes) recall = **`0.0000` (`0/117`)**; Medium (`438`) = `0.0137` (`6/438`); Large (`12`) = `0.0000`.
  - At `conf=0.10, IoU=0.50`: Small recall rises to `0.6667` (`78/117`), Medium to `0.4384` (`192/438`), Large to `0.4167` (`5/12`), but FPs jump to `548` (`35/64` empty images produce `53` FP boxes).
- **Phase 8.49 Manifest Val (`749` imgs, `955` objects, `516/749` legacy overlap):**
  - At `conf=0.25, IoU=0.50`: Small (`310`) recall = **`0.0000` (`0/310`)**. At `conf=0.05, IoU=0.50 → 0.75`: Small recall drops `0.7484 → 0.3419` (`-54.3%`).
- **Visual Diagnosis (Phase 8.56):** Missed targets (`baycove_07_06...`) are small low-contrast spots inside dense seabed-ridge clutter; FPs (`Rec8_wcp_ss_port_00007...`) trigger on bright acoustic speckle/rocks.

### 1.3 Baseline Training Bottlenecks & Most Promising Improvement
- `ghostvision_yolo_baseline` trained with `imgsz=512`, `batch=2`, `patience=10`, stopping at **epoch 33** (`6,038.99s` ≈ `1h 41m`, `183.0 s/epoch`).
- **Most promising evidence-backed improvement:** Train an isolated experimental model at **native `imgsz=640`** (recovering the `36%` area lost to `512` downsampling), **`batch=4` or `8` + `cos_lr=True` + `patience=15`** on the recording-disjoint **`crab_pot_manifest_v1.csv`** split (`train=3,529`, `val=749`, `candidate_test=773` — zero recording overlap between `train`, `val`, and `candidate_test`).

---

## 2. SubPipeMiniSSS (`pipeline`) Diagnosis & Independent Split Feasibility

### 2.1 Dataset Structure & Timestamp Continuity
- **Dimensions & Bands:** `1,958` grayscale PNGs: `LF` = `1,055` (`2500 × 500`), `HF` = `903` (`5000 × 500`).
- **Unique Timestamps:** `1,056` timestamps spanning `1693569219.799` to `1693573392.819` (`4,173.02s`).
- **Temporal Gap Audit (`gap >= 10s`):** Only **one** large gap exists in the entire dataset:
  - **Main survey pass:** `1693569219.799 → 1693570229.000` (`1,009.20s` continuous, `1,908` frames).
  - **Gap:** **`3,119.86 seconds` (~52 minutes)** with zero frames.
  - **Late isolated pass (`reserved_late`):** `1693573348.860 → 1693573392.819` (`43.96s` pass, **`50` images: `5` HF, `45` LF; `28` objects, `22` empty**).

### 2.2 Usable Session/Temporally Separated Split (`pipeline_manifest_v1.csv`)
- **Can a genuinely independent split be constructed?**
  - **For the existing checkpoint (`410d3ab6...`):** **NO**, because legacy `subpipe_yolo/train` (`1,594` frames) spans all `12` 100s buckets (`max` gap from any `val`/`test` frame to `train` is `2.0s`).
  - **For a new retrained model:** **YES (temporally separated within-dataset split)** using `pipeline_manifest_v1.csv`:
    - `train`: **`1,351` images** (`1,025` objects), `ts 1693569219.799–1693569899.930`
    - `excluded_guard` (dropped buffer): `120` images (`0` objects), `60s` gap (`1693569900.930–1693569959.939`)
    - `validation`: **`437` images** (`266` objects), `ts 1693569960.939–1693570229.000`
    - `reserved_late` (52-minute isolated holdout): **`50` images** (`28` objects, `22` empty), `ts 1693573348.860–1693573392.819`
  - **Caveat:** Even `reserved_late` is only `50` frames (`5` HF, `45` LF) from the same survey day, so it is a **temporally isolated within-dataset holdout**, not an external multi-survey acceptance dataset.
