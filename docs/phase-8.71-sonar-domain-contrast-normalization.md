# Phase 8.71 — `EXP-SP-02`: Sonar-Domain Contrast Normalization Experiment

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Experiment:** `EXP-SP-02` (Inference-Only Preprocessing Evaluation under `runs/phase_8_71/exp_sp_02_sonar_contrast_normalization/` & `aiml/outputs/evaluation/phase_8_71/`)  
**Status:** **Completed — Rejected (Negative / Neutral Inference-Only Result; No Retraining Launched)**

---

## 1. Objective

`EXP-SP-02` evaluated whether sonar-domain contrast normalization (`CLAHE`, `Gamma 0.8 / 1.2`, `Percentile 1–99%`, `CLAHE + Percentile`) improves low-contrast Crab-Pot detection and reduces clutter false positives on the existing protected `crab_pot_v3` checkpoint (`da9f1bac...`) without modifying source images or architecture.

---

## 2. Dataset & Manifest Details

- **Official Manifest:** `dataset_manifests/phase_8_23/crab_pot_manifest_v1.csv` (SHA-256: `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc`, unchanged).
- **Evaluated Splits (in-memory preprocessing only, zero source edits):**
  - `validation`: `749` images, `955` objects, `148` empty (`3` recordings)
  - `candidate_test`: `773` images, `1,024` objects, `187` empty (`4` recordings)
  - `unique_base_eval`: `167` unique base frames, `229` objects, `39` empty (`datasets/experiments/crab_pot_unique_base_eval/unique_base_manifest.csv`)

---

## 3. Preprocessing Methods & Parameter Configurations

Evaluated via `aiml/outputs/evaluation/phase_8_71/visual_quality_audit.py` and `run_exp_sp_02_eval.py`:
- **A (`A_orig`):** Original image unchanged.
- **B (`B_clahe_2.0`):** CLAHE on LAB L-channel (`clipLimit=2.0`, `tileGridSize=(8, 8)`).
- **C1 (`C1_gamma_0.8`):** Gamma LUT (`gamma=0.8`).
- **C2 (`C2_gamma_1.2`):** Gamma LUT (`gamma=1.2`).
- **D (`D_pct_1_99`):** Percentile contrast stretch (`p_low=1.0`, `p_high=99.0` on grayscale intensity).
- **E (`E_clahe_pct`):** CLAHE (`clipLimit=2.0, 8x8`) followed by Percentile (`1.0–99.0`).

---

## 4. Visual Quality Analysis

Visual inspection of `aiml/outputs/evaluation/phase_8_71/visuals/0_visual_quality_audit_A_to_E.jpg` (5 representative positive and empty validation frames across `A`–`E`):
- **B (`CLAHE`) & E (`CLAHE + Percentile`):** Preserved acoustic shadows and image geometry, but noticeably amplified seabed micro-texture and bright background speckles on textured/empty frames.
- **C1 (`Gamma 0.8`):** Lifted dark midtones, softening subtle acoustic shadow contrast.
- **C2 (`Gamma 1.2`):** Darkened midtones slightly while preserving acoustic shadows cleanly.
- **D (`Percentile 1–99%`):** Brightened rotated `.rf.` tiles that contain `(0,0,0)` border padding (`p1=0`), shifting overall seabed brightness.

All 5 methods preserved geometry and acoustic shadows well enough for controlled inference-only evaluation.

---

## 5–8. Quantitative Results (`crab_pot_v3`, `imgsz = 640`, `IoU = 0.50`)

Official Ultralytics verification on `A_orig` `candidate_test`: `mAP@0.50 = 0.3740`, `mAP@0.50:0.95 = 0.1330` (stored `phase_8_64` protocol: `0.3750` / `0.1316`). Below uses identical `predict(conf=0.001, iou=0.45)` + 101-point AP integration across all 6 variants (`total_eval_sec = 206.04 s` on `NVIDIA GeForce RTX 3050 Laptop GPU`).

### 5.1 Validation Split (`749` imgs) — Selection Split

| Method | Val mAP@0.50 | Val mAP@0.50:0.95 | Val F1@0.15 | Val Empty FP@0.15 |
|---|---:|---:|---:|---:|
| **`A_orig`** | **0.3280** | **0.1243** | **0.4043** | 26.35% |
| `C2_gamma_1.2` | 0.3257 | 0.1218 | 0.3941 | **25.68%** |
| `C1_gamma_0.8` | 0.3256 | 0.1214 | 0.3912 | 27.03% |
| `D_pct_1_99` | 0.3048 | 0.1123 | 0.3873 | 29.05% |
| `B_clahe_2.0` | 0.2692 | 0.0957 | 0.3518 | 28.38% |
| `E_clahe_pct` | 0.2593 | 0.0914 | 0.3404 | 31.08% |

**Validation Finding:** Every preprocessing method **degraded** validation `mAP@0.50`, `mAP@0.50:0.95`, and `F1@0.15` relative to `A_orig`.

### 5.2 Candidate-Test (`773` imgs) & Unique-Base (`167` imgs) at `conf = 0.15`

Full `0.05`–`0.30` sweep saved in `aiml/outputs/evaluation/phase_8_71/metrics_comparison.csv` and `eval_results.json`:

| Method | Test mAP@0.50 | Test mAP@0.50:0.95 | Test P / R / F1 (`0.15`) | Test Empty FP | Test Small R | UB mAP@0.50 | UB F1 (`0.15`) | UB Empty FP |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| **`A_orig`** | 0.3719 | 0.1338 | `0.3735 / 0.4873 / 0.4229` | 44.92% | 0.5348 | **0.3474** | 0.4218 | **41.03%** |
| `B_clahe_2.0` | **0.3785** | **0.1374** | `0.4180 / 0.4678 / 0.4415` | 50.27% | **0.2739** | 0.3203 | **0.4255** | 53.85% |
| `C1_gamma_0.8` | 0.3634 | 0.1294 | `0.3649 / 0.4668 / 0.4096` | **44.39%** | **0.5565** | 0.3455 | 0.4073 | 41.03% |
| `C2_gamma_1.2` | 0.3695 | 0.1337 | `0.3758 / 0.4844 / 0.4232` | **44.39%** | 0.5174 | 0.3410 | 0.4212 | 41.03% |
| `D_pct_1_99` | 0.3660 | 0.1366 | `0.3767 / 0.5010 / 0.4300` | 51.87% | 0.4826 | 0.3056 | 0.3949 | 46.15% |
| `E_clahe_pct` | 0.3710 | 0.1321 | `0.4007 / 0.4590 / 0.4279` | 50.27% | 0.2522 | 0.3160 | 0.4055 | 51.28% |

---

## 9. Error Analysis & Training Decision

- **Error Breakdown (`conf = 0.15`, `candidate_test`):**
  - `A_orig`: `clutter_fp_on_pos=632`, `empty_bg_fp=90`, `nadir_edge_fp=115`, `small_object_misses=107`, `med_large_misses=418`.
  - `B_clahe_2.0`: reduced `clutter_fp_on_pos` (`474`) and `med_large_misses` (`378`), **but** surged `small_object_misses` (`107 → 167`, cutting small-object recall from `0.5348` to `0.2739`) and **worsened empty-image FP rate** (`44.92% → 50.27%` on `candidate_test`, `41.03% → 53.85%` on `unique_base`).
  - `C2_gamma_1.2` (best non-original validation method by F1): virtually neutral (`0.4232` vs `0.4229` F1 on `candidate_test`, `0.4212` vs `0.4218` on `unique_base`, `0.3257` vs `0.3280` validation `mAP50`), adding one extra edge FP in `1_2_orig_vs_best_predictions.jpg`.
- **Visual Grids Saved (`aiml/outputs/evaluation/phase_8_71/visuals/`):** `0_visual_quality_audit_A_to_E.jpg`, `1_2_orig_vs_best_predictions.jpg`, `3_clutter_false_positives.jpg`, `4_empty_image_false_positives.jpg`, `5_low_contrast_misses.jpg`, `6_small_object_misses.jpg`, `7_nadir_edge_artifacts.jpg`, `8_high_conf_incorrect.jpg`.
- **Retraining Decision (Section 7):** **No retraining performed.** Because every preprocessing variant degraded validation `mAP@0.50` and `F1@0.15` (and CLAHE severely harmed small-object recall and empty-image FP rates), inference-only preprocessing did not justify launching a training run.

---

## 10–12. Integrity, Promotion Decision & Next Recommendation

- **Promotion Decision:** **REJECTED.** `crab_pot_v3` (`da9f1bac...`) remains the active `MODEL_REGISTRY` checkpoint with original preprocessing.
- **Protected Hashes Verified Unchanged:** `crab_pot_v3` (`da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97`), `pipeline` baseline (`410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2`), `pipeline_v2` (`243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71`), `crab_pot_manifest_v1.csv` (`e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc`).
- **Unit Tests:** **33/33 PASS** (`19/19` Python `unittest` + `14/14` frontend `node --test`).
- **Recommended Next Phase:** Stage 1 GhostVision experiments (`EXP-GV-01/02/03` and `EXP-SP-02`) are now exhaustively documented; proceed to **Stage 2 (`AI4Shipwrecks` multi-class SSS expansion)** once the DeepBlue Data archive is downloaded locally, or finalize the **Stage 1 Capstone Technical Report** with the verified `crab_pot_v3` and `pipeline` benchmarks.
