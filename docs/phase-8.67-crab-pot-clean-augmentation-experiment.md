# Phase 8.67 — Crab-Pot Clean-Augmentation / Deduplication Experiment (`EXP-GV-01`)

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Experiment:** `EXP-GV-01` (`crab_pot_clean_aug`)  
**Status:** **Completed — Negative Result (Not Promoted)**

---

## 1. Objective & Hypothesis

Phase 8.64 and Phase 8.65 identified that the GhostVision Crab-Pot dataset (`crab_pot_manifest_v1.csv`) contains heavy offline Roboflow augmentation multiplicity (`4.43×` in `train`, `2.95×` in `validation`, `4.63×` in `candidate_test`) across a relatively small set of unique sonar base frames (`797` in `train`).

**Hypothesis (`EXP-GV-01`):** Reducing repeated Roboflow `.rf.<hash>` variants to 1 clean representative frame per unique base frame in `train` (`3,529 → 797` images) while keeping `validation` (`749`) and `candidate_test` (`773`) unchanged might reduce overfitting to duplicated scenes and improve unseen-recording generalization.

**Outcome:** **Hypothesis falsified.** Training on the deduplicated `797`-image set **degraded** `candidate_test` performance across every metric (`mAP@0.50`: `0.3750 → 0.1444`; `conf=0.15` F1: `0.4229 → 0.1180`). `crab_pot_v3` remains the active `MODEL_REGISTRY` checkpoint.

---

## 2. Baseline Checkpoint & Manifest Integrity

All protected checkpoints and the Phase 8.23 manifest were verified before and after Phase 8.67 (unchanged):

| Artifact | Path | Verified SHA-256 |
|---|---|---|
| `crab_pot_v3` (Active Registry) | `runs/phase_8_60/crab_pot_v3/weights/best.pt` | `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97` |
| `pipeline` baseline | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |
| `pipeline_v2` | `runs/phase_8_58/pipeline_v2_manifest/weights/best.pt` | `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71` |
| Crab-Pot Manifest v1 | `dataset_manifests/phase_8_23/crab_pot_manifest_v1.csv` | `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc` |

---

## 3. Roboflow Multiplicity & Deduplication Audit

Audited via `aiml/outputs/evaluation/phase_8_67/audit_and_build_clean_aug.py` (`audit_summary.json`):

| Split | Raw Images | Unique Base Frames | Multiplicity | Recordings | Empty Images | Total Objects |
|---|---:|---:|---:|---:|---:|---:|
| `train` (original) | 3,529 | 797 | 4.4279× | 14 | 788 | 4,864 |
| `train_clean` (EXP-GV-01) | 797 | 797 | 1.0000× | 14 | 208 | 971 |
| `validation` (unchanged) | 749 | 254 | 2.9488× | 3 (`Rec7`, `Rec9`, `Rec21`) | 148 | 955 |
| `candidate_test` (unchanged) | 773 | 167 | 4.6287× | 4 (`Rec3`, `Rec11`, `Rec14`, `Rec20`) | 187 | 1,024 |

- **Split Isolation:** `0` recording overlaps, `0` SHA-256 overlaps across `train`/`validation`/`candidate_test`.
- **Perceptual Near-Duplicates in `train_clean`:** `0` pairs with 64-bit dHash Hamming distance `≤ 3`.
- **Annotation Validation:** `0` malformed, out-of-bounds, or invalid YOLO boxes in `train_clean`, `validation`, or `candidate_test`.
- **Variant Annotation Divergence:** `85` base frames in `train` (and `12` in `candidate_test`) had differing `object_count` across `.rf.` variants (e.g., `[0, 1]` or `[1, 2]`), caused by Roboflow crop/cutout augmentations removing edge targets. For `train_clean`, 1 representative per base frame was deterministically selected by preferring max `object_count` and mid-range luma (`|mean_luma - 128|`).
- **Isolated Dataset Location:** `datasets/experiments/crab_pot_clean_augmentation/` (`data.yaml`, `train_clean.txt`, `val.txt`, `test.txt`, `clean_train_manifest.csv`).

---

## 4. Empty-Frame Label Audit (Visual Inspection)

24 empty-label frames per split (`72` total) were rendered into contact sheets (`aiml/outputs/evaluation/phase_8_67/visuals/empty_audit_*.jpg`) and visually inspected without relabeling:

- **`train_clean` (24 sampled):** ~19 confirmed empty seabed/nadir/speckle; 3 suspected missed small bright seabed targets (`[12] Rec16_00013`, `[20] Rec5_00049`, `[22] Rec6_00115`); 2 ambiguous bright speckles (`[6]`, `[16]`).
- **`validation` (24 sampled):** ~18 confirmed empty; 3 isolated bright target-like returns (`[6] Rec9_00037`, `[18] Rec7_00080`, `[23] Rec7_00051`); 3 ambiguous nadir/ridge speckles.
- **`candidate_test` (24 sampled):** ~20 confirmed empty; 4 suspected/ambiguous bright returns (`[1] Rec3_00006`, `[18] Rec11_00016`, and duplicated `.rf.` variants `[19]`/`[20] Rec11_00021`). Also confirmed visually that `candidate_test` itself contains rotated/flipped Roboflow variants of the same base frame (`Rec11_00007`, `Rec11_00010`, `Rec11_00001`, `Rec11_00021`).

No labels were modified in `validation` or `candidate_test`.

---

## 5. Training Configuration (`crab_pot_clean_aug`)

Executed via `aiml/outputs/evaluation/phase_8_67/train_and_eval_clean_aug.py` on local **NVIDIA GeForce RTX 3050 Laptop GPU (4096 MiB)** with `YOLO_OFFLINE=True`, `YOLO_AUTOINSTALL=false`, `WANDB_MODE=disabled`:

- **Base Weights:** `D:\SIH_26057_Backup\trained_models\yolov8n.pt`
- **Settings:** `imgsz=640`, `batch=4`, `amp=True`, `epochs=50`, `patience=15`, `cos_lr=True`, `close_mosaic=10`, `cls=1.0`, `seed=0`, `deterministic=True`
- **Training Outcome:** Early stopping at epoch **48** (best loop validation epoch **34**); elapsed `1329.23 s` (~22.2 min).
- **Saved Run:** `runs/phase_8_67/crab_pot_clean_aug/`
- **Checkpoint SHA-256 (`best.pt`):** `e97aac7505138553825f181f406a93d1dfe847f93cddca89b4992ac9af086f1c`

---

## 6. Evaluation Results: `crab_pot_clean_aug` vs `crab_pot_v3`

### 6.1 Summary Metrics (`IoU = 0.50`, `imgsz = 640`)

| Model | Split | mAP@0.50 | mAP@0.50:0.95 | Avg Predict Latency |
|---|---|---:|---:|---:|
| `crab_pot_clean_aug` | `validation` (749 imgs) | 0.2749 | 0.1000 | 12.70 ms |
| **`crab_pot_v3` (Baseline)** | `candidate_test` (773 imgs) | **0.3750** | **0.1316** | 21.95 ms |
| **`crab_pot_clean_aug`** | `candidate_test` (773 imgs) | **0.1444** | **0.0456** | 12.43 ms |

### 6.2 `candidate_test` (`773` images, `1,024` objects, `187` empty) Confidence Sweep

| Conf | `crab_pot_v3` TP/FP/FN | `crab_pot_v3` P / R / F1 | `clean_aug` TP/FP/FN | `clean_aug` P / R / F1 | `clean_aug` Empty FP Rate | `clean_aug` Small R |
|---:|---:|---:|---:|---:|---:|---:|
| 0.05 | 780 / 2580 / 244 | 0.2321 / 0.7617 / 0.3558 | 463 / 1755 / 561 | 0.2087 / 0.4521 / 0.2856 | 62.03% | 0.5348 |
| 0.10 | 669 / 1486 / 355 | 0.3104 / 0.6533 / 0.4209 | 224 / 741 / 800 | 0.2321 / 0.2188 / 0.2252 | 35.83% | 0.4217 |
| 0.15 | 499 / 837 / 525 | 0.3735 / 0.4873 / 0.4229 | 86 / 348 / 938 | 0.1982 / 0.0840 / 0.1180 | 21.39% | 0.3217 |
| 0.20 | 335 / 436 / 689 | 0.4345 / 0.3271 / 0.3733 | 31 / 136 / 993 | 0.1856 / 0.0303 / 0.0521 | 6.95% | 0.1217 |
| 0.25 | 194 / 186 / 830 | 0.5105 / 0.1895 / 0.2764 | 6 / 22 / 1018 | 0.2143 / 0.0059 / 0.0114 | 0.53% | 0.0217 |

### 6.3 Per-Recording Breakdown on `candidate_test` (`conf = 0.15`, `clean_aug`)

| Recording | Images | Empty | GT Objects | TP | FP | FN | Precision | Recall | F1 | Empty FP Rate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `Rec3` | 78 | 19 | 68 | 21 | 6 | 47 | 0.7778 | 0.3088 | 0.4421 | 5.26% |
| `Rec11` | 417 | 141 | 327 | 16 | 120 | 311 | 0.1176 | 0.0489 | 0.0691 | 19.86% |
| `Rec14` | 122 | 18 | 225 | 20 | 109 | 205 | 0.1550 | 0.0889 | 0.1130 | 27.78% |
| `Rec20` | 156 | 9 | 404 | 29 | 113 | 375 | 0.2042 | 0.0718 | 0.1062 | 66.67% |

Visual error grids saved under `aiml/outputs/evaluation/phase_8_67/visuals/`:
- `test_tp_conf015.jpg` (clean shadow-bearing targets in `Rec3` and `Rec11`)
- `test_fp_conf015.jpg` & `test_fn_conf015.jpg` (heavy missed detections and off-box FPs in `Rec14`)
- `test_empty_fp_conf015.jpg` (false positives on bright seabed speckles/rocks in `Rec3`, `Rec11`)

---

## 7. Root-Cause Interpretation & Recommendation

1. **Why `clean_aug` performed worse:** Removing the `4.43×` Roboflow variants shrank training supervision from `3,529` images / `4,864` boxes to `797` images / `971` boxes across only `14` recordings, **without** adding new unique sonar recordings or enabling YOLO's 90°/180°/vertical-flip geometric augmentations (`degrees=0.0, flipud=0.0` in default YOLOv8 config). Furthermore, `candidate_test` itself contains rotated/flipped `.rf.` variants (`4.63×` multiplicity), so a model trained without those orientations loses recall on rotated test tiles.
2. **Promotion Decision:** **Do NOT promote `crab_pot_clean_aug`.** Keep `crab_pot_v3` (`da9f1bac...`) in `MODEL_REGISTRY`.
3. **Unit Tests:** All **33/33** unit tests pass after Phase 8.67 (`19/19` Python `unittest` + `14/14` frontend `node --test`).
4. **Next Recommended Direction for Crab-Pot:** Rather than shrinking the training set, future Crab-Pot work should either (a) acquire genuinely new side-scan sonar recordings beyond the 797 base frames, or (b) evaluate stronger rotation/flip/contrast-normalization online augmentations or larger/two-stage small-object architectures on the full `3,529`-image training set.
