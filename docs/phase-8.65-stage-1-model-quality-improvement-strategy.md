# Phase 8.65 — Stage 1 Model Quality Improvement Strategy

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Mode:** Investigation & controlled experiment planning only (no training, no dataset/checkpoint/registry modifications).  
**Diagnostic Artifact:** `aiml/outputs/evaluation/phase_8_65/stage1_quality_diagnosis.json`

---

## 1. Executive Summary

Stage 1 models currently fall short of the practical **75–80%** quality goal on independent, recording-disjoint / temporally separated evaluations:
- **GhostVision (`crab_pot_v3`, `da9f1bac...`):** `mAP@0.50 = 0.3750`, `F1@0.15 = 0.4229` (`P=0.3735, R=0.4873`), `10.70%` empty-image FP rate at `conf=0.25`. Phase 8.65 dataset forensics revealed that `3,529` training images originate from only **`797` unique base frames** (`4.43×` Roboflow offline augmentations), and `773` test images from **`167` base frames** (`4.63×`).
- **SubPipe (`pipeline_v2`, `243e2ce9...`):** `val_all` (`60s` guard) reaches `mAP@0.50 = 0.8401` (`LF` `0.8616`, `HF` `0.7826`), but `reserved_late` (`50` imgs, `52m` gap) collapses to `mAP@0.50 = 0.1697` with `71.43%` empty-image FPs in `LF`. Phase 8.65 pixel forensics proved **`reserved_late` has `48.11%` dark nadir water-column pixels (`<15` intensity) and `std=63.29`**, compared to `9.56%–20.25%` (`std=35.85–45.45`) in `validation`/`train` — directly causing false detections on the nadir boundary.

---

## 2. Current Model Quality & Proposed Acceptance Criteria

| Metric | Target (Proposed Engineering Goal) | `crab_pot_v3` (`candidate_test`, `conf=0.15`) | `pipeline_v2` (`val_all` / `reserved_late`, `conf=0.25`) |
|---|---|---|---|
| **Precision** | **75–80% or higher** | `37.35%` | `63.07%` / `6.98%` |
| **Recall** | **Ideally 70% or higher** | `48.73%` (`65.33%` at `0.10`) | `83.46%` / `10.71%` |
| **F1-Score** | **Ideally 70–75% or higher** | `42.29%` | `71.84%` / `8.45%` |
| **Empty-Image FP Rate** | **Below 5–10%** | `44.92%` (`10.70%` at `0.25`) | `8.19%` / `68.18%` |
| **Independent Evaluation** | **Verified recording/session-disjoint** | Verified (`0/773` overlap) | `val` (`60s` guard); `late` (`50` imgs, `52m` gap) |
| **Inference Stability** | **No crashes / valid JSON** | **PASS** (`21.95 ms` CUDA) | **PASS** (`30.89–40.73 ms` CUDA) |

*Note:* Higher confidence thresholds improve precision and cut empty-image FPs, but drop recall sharply (`crab_pot_v3` misses `53.6%` of positive images at `0.25`). No system guarantees zero false positives on arbitrary unseen sonar.

---

## 3. Crab-Pot Diagnosis (`runs/phase_8_60/crab_pot_v3/weights/best.pt`)

- **Main Causes of False Positives (`837` at `0.15`, `84/187` empty images):** Unannotated dark contacts/shadows in empty-labeled frames (`09_FP_EMPTY...png` at `0.21`), bright seabed-ridge speckle, and overlapping `TP`/`FP` score distributions (`0.2001` vs `0.1607` median at `0.10`).
- **Main Causes of False Negatives (`525` at `0.15`, `830` at `0.25`):** Small low-contrast targets (`230/1,024` `<1024 px²`), weak confidence calibration (`cls=1.0` helped vs `v2`, but `yolov8n` `3.01M` params still saturates), and **`4.43×` Roboflow duplicate base-frame overfitting** (`3,529` imgs = only `797` unique scenes) compounded by Ultralytics online mosaic/HSV/scale augmentations.

---

## 4. Pipeline Diagnosis (`410d3ab6...` & `243e2ce9...`)

- **Validation vs. Reserved-Late:** Legacy baseline `99.3%–99.5% mAP@0.50` is **not independent** (`44/50` `reserved_late` frames were in legacy training). `pipeline_v2` drops from `0.8401` (`val`) to `0.1697` (`reserved_late`, `50` imgs preliminary evidence).
- **HF vs. LF & Aspect Compression:** On `val`, `LF` (`2500×500`, `mAP50-95=0.5262`) beats `HF` (`5000×500`, `mAP50-95=0.3218`) because `imgsz=640` squashes `10:1` HF strips to `640×64`.
- **Nadir-Edge Contrast Shift:** `reserved_late` contains **`42.67%` (`HF`) / `48.11%` (`LF`)** pixels `<15` intensity (vs `9.56%–20.25%` in `val`/`train`), causing `pipeline_v2` to mistake the dark water-column boundary for a vertical pipeline shadow (`71.43%` `LF` empty-image FP rate).

---

## 5. Dataset Quality Findings

- **GhostVision:** `0` malformed labels, only `5`/`2`/`1` tiny boxes `<100 px²`, `0` exact SHA-256 overlap across splits — **primary issue is `~4.4×` Roboflow pre-augmented frame multiplicity** (`797` base train frames, `167` base test frames) + unannotated contacts in empty frames.
- **SubPipeMiniSSS:** `0` malformed labels, full-height boxes (`bh_norm = 0.73–0.98`), severe nadir-width & contrast mismatch between `train`/`val` and `reserved_late`.

---

## 6. Prioritized Improvement Strategy & Controlled Experiment Plan

*(Keep `candidate_test` (773) and `reserved_late` (50) untouched during training & hyperparameter selection!)*

| Exp ID | Target | Hypothesis & Proposed Change | Split & Config (RTX 3050 4GB) | Est. VRAM / Time | Acceptance Metric |
|---|---|---|---|---|---|
| **EXP-GV-01** | **Crab-Pot** | Deduplicating Roboflow `.rf.` variants to `1` per base frame (or disabling heavy double augmentation: `hsv_h=0, hsv_s=0, mosaic=0.5, mixup=0.0`) + `yolov8n`/`yolov8s` (`cls=1.0, imgsz=640, batch=4, AMP, epochs=50, patience=15`) reduces overfitting on `797` base scenes | `crab_pot_manifest_v1.csv` (`train=3,529` or `797` deduped, `val=749`, `test=773` held out) | `<3.2 GB` / `~1.0–1.5 hr` | `val` (`749`) `mAP50 > 0.40`, `F1@0.20 > 0.35`, empty FP `< 20%` |
| **EXP-GV-02** | **Crab-Pot** | Adding **SAHI / 2×2 overlapping 320→640 tiling** or higher-res `imgsz=800` (`batch=2, AMP`) improves small-target (`<1024 px²`) confidence calibration above `0.25` | Same recording-disjoint split | `<3.6 GB` / `~1.8 hr` | `val` small recall at `0.25` `> 0.30` (vs `0.1043` current) |
| **EXP-SP-01** | **Pipeline** | **Port/Starboard half-swath tiling** (splitting each `5000×500` / `2500×500` strip at nadir center into left/right halves) removes the central black nadir gap & doubles effective horizontal resolution (`2500×500`→`640×128` vs `640×64`), eliminating nadir-edge FPs! | `pipeline_manifest_v1.csv` (`train=1,351`, `val=437`, `reserved_late=50` held out); `yolov8n`, `imgsz=640`, `batch=4`, `epochs=35`, `AMP` | `<2.8 GB` / `~40 min` | `val_HF` `mAP50-95 > 0.45`; `reserved_late` empty FP `< 25%` |
| **EXP-SP-02** | **Pipeline** | **Nadir-contrast & histogram normalization / brightness-gain augmentation** (`hsv_v=0.6`, random dark-column masking) prevents overfitting to `val`/`train` water-column width | Same `pipeline_manifest_v1.csv` | `<2.8 GB` / `~40 min` | Improve `reserved_late` `mAP50` from `0.1697` toward `> 0.45` |

---

## 7. Hardware Feasibility, Checkpoint Preservation & Next Phase

- **Hardware (`RTX 3050 4GB`, `16GB RAM`):** Sequential execution only; `batch=4` at `imgsz=640` (`batch=2` at `800`) with `amp=True` fits comfortably within 4 GiB VRAM.
- **Checkpoint Preservation:** Existing baselines (`3af90d00...`, `410d3ab6...`), `v2` (`d1f2992d...`, `243e2ce9...`), and `v3` (`da9f1bac...`) remain untouched; new runs save to `runs/phase_8_66_*`.
- **Recommended Next Phase:** **Phase 8.66 — Execute `EXP-SP-01` (Pipeline Half-Swath Nadir-Split Experiment, ~40 min) and `EXP-GV-01` (Crab-Pot Clean-Augmentation Experiment, ~1.2 hr)** sequentially, starting with `EXP-SP-01` because it directly addresses the `48.1%` dark-nadir physical artifact in under an hour.
