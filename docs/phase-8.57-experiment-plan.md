# Phase 8.57 — Prioritized Experiment & Verification Plan (7–10 Hour Budget)

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Target GPU:** NVIDIA GeForce RTX 3050 Laptop GPU (4,096 MiB VRAM)  
**Preservation Rule:** All experiments MUST run into new `runs/phase_8_58_*` / `experiments/phase_8_58_*` directories. Existing checkpoints (`3af90d00...`, `410d3ab6...`), datasets, manifests, and Phase 8.49–8.57 reports remain untouched.

---

## 1. Timing Baseline (Measured from `results.csv`)
- **GhostVision baseline:** `33` epochs = `6,038.99s` (`1.68 hr`, `183.0 s/epoch` on `5,721` train images at `batch=2, imgsz=512`).
- **SubPipeMiniSSS baseline:** `30` epochs = `2,791.70s` (`0.78 hr`, `93.06 s/epoch` on `1,594` train images at `batch=1, imgsz=640`).

---

## 2. Prioritized Experiment Plan (~6.5–8.5 Hours Total)

| Priority | Experiment / Task | Dataset & Split | Key Config Changes | Est. Time | Success Criterion |
|---:|---|---|---|---|---|
| **P1 (Critical)** | **`pipeline_v2_manifest` (Eliminate `<=2s` leakage & establish true temporal holdout)** | `pipeline_manifest_v1.csv` (`train=1,351`, `val=437`, `reserved_late=50` after `52m` gap) | `yolov8n.pt`, `imgsz=640`, `batch=4`, `epochs=35`, `patience=10`, `cos_lr=True` | **~0.8–1.0 hr** train + **10 min** eval | Measure true non-leaked `mAP50`, `P/R/F1` on `val (437)` and `reserved_late (50)` |
| **P2 (Critical)** | **`crab_pot_v2_640` (Fix `512` downsampling & recording leakage)** | `crab_pot_manifest_v1.csv` (`train=3,529`, `val=749`, `candidate_test=773` — zero recording overlap!) | `yolov8n.pt`, **`imgsz=640`**, `batch=4` (AMP), `epochs=50`, `patience=15`, `cos_lr=True`, `close_mosaic=10` | **~2.5–3.2 hr** train + **15 min** eval | Beat baseline `crab_pot` on **recording-disjoint** `val` (`F1 > 0.4333` at `0.10`, raise recall at `0.25` above `0.0052`) |
| **P3 (Optional if P2 < 4h)** | **`crab_pot_v3_640_s` (`yolov8s` or `copy_paste`/mosaic tuning)** | Same `crab_pot_manifest_v1.csv` split | Only if `yolov8n` at `640` still under-calibrates `<0.25`; test `yolov8s` or `box=7.5, cls=1.0` for `35` epochs | **~2.0–2.5 hr** | Further improve `conf=0.25` recall & `IoU=0.75` localization |
| **P4 (Required)** | **Post-Experiment Verification & Comparison** | Phase 8.49 scorer + `candidate_test (773)` + `reserved_late (50)` | Run deterministic `conf` sweep (`0.10, 0.25, 0.50`), record new SHA-256s, update comparison report | **~0.5 hr** | Decide whether to promote `v2` checkpoints or retain `v1` baselines |

**Total Estimated Time:** **~4.0 hours** (P1 + P2 + P4) to **~6.5 hours** (including P3), comfortably within the **7–10 hour** budget with margin for final UI/API verification.

---

## 3. Risks & Mitigations

1. **4 GiB VRAM OOM at `imgsz=640`:** Mitigate by using `batch=4` (instead of `8` or `16`), `amp=True`, `workers=2`, and closing GPU-heavy background apps.
2. **Smaller clean training split (`3,529` vs `5,721` for Crab-Pot):** Recording-disjoint training uses `38%` fewer images and excludes `Rec7/9/21/3/11/14/20` from training; raw `mAP` on `val/candidate_test` may initially look lower than leaked splits, so compare **only on the exact same recording-disjoint manifest splits** (`val=749`, `candidate_test=773`).
3. **`reserved_late` small sample size (`50` images, `28` objects):** Report both `validation (437)` and `reserved_late (50)` separately and explicitly note that `reserved_late` is a `50`-frame within-survey temporal holdout, not a multi-survey acceptance set.
4. **No premature deployment overwrite:** Keep `MODEL_REGISTRY` pointing to `3af90d00...` and `410d3ab6...` until new candidates are hash-verified and approved.
