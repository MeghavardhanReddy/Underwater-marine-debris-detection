# Phase 8.56 — Rapid Final Model Verification and Targeted Improvement Report

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Evaluator Environment:** Python `3.11.4`, Ultralytics `8.4.198`, PyTorch `2.11.0+cu128`, CUDA (`NVIDIA GeForce RTX 3050 Laptop GPU`)  
**Evaluation Artifacts:** `aiml/outputs/evaluation/phase_8_56/`

---

## 1. Phase 1 — Checkpoint Integrity

| Model ID | Checkpoint Path | Recorded SHA-256 | Current SHA-256 | Status |
|---|---|---|---|---|
| `crab_pot` | `runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt` | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` | **EXACT MATCH** |
| `pipeline` | `runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` | **EXACT MATCH** |

Neither checkpoint was modified, replaced, or retrained.

---

## 2. Phase 2 — Reproducible Test-Split Evaluation

**Commands executed (with `YOLO_OFFLINE=True`, `YOLO_AUTOINSTALL=false`):**
- Leakage & split analysis: `.\.venv\Scripts\python.exe -B -u aiml\outputs\evaluation\phase_8_56\analyze_leakage.py`
- Evaluation & visual generation: `.\.venv\Scripts\python.exe -B -u aiml\outputs\evaluation\phase_8_56\run_eval_and_visuals.py`
  - Uses isolated temporary YAMLs `aiml/outputs/evaluation/phase_8_56/crab_pot_test_data.yaml` (`imgsz=512`, `iou=0.45`, `cuda:0`) and `pipeline_test_data.yaml` (`imgsz=640`, `iou=0.45`, `cuda:0`) pointing read-only to `D:\SIH_26057_Backup\aiml\datasets\processed\...`.

### 2.1 Result Classification & Provenance Notice

| Category | Status | Source |
|---|---|---|
| **1. Training metrics** | Recorded in `results.csv` | `ghostvision_yolo_baseline/results.csv`, `subpipe_pipeline_baseline/results.csv` |
| **2. Validation metrics** | Verified for `crab_pot` (Phase 8.49) | `experiments/phase_8_47_crab_pot_manifest_val_eval/outputs/metrics.json` (`749` imgs, `516/749` overlap) |
| **3. Historical test metrics** | Unlinked provenance | `aiml/outputs/evaluation/subpipe_test_results.txt` (`P=0.992, R=0.992, mAP50=0.995, mAP50-95=0.748`) |
| **4. Reproducible held-out test metrics** | **EXECUTED IN PHASE 8.56** | `aiml/outputs/evaluation/phase_8_56/phase_8_56_metrics.json` (**NOT INDEPENDENT** due to leakage/session overlap; see Section 3) |
| **5. Group-independent metrics** | **UNAVAILABLE** | `subpipe_yolo/train` spans every 100s bucket (`max` gap of `test`/`val` to `train` is `2.0s`, `0` frames `>=10s` away) |

### 2.2 Crab-Pot (`crab_pot`, `imgsz=512`) — Legacy Test Split (`398` images, `567` objects, `64` empty)
- **Ultralytics `model.val(split='test', iou=0.45)`:** `Box(P) = 0.3100`, `Box(R) = 0.6737`, `mAP@0.50 = 0.3184`, `mAP@0.50:0.95 = 0.1120` (`29.26s`).
- **Deterministic `model.predict(conf=0.01, iou=0.45)` Threshold Sweep (`6.69s`):**

| Conf | IoU | TP | FP | FN | Precision | Recall | F1 | Empty w/ FP (of 64) | Empty FP Boxes |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `0.10` | `0.50` | 275 | 548 | 292 | 0.3341 | **0.4850** | **0.3957** | 35 | 53 |
| `0.10` | `0.75` | 97 | 726 | 470 | 0.1179 | 0.1711 | 0.1396 | 35 | 53 |
| `0.25` | `0.50` | 6 | 1 | 561 | **0.8571** | 0.0106 | 0.0209 | 0 | 0 |
| `0.25` | `0.75` | 5 | 2 | 562 | 0.7143 | 0.0088 | 0.0174 | 0 | 0 |
| `0.50` | `0.50` | 0 | 0 | 567 | 0.0000 | 0.0000 | 0.0000 | 0 | 0 |

- **Size Recall (`conf=0.10, IoU=0.50`):** Small (`117`): `0.6667` (`78/117`), Medium (`438`): `0.4384` (`192/438`), Large (`12`): `0.4167` (`5/12`). At `conf=0.25, IoU=0.50`: Small `0.0000`, Medium `0.0137` (`6/438`), Large `0.0000`.

### 2.3 Pipeline (`pipeline`, `imgsz=640`) — Legacy Test Split (`185` images, `129` objects, `61` empty) — **NOT INDEPENDENT**
- **Ultralytics `model.val(split='test', iou=0.45)`:** `Box(P) = 0.9994`, `Box(R) = 0.9922`, `mAP@0.50 = 0.9950`, `mAP@0.50:0.95 = 0.7458` (`21.71s`). *(Closely matches historical `subpipe_test_results.txt`: `P=0.992, R=0.992, mAP50=0.995, mAP50-95=0.748`.)*
- **Deterministic `model.predict(conf=0.01, iou=0.45)` Threshold Sweep (`3.95s`):**

| Conf | IoU | TP | FP | FN | Precision | Recall | F1 | Empty w/ FP (of 61) | Empty FP Boxes |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `0.10` | `0.50` | 128 | 16 | 1 | 0.8889 | **0.9922** | 0.9377 | 1 | 1 |
| `0.10` | `0.75` | 115 | 29 | 14 | 0.7986 | 0.8915 | 0.8425 | 1 | 1 |
| `0.25` | `0.50` | 128 | 3 | 1 | 0.9771 | **0.9922** | 0.9846 | 1 | 1 |
| `0.25` | `0.75` | 115 | 16 | 14 | 0.8779 | 0.8915 | 0.8846 | 1 | 1 |
| `0.50` | `0.50` | 127 | 1 | 2 | **0.9922** | 0.9845 | **0.9883** | 0 | 0 |
| `0.50` | `0.75` | 114 | 14 | 15 | 0.8906 | 0.8837 | 0.8872 | 0 | 0 |

---

## 3. Phase 3 — Dataset Leakage & Split Integrity Investigation

Evidence file: `aiml/outputs/evaluation/phase_8_56/leakage_analysis.json`.

### 3.1 Pipeline (`subpipe_yolo`) — Severe Temporal Leakage Confirmed (`NOT INDEPENDENT`)
- **Split Counts:** `train`: `1,594` imgs (`1,066` objs, `577` empty); `val`: `179` imgs (`124` objs, `58` empty); `test`: `185` imgs (`129` objs, `61` empty). `0` malformed labels.
- **Exact SHA-256 / cross-band timestamp overlap (`train` vs `test`):** `0` exact duplicates.
- **Timestamp & Bucket Overlap:**
  - **All `12` of `12` 100-second buckets** overlap across `train`, `val`, and `test`.
  - **`64` 10-second buckets** overlap between `train` and `test`.
  - **Nearest `train` timestamp gap for the `185` `test` frames:** **`171/185` (`92.4%`) are within `<= 1.0` second** of a `train` frame, and **`185/185` (`100%`) are within `<= 2.0` seconds** (`min = 0.99s`, `median = 1.0s`, `max = 2.0s`).
  - Mapped to Phase 8.23's temporally grouped `pipeline_manifest_v1.csv`: `110` legacy `test` images belong to `train`, `16` to `excluded_guard`, `55` to `validation`, and `4` to `reserved_late`.
- **Group-Separated Evaluation Feasibility:** **`0` images** in `val` or `test` are `>= 10s` separated from `subpipe_yolo/train` (`max` gap = `2.0s`). Because the registered `pipeline` checkpoint was trained on `subpipe_yolo/train` across the entire survey, **no group-independent split exists for this checkpoint without retraining on temporally held-out sessions**.

### 3.2 Crab-Pot (`ghostvision_yolo`)
- **Split Counts:** `train`: `5,721` imgs (`7,468` objs, `1,431` empty); `val`: `555` imgs (`1,275` objs, `53` empty); `test`: `398` imgs (`567` objs, `64` empty). `0` malformed labels.
- **Duplicate Check (`train` vs `test`):** `0` exact SHA-256 duplicates; `0` perceptual dHash (`Hamming <= 3`) near-duplicates.
- **Recording Composition of `test` (`398` imgs):** `Rec9: 233`, `Rec8: 76`, `Rec14: 74`, `UNKNOWN: 15` (mapped via `crab_pot_manifest_v1.csv`: `233` `validation`, `76` `train`, `74` `candidate_test`, `15` `reserved`). Note that while image hashes are disjoint, `Rec8` and `Rec14` recordings are shared with legacy training populations, so this split is **not certified survey-independent**.

---

## 4. Phase 4 — Visual Diagnosis

Generated in `aiml/outputs/evaluation/phase_8_56/visuals/` (`17` `crab_pot` PNGs, `14` `pipeline` PNGs; green = GT, red + yellow text = prediction at `conf=0.25`):
- **Crab-Pot (`crab_pot`):**
  - `01_TP_Rec9...`: Cleanly detects bright-return + dark-shadow crab pots at `conf=0.27`.
  - `05_FN_MISSED_baycove_07_06...`: Missed ground-truth crab pot is a very small, low-contrast acoustic speck embedded in heavy amber seabed-ridge clutter; downscaling `640×640 -> imgsz=512` combined with low baseline confidence calibration (`0.25` threshold misses `561/567` objects) explains the severe recall collapse (`0.0106` at `0.25` vs `0.4850` at `0.10`).
- **Pipeline (`pipeline`):**
  - `01_TP_HF_1693569378.780`: High-contrast dark acoustic shadow on wide `5000×500` swath detected cleanly (`0.53`).
  - `07_FN_MISSED_HF_1693570047.959`: Only `1/129` missed object at `conf=0.25` — a faint, thin linear feature near the lower swath edge.
  - Because `185/185` test frames are `<= 2.0s` from `train` frames, the visual patterns of seabed clutter and pipe geometry in `test` closely mirror adjacent `train` frames.

---

## 5. Phase 5 — Targeted Improvement Decision & Capstone Claim Verdict

1. **Recommended Targeted Improvement (No Blind Retraining):**
   - **Short-term (Zero-retraining / Capstone Delivery):** Retain both checkpoints intact, keep default `0.25` in code, and recommend **confidence threshold tuning (`conf=0.10`)** strictly as a disclosed development/demo operating point for `crab_pot` (`F1` improves from `0.0209` to `0.3957` on test, and `0.0104` to `0.4333` on Phase 8.49 val).
   - **Next-phase ML Improvement (If retraining is authorized later):**
     - For `crab_pot`: retrain with `imgsz=640` (matching native `640×640` instead of `512` downsampling), higher small-object loss/mosaic weighting, and recording-disjoint manifest splits (`crab_pot_manifest_v1.csv`).
     - For `pipeline`: retrain strictly on Phase 8.23's temporally separated `pipeline_manifest_v1.csv` (`train=1,351`, `val=437`, `reserved_late=50`) rather than filename-MD5 splits so metrics reflect real survey generalization.
2. **What Can Honestly Be Claimed in the Capstone:**
   - **Can claim:** Working two-model FastAPI + React/Vite prototype (`cuda` + CPU fallback), hash-verified reproducible evaluation of both checkpoints on their legacy test splits (`crab_pot` `mAP50=0.3184`, `F1=0.3957` at `conf=0.10`; `pipeline` `mAP50=0.9950`, `F1=0.9846` at `conf=0.25`), and forensic proof explaining both models' behavior.
   - **Cannot claim:** Independent generalization or production readiness for either model (`pipeline` `99.5% mAP50` is inflated by `<= 2.0s` frame leakage; `crab_pot` under-detects at `0.25`).
