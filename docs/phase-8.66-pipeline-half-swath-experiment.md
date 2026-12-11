# Phase 8.66 — Pipeline Half-Swath Nadir-Split Experiment (`EXP-SP-01`)

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Status:** **COMPLETED (Negative Generalization Result on `reserved_late` — Do NOT Promote)**  
**Outputs:** `runs/phase_8_66/pipeline_half_swath/`, `aiml/outputs/evaluation/phase_8_66/phase_8_66_results.json`

---

## 1. Objective

Test `EXP-SP-01` from Phase 8.65: whether splitting full-swath SubPipeMiniSSS images (`5000×500` HF, `2500×500` LF) at the nadir midpoint into port and starboard half-swaths (`2500×500` HF, `1250×500` LF) improves generalization on `reserved_late` (`50` images, `52m` gap) and reduces `HF` `10:1` aspect-ratio compression.

---

## 2. Baseline Checkpoint & Registry Protection (Verified Intact)

- `pipeline` baseline (`runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt`): `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` (**UNCHANGED**)
- `pipeline_v2` (`runs/phase_8_58/pipeline_v2_manifest/weights/best.pt`): `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71` (**UNCHANGED**)
- `crab_pot_v3` (`runs/phase_8_60/crab_pot_v3/weights/best.pt`): `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97` (**UNCHANGED**)
- `MODEL_REGISTRY` (`aiml/src/inference/registry.py`): **UNCHANGED**; `27/27` unit tests (`19/19` Python + `8/8` Node) verified PASS.

---

## 3. Dataset, Split & 4. Half-Swath Preprocessing Method

- **Source Manifest:** `dataset_manifests/phase_8_23/pipeline_manifest_v1.csv` (`train=1,351`, `validation=437`, `excluded_guard=120`, `reserved_late=50`). `reserved_late` was **never** used in training or checkpoint selection.
- **Geometric Check:** Across all `1,319` boxes in `train`/`val`/`reserved_late`, **`0` boxes crossed `x = 0.5`** (minimum normalized center distance to `0.5` was `0.2009`).
- **Crop Rule (`prepare_half_swath.py`):** Split each full swath at `mid = width // 2` into `_port` (`[0, mid)`) and `_stbd` (`[mid, width)`), transforming box `cx` to `cx*2` (port) or `(cx-0.5)*2` (starboard) and `bw` to `bw*2`.

---

## 5. Annotation Transformation Validation (`preprocessing_validation.json`)

- `orig_image_counts`: `train=1,351`, `val=437`, `reserved_late=50` → `half_swath_image_counts`: `train=2,702`, `val=874`, `reserved_late=100`.
- `orig_object_counts == half_swath_object_counts`: `train=1,025`, `val=266`, `reserved_late=28`.
- `conversion_errors`: **`0`**. Visual audit samples (`12` PNGs in `audit_visuals/`) confirmed exact alignment across Train/Val/Reserved-Late HF & LF.

---

## 6. Training Configuration & 7. Hardware / Runtime Details

- **Model:** `D:\SIH_26057_Backup\trained_models\yolov8n.pt`, `imgsz=640`, `batch=4`, `amp=True`, `epochs=35`, `patience=10`, `cos_lr=True`, `seed=0`, `deterministic=True`.
- **Hardware & Runtime:** `NVIDIA GeForce RTX 3050 Laptop GPU` (4,096 MiB VRAM), Python `3.11.4`, `2,594.27s` (~`43.2 min`).
- **13. Experimental Checkpoint SHA-256:** `runs/phase_8_66/pipeline_half_swath/weights/best.pt` → **`938b8a1d3c819288f7f3f8ec0046475b01e3cc879286d8ec77c5069d32919d66`**.

---

## 8–11. Evaluation Results & Comparison (`baseline` vs. `pipeline_v2` vs. `EXP-SP-01`)

### A. Half-Swath `Ultralytics val` (`mAP@0.50` / `mAP@0.50:0.95`)
- **`val_all` (`874` half-swaths):** `P=0.8714`, `R=0.7894`, **`mAP50=0.8933`**, **`mAP50-95=0.5474`** *(vs `pipeline_v2` full-swath `0.8401 / 0.4613`)*.
  - `val_HF` (`336` hs): `mAP50=0.8402`, `mAP50-95=0.3784` *(vs `v2` `0.7826 / 0.3218`)*.
  - `val_LF` (`538` hs): **`mAP50=0.9346`**, **`mAP50-95=0.6240`** *(vs `v2` `0.8616 / 0.5262`)*.
- **`reserved_late` (`100` half-swaths, `52m` gap):** `P=0.0175`, `R=0.0357`, **`mAP50=0.0007`**, **`mAP50-95=0.0001`** (`late_HF`: `0.0000`; `late_LF`: `0.0000`).

### B. Full-Swath Reconstructed Comparison at `conf=0.25, IoU=0.50` (Identical `437` Val & `50` Late Images)

| Model | `val_all` (`mAP50` / `F1@0.25` / Empty FP) | `val_HF` (`F1@0.25`) | `val_LF` (`F1@0.25`) | `reserved_late` (`mAP50` / `TP/FP/FN@0.25` / Empty FP) |
|---|---|---|---|---|
| **`pipeline` baseline (`410d3ab6...`)** *(LEAKED)* | `0.9933` / `0.9645` / `1.17%` | `0.9693` | `0.9624` | `0.9926` / `28 / 9 / 0` / `13.64%` *(44/50 in train)* |
| **`pipeline_v2` (`243e2ce9...`)** | `0.8401` / **`0.7184`** / **`8.19%`** | **`0.6982`** | **`0.7261`** | **`0.1697`** / **`3 / 40 / 25`** / `68.18%` |
| **`EXP-SP-01` (`938b8a1d...`)** | `0.8933` *(hs)* / `0.5561` (`0.6869` at `0.50`) / `28.07%` | `0.5714` (`0.7975` at `0.50`) | `0.5493` | **`0.0007`** *(hs)* / **`0 / 14 / 28`** / `59.09%` (`13/22`) |

*Full-swath `EXP-SP-01` `reserved_late` sweeps (`IoU=0.50`):* `conf=0.10` → `0/24/28` (`90.91%` empty FP); `conf=0.25` → `0/14/28` (`59.09%` empty FP); `conf=0.50` → `0/2/28` (`9.09%` empty FP). Average inference: `53.6 ms` (val pair) / `49.0 ms` (late pair).

---

## 12. False-Positive / False-Negative Analysis & 14. Limitations

- **Why Validation Improved (`0.8401 → 0.8933`) Yet `reserved_late` Collapsed (`0.1697 → 0.0007`):**
  1. Splitting at `width//2` halved horizontal compression on `val`, boosting `val_LF` `mAP50` to `0.9346` (`val_HF` `conf=0.50` `F1=0.7975`).
  2. **However, `width//2` splitting does NOT remove the dark nadir water column!** In `late_04_EMPTY_FP_LF_1693573348.86.png`, the expanded `48.11%` dark nadir zone still occupies the inner half of each port/starboard crop, and without opposite-swath symmetry context the model fired even stronger FPs (`0.56`) right on the nadir boundary while missing all `28` `reserved_late` targets (`0` TPs).
- **Limitations:** `reserved_late` is only `50` frames (`5` HF, `45` LF) from one late pass with severe altitude/nadir shift (`48.1%` dark pixels).

---

## 15. Recommendation & Next Phase

- **Recommendation:** **RETAIN `pipeline_v2` (`243e2ce9...`) as the clean experimental benchmark** (and `pipeline` baseline `410d3ab6...` in `MODEL_REGISTRY` for now). **Do NOT promote `EXP-SP-01` (`938b8a1d...`).**
- **Next Recommended Phase:** **Phase 8.67 — `EXP-GV-01` (Crab-Pot Clean-Augmentation / Deduplication Experiment, ~1.2 hr)** or **`EXP-SP-02` (Nadir-Masking / Contrast-Normalization on full-swath `pipeline_v2`)**. Recommend proceeding with **`EXP-GV-01`** next since GhostVision has `797` base scenes across `14` recordings and a much stronger `3,529`/`749`/`773` recording-disjoint split.
