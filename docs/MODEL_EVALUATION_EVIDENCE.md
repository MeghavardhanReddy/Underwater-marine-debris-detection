# SIH 26057 — Model Evaluation Evidence

**Audit Date:** 2026-11-27  
**Workspace:** `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection`  
**Policy:** This document records **only** metrics directly observed in repository files, along with their exact split, configuration, and provenance gaps. Missing metrics are **not** estimated.

---

## 1. Evaluation Formulas

$$\text{Precision} = \frac{\text{TP}}{\text{TP} + \text{FP}}, \qquad \text{Recall} = \frac{\text{TP}}{\text{TP} + \text{FN}}, \qquad \text{F1} = \frac{2 \times \text{Precision} \times \text{Recall}}{\text{Precision} + \text{Recall}}$$

---

## 2. Registered Checkpoint Identities (Verified SHA-256)

| Model ID | Architecture | Registered Checkpoint Path | Bytes | SHA-256 |
|---|---|---|---:|---|
| `crab_pot` | YOLOv8n (`imgsz=512`) | `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt` | 6,486,570 | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` |
| `pipeline` | YOLOv8n (`imgsz=640`) | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | 6,462,890 | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |

---

## 3. Model 1: GhostVision Crab-Pot Detector (`crab_pot`)

### 3.1 Training-Run Validation Metrics (Observed in `results.csv`)

- **Source:** `runs/detect/training_results/ghostvision_yolo_baseline/results.csv` and `args.yaml`
- **Split:** `val` (555 images, 1,275 `Crab-Pot` ground-truth boxes)
- **Evaluator:** Ultralytics training-loop validator (`imgsz=512`, `iou=0.7`, `max_det=300`, `device="0"`, `batch=2`)
- **Confusion counts (TP/FP/FN):** Not recorded in `results.csv`.
- **Latency:** Not recorded in `results.csv`.
- **Recorded values:**
  - **Best `mAP50-95` row (Epoch 23 of 33):** Precision = `0.52915`, Recall = `0.42667`, mAP@0.50 = `0.41344`, mAP@0.50:0.95 = `0.14338`
  - **Final row (Epoch 33 of 33):** Precision = `0.49433`, Recall = `0.37333`, mAP@0.50 = `0.36245`, mAP@0.50:0.95 = `0.11646`
- **Limitation:** Training stopped at epoch 33 of 50 requested (`patience=10`). `results.csv` does not bind rows to a checkpoint SHA-256 hash.

### 3.2 Historical / Phase 5 Validation Sweep (UNVERIFIED PROVENANCE)

- **Source:** `docs/data-models-and-evaluation.md` (Phase 5 record)
- **Split & settings:** 555 validation images (502 positive, 1,275 GT boxes), class-aware IoU ≥ 0.50, NMS IoU = 0.45.

| Confidence | Detections | TP | FP | FN | Precision | Recall | F1 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.05 | 1,306 | 701 | 605 | 574 | 0.537 | 0.550 | 0.543 |
| 0.10 | 757 | 527 | 230 | 748 | 0.696 | 0.413 | 0.519 |
| 0.15 | 456 | 339 | 117 | 936 | 0.743 | 0.266 | 0.392 |
| 0.25 | 5 | 4 | 1 | 1,271 | 0.800 | 0.003 | 0.006 |

- **Status:** **UNVERIFIED** — no checked-in script, command, or checkpoint SHA-256 hash in the repository reproduces or verifies this sweep against the current `best.pt`.

### 3.3 Held-Out Test Metrics

- **Status:** **UNVERIFIED / MISSING.** No test-split (`398` images, `567` instances) evaluation report exists in the repository for `crab_pot`.

---

## 4. Model 2: SubPipeMiniSSS Pipeline Detector (`pipeline`)

### 4.1 Training-Run Validation Metrics (Observed in `results.csv`)

- **Source:** `runs/detect/runs/detect/subpipe_pipeline_baseline/results.csv` and `args.yaml`
- **Split:** `val` (179 images, 124 `Pipeline` ground-truth boxes)
- **Evaluator:** Ultralytics training-loop validator (`imgsz=640`, `iou=0.7`, `max_det=300`, `device="0"`, `batch=1`)
- **Confusion counts (TP/FP/FN):** Not recorded in `results.csv`.
- **Recorded values:**
  - **Best `mAP50-95` row (Epoch 29 of 30):** Precision = `0.99825`, Recall = `0.93548`, mAP@0.50 = `0.99054`, mAP@0.50:0.95 = `0.76462`
  - **Final row (Epoch 30 of 30):** Precision = `0.99905`, Recall = `0.93548`, mAP@0.50 = `0.98266`, mAP@0.50:0.95 = `0.76096`
- **Limitation:** Validation metrics only; `results.csv` does not bind rows to a checkpoint SHA-256 hash.

### 4.2 Historical / Phase 5 Validation Record (UNVERIFIED PROVENANCE)

- **Source:** `docs/data-models-and-evaluation.md` (Phase 5 record)
- **Split & settings:** 179 validation images (121 positive, 124 GT boxes), `conf=0.25`.
- **Recorded values:** 124 predictions, `TP=116`, `FP=8`, `FN=8`, Precision = `0.935`, Recall = `0.935`, F1 = `0.935`.
- **Status:** **UNVERIFIED** — no checked-in script or checkpoint SHA-256 hash links this record to the current `best.pt`.

### 4.3 Historical Test Report (`aiml/outputs/evaluation/subpipe_test_results.txt`)

- **Source:** `aiml/outputs/evaluation/subpipe_test_results.txt`
- **Split:** `test` (185 images, 129 instances), `imgsz=640`, `NVIDIA RTX 3050 Laptop GPU (4GB VRAM)`
- **Recorded values:** Precision = `0.992`, Recall = `0.992`, mAP@50 = `0.995`, mAP@50-95 = `0.748`; Preprocessing `0.8 ms/image`, Inference `10.9 ms/image`, Postprocessing `1.3 ms/image`.
- **Missing fields:** No checkpoint path, no checkpoint SHA-256 hash, no `conf`/`iou` thresholds, no TP/FP/FN counts, no evaluator script/version.
- **Data leakage caveat:** The report itself states *"These are preliminary results. Dataset split leakage and generalization across sonar scenes still require investigation."* Our forensic audit confirmed **100% 100-second timestamp-bucket overlap (12/12)** across train, val, and test splits.
- **Status:** **UNVERIFIED** as a current-checkpoint held-out benchmark.

---

## 5. Summary of Missing Evaluations

To achieve verified evaluation provenance before final submission, run `model.val(split="test", ...)` on both registered checkpoints using fixed `data.yaml` paths, log the exact Ultralytics version, `conf`, `iou`, `imgsz`, device, TP/FP/FN, P/R/F1, mAP@50, mAP@50-95, and the checkpoint SHA-256 digest.
