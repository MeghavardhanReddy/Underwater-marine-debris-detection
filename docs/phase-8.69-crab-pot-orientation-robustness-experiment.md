# Phase 8.69 — Crab-Pot Orientation & Background Robustness Experiment (`EXP-GV-02`)

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Experiment:** `EXP-GV-02` (`crab_pot_orientation_robustness`)  
**Status:** **Completed — Negative Result (Not Promoted)**

---

## 1. Objective

`EXP-GV-02` tested whether adding controlled online orientation augmentation (`degrees`, `flipud`, `fliplr`) on top of the full `3,529`-image GhostVision training set improves unseen-recording generalization, precision, and recall over `crab_pot_v3` (`da9f1bac...`).

**Outcome:** **Not promoted.** Online orientation augmentation degraded `candidate_test` performance (`mAP@0.50`: `0.3750 → 0.2242`; `mAP@0.50:0.95`: `0.1316 → 0.0719`; `F1@0.15`: `0.4229 → 0.0371`; peak `F1@0.05 = 0.3506`), and suppressed predicted confidence scores (`0` detections at `conf=0.25`). `crab_pot_v3` remains the active `MODEL_REGISTRY` checkpoint.

---

## 2. Baseline Checkpoint & Manifest Hashes

Verified unchanged before and after Phase 8.69:

| Artifact | Path | Verified SHA-256 |
|---|---|---|
| `crab_pot_v3` (Active Registry) | `runs/phase_8_60/crab_pot_v3/weights/best.pt` | `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97` |
| `pipeline` baseline | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |
| `pipeline_v2` | `runs/phase_8_58/pipeline_v2_manifest/weights/best.pt` | `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71` |
| Crab-Pot Manifest v1 | `dataset_manifests/phase_8_23/crab_pot_manifest_v1.csv` | `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc` |

---

## 3. Dataset & Split Details

Used `aiml/outputs/evaluation/phase_8_58/p2_data.yaml` (exact Phase 8.23 recording-disjoint split):
- **Train:** `3,529` images (`p2_train.txt`, `14` recordings, `0` corrupt, `788` background)
- **Validation:** `749` images, `955` objects, `148` empty (`p2_val.txt`, `3` recordings)
- **Official Candidate Test:** `773` images, `1,024` objects, `187` empty (`p2_test.txt`, `4` recordings)
- **Unique-Base Diagnostic Test:** `167` unique base frames, `229` objects, `39` empty (`datasets/experiments/crab_pot_unique_base_eval/data.yaml`)

---

## 4. Orientation Augmentation Configuration & 5. Visual Audit

Before training, `aiml/outputs/evaluation/phase_8_69/audit_augmentation.py` rendered actual Ultralytics `YOLODataset` samples (`mosaic=1.0`) for:
- `degrees=90.0, flipud=0.5, fliplr=0.5` (`visuals/aug_audit_deg90.jpg`)
- `degrees=15.0, flipud=0.5, fliplr=0.5` (`visuals/aug_audit_deg15.jpg`)

**Visual Audit Finding:** Ultralytics `degrees=90.0` samples a continuous angle in `[-90°, +90°]`, producing large gray `(114,114,114)` border wedges, edge-clipped target boxes, and bloated axis-aligned bounding boxes around elongated sonar returns+shadows. Per Phase 8.69 rules, rotation was reduced to **`degrees=15.0`** while retaining **`flipud=0.5, fliplr=0.5`** for training.

---

## 6. Annotation Validation & Quality Protection

- Ultralytics label scan verified `3,529` train images (`0` corrupt), `749` val images (`0` corrupt), `773` test images (`0` corrupt), and `167` unique-base images (`0` corrupt).
- The `7` unique Category B base frames identified in Phase 8.68 (`Rec11_00014`, `Rec11_00016`, `Rec11_00021` in `candidate_test`; `Rec7_00051` in `validation`; `Rec5_00005`, `Rec5_00013`, `Rec6_00096` in `train_clean`) were verified untouched. No labels were modified.

---

## 7. Training Configuration & 8. Hardware/Runtime Details

Executed via `aiml/outputs/evaluation/phase_8_69/train_and_eval_exp_gv_02.py`:
- **Hardware:** `NVIDIA GeForce RTX 3050 Laptop GPU` (4096 MiB VRAM, peak ~`0.684G`), 16 GB RAM, Python `3.11.4`, Torch `2.11.0+cu128`, Ultralytics `8.4.198` (`YOLO_OFFLINE=True`, `YOLO_AUTOINSTALL=false`, `WANDB_MODE=disabled`).
- **Config:** `yolov8n.pt`, `imgsz=640`, `batch=4`, `amp=True`, `epochs=50`, `patience=15`, `cos_lr=True`, `close_mosaic=10`, `cls=1.0`, `degrees=15.0`, `flipud=0.5`, `fliplr=0.5`, `seed=0`, `deterministic=True`.
- **Runtime:** Early stopping triggered at epoch **28** (best loop epoch **13**), elapsed `1646.93 s` (~27.4 min).

---

## 9. Validation, 10. Candidate-Test & 11. Unique-Base Evaluation Results

### 9.1 Overall mAP & Latency (`imgsz = 640`)

| Split | `crab_pot_v3` mAP@0.50 / 0.50:0.95 | `EXP-GV-02` mAP@0.50 / 0.50:0.95 | `EXP-GV-02` Avg Predict ms |
|---|---:|---:|---:|
| `validation` (`749` imgs) | — | `0.3019` / `0.1029` | 12.88 ms |
| `candidate_test` (`773` imgs) | **`0.3750` / `0.1316`** | `0.2242` / `0.0719` | 12.21 ms |
| `unique_base_eval` (`167` imgs) | — | `0.2362` / `0.0710` | — |

### 9.2 Threshold Sweep (`IoU = 0.50`): `EXP-GV-02` vs `crab_pot_v3` on `candidate_test` (`773` imgs)

| Conf | `crab_pot_v3` P / R / F1 (Empty FP) | `EXP-GV-02` TP / FP / FN | `EXP-GV-02` P / R / F1 | `EXP-GV-02` Empty FP | `EXP-GV-02` Small R |
|---:|---|---:|---:|---:|---:|
| 0.05 | `0.2321 / 0.7617 / 0.3558` (`80.75%`) | 695 / 2246 / 329 | `0.2363 / 0.6787 / 0.3506` | 56.15% | 0.5478 |
| 0.10 | `0.3104 / 0.6533 / 0.4209` (`63.10%`) | 175 / 477 / 849 | `0.2684 / 0.1709 / 0.2088` | 22.46% | 0.2739 |
| 0.15 | **`0.3735 / 0.4873 / 0.4229`** (`44.92%`) | 20 / 34 / 1004 | `0.3704 / 0.0195 / 0.0371` | 2.14% | 0.0217 |
| 0.20 | `0.4345 / 0.3271 / 0.3733` (`21.39%`) | 2 / 0 / 1022 | `1.0000 / 0.0020 / 0.0039` | 0.00% | 0.0000 |
| 0.25 | `0.5105 / 0.1895 / 0.2764` (`10.70%`) | 0 / 0 / 1024 | `0.0000 / 0.0000 / 0.0000` | 0.00% | 0.0000 |

### 9.3 Unique-Base Diagnostic (`167` imgs, `229` objects, `39` empty)

- `conf=0.05`: `TP=174, FP=586, FN=55` (`P=0.2289, R=0.7598, F1=0.3519`, Empty FP `64.10%`, Small R `0.7231`)
- `conf=0.10`: `TP=42, FP=123, FN=187` (`P=0.2545, R=0.1834, F1=0.2132`, Empty FP `23.08%`, Small R `0.4308`)
- `conf=0.15`: `TP=4, FP=9, FN=225` (`P=0.3077, R=0.0175, F1=0.0331`, Empty FP `0.00%`, Small R `0.0462`) — consistent with `773`-image `candidate_test` (`F1=0.0371`).

---

## 12. Comparison & 13. False-Positive / False-Negative & 14. Small-Object Analysis

- **Why `EXP-GV-02` underperformed `crab_pot_v3`:**
  1. `GhostVision` `train` (`3,529` images) already contains offline Roboflow rotations/flips/crops (`4.43×` multiplicity). Adding `degrees=15.0` and `flipud=0.5` on top caused **double-rotation interpolation blur**, slightly looser rotated bounding boxes, and **vertical acoustic-shadow inversion**, reducing model confidence calibration so severely that recall collapsed above `conf=0.10` (`R=0.0195` at `0.15`, `0` detections at `0.25`).
  2. At `conf=0.15` (`visuals/test_fp_conf015.jpg`), several predicted boxes hit only the bright target core inside a larger target+shadow GT box (`IoU < 0.50`), creating simultaneous FP+FN pairs, while tiny targets (`< 1024 px²`) in `Rec14`, `Rec3`, `Rec11` (`visuals/test_small_fn_conf015.jpg`) were missed (`Small R = 0.0217` at `0.15`).
  3. Per-recording `candidate_test` at `conf=0.10`: `Rec3` (`F1=0.3469`), `Rec11` (`F1=0.2446`), `Rec20` (`F1=0.1984`), `Rec14` (`F1=0.1292`).

---

## 15. Checkpoint Path & SHA-256

- **Experimental `best.pt`:** `runs/phase_8_69/crab_pot_orientation_robustness/weights/best.pt`
- **SHA-256:** `83949aface714c271235b2734076964c91827e808f1bf5de2e7e5aa09665f81c`
- **Registry Status:** **NOT promoted**; `crab_pot_v3` (`da9f1bac...`) remains active.

---

## 16. Limitations & 17. Recommendation

- **Limitations:** Only `14` train / `3` val / `4` test recordings exist in GhostVision; `7` unique Category B base frames remain unverified/unrelabelled; all **33/33** unit tests (`19/19` Python + `14/14` Node) pass.
- **Recommendation:** Do not stack extra online geometric rotations/`flipud` onto pre-augmented GhostVision `.rf.` tiles. Next Crab-Pot improvement (`EXP-GV-03` if pursued) should test **YOLOv8s** (higher capacity, `batch=2`, `imgsz=640`, default `degrees=0.0, flipud=0.0`) or **image-level contrast/speckle normalization** + `train`-split hard-negative weighting, rather than geometric distortion.
