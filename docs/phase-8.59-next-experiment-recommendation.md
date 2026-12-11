# Phase 8.59 — Best Existing Model Selection & Next Experiment Recommendation

**Workspace:** `D:\SIH_26057_Release_Candidate`

---

## 1. Best Existing Checkpoints (Current Prototype)

1. **Active Prototype Demo Models (Retain Unchanged in `MODEL_REGISTRY`):**
   - **Crab-Pot:** `crab_pot` baseline (`3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68`) remains the strongest existing checkpoint for local prototype demonstration (at `conf=0.10`, `F1=0.3957` on legacy test and `0.4333` on Phase 8.49 val), with explicit disclosure of `516/749` val overlap and `<0.25` confidence limitation.
   - **Pipeline:** `pipeline` baseline (`410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2`) remains active for verified demo fixtures, with explicit disclosure that its `99.5% mAP50` reflects `<= 2.0s` consecutive-frame leakage (`44/50` `reserved_late` frames were in legacy train).
2. **Honest Generalization Benchmarks (Keep in `runs/phase_8_58/`):**
   - `crab_pot_v2_640` (`d1f2992d...`) and `pipeline_v2_manifest` (`243e2ce9...`) serve as the uncontaminated recording-disjoint / temporally guarded benchmarks in the capstone report.

---

## 2. Single Recommended Final Targeted Experiment

**Recommendation:** Run **one targeted Crab-Pot capacity + calibration experiment (`crab_pot_v3_yolov8s_640`)** on `crab_pot_manifest_v1.csv` (`train=3,529`, `val=749`, `candidate_test=773`) using:
- **Base model:** `yolov8s.pt` (`~11.1M` params vs `3.01M` in `yolov8n.pt`, if `yolov8s.pt` is available locally offline; otherwise `yolov8n.pt` with `cls=1.0`, `box=7.5`, `epochs=60`, `patience=20`).
- **Settings:** `imgsz=640`, `batch=4`, `amp=True`, `cos_lr=True`, `cls=1.0` (2× default `0.5` classification loss weight to raise true-target confidence scores above `0.25`).
- **Estimated RTX 3050 Time:** ~`2.0–2.5` hours training + `15` min eval.

### Why Crab-Pot Instead of Pipeline?
- **Pipeline's generalization gap (`0.8401 -> 0.1697 mAP50` after 52 minutes)** is a **data-coverage limitation** (only one continuous survey + 50 late frames, 90% LF); changing YOLO hyperparameters cannot synthesize diverse unseen pipeline surveys.
- **Crab-Pot** has `3,529` clean, recording-disjoint training images (`4,864` objects) across 14 recordings where `yolov8n` (`batch=4`, `cls=0.5`) early-stopped at epoch 28 with zero predictions `>= 0.25`. Increasing backbone capacity (`yolov8s`) or classification loss weight (`cls=1.0`) directly targets small-object feature representation and confidence calibration.
