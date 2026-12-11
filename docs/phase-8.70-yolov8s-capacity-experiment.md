# Phase 8.70 — `EXP-GV-03`: YOLOv8s Model Capacity Evaluation

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Experiment:** `EXP-GV-03` (`exp_gv_03_yolov8s_capacity`)  
**Status:** **Completed — Rejected / Not Promoted (Negative Result)**

---

## 1. Objective

`EXP-GV-03` evaluated whether increasing backbone/head capacity from `YOLOv8n` (`crab_pot_v3`, ~3.0M params) to `YOLOv8s` (~11.1M params) improves Crab-Pot detection quality and unseen-recording generalization under the identical dataset split and baseline training settings.

---

## 2. Dataset & Manifest Information

- **Official Manifest:** `dataset_manifests/phase_8_23/crab_pot_manifest_v1.csv` (SHA-256: `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc`, unchanged).
- **Split Configuration:** `aiml/outputs/evaluation/phase_8_58/p2_data.yaml`:
  - `train`: `3,529` images (`14` recordings)
  - `validation`: `749` images, `955` objects, `148` empty (`3` recordings)
  - `candidate_test`: `773` images, `1,024` objects, `187` empty (`4` recordings)
- **Diagnostic Unique-Base Subset:** `datasets/experiments/crab_pot_unique_base_eval/data.yaml` (`167` unique base frames, `229` objects, `39` empty).

---

## 3. Training Configuration

- **Starting Weights:** Standard pretrained `yolov8s.pt` (`11,166,560` parameters, `21.5 MB`, stored in `aiml/outputs/evaluation/phase_8_70/runtime_cache/yolov8s.pt`).
- **Output Directory:** `runs/phase_8_70/exp_gv_03_yolov8s_capacity/`
- **Hyperparameters:** `imgsz=640`, `batch=2`, `epochs=50`, `patience=15`, `amp=True`, `cos_lr=True`, `close_mosaic=10`, `degrees=0.0`, `flipud=0.0`, `fliplr=0.5`, `cls=1.0`, `seed=0`, `deterministic=True`, `workers=0` (set to `0` after an initial epoch-1 `torch.save` buffer failure under DataLoader subprocess RAM pressure).

---

## 4. GPU & Runtime Details

- **Hardware:** `NVIDIA GeForce RTX 3050 Laptop GPU` (`4095.5 MiB` VRAM, `16.89 GB` system RAM), Python `3.11.4`, Torch `2.11.0+cu128`, Ultralytics `8.4.198`.
- **Memory Usage:** Peak VRAM allocated `656.6 MB` (`784.0 MB` reserved); system RAM used `13.34 GB`.
- **Training Completion:** Resumed cleanly from epoch 23 (`last.pt`) after a server restart; early stopping triggered at epoch **47**, best loop epoch **13**, total training time `4280.67 s` (~71.3 min).

---

## 5. Baseline Comparison & 6–9. Validation, Candidate-Test & Unique-Base Results

### 5.1 Overall mAP & Inference Latency (`imgsz = 640`)

| Model | Split | mAP@0.50 | mAP@0.50:0.95 | Avg Predict ms |
|---|---|---:|---:|---:|
| `crab_pot_v3` (`YOLOv8n`) | `candidate_test` (`773`) | **0.3750** | **0.1316** | **12.88 ms** |
| `EXP-GV-03` (`YOLOv8s`) | `validation` (`749`) | 0.2767 | 0.1035 | 16.32 ms |
| `EXP-GV-03` (`YOLOv8s`) | `candidate_test` (`773`) | 0.3565 | 0.1314 | 16.09 ms |
| `EXP-GV-03` (`YOLOv8s`) | `unique_base` (`167`) | 0.3433 | 0.1227 | — |

### 5.2 Validation Sweep (`749` imgs, `955` objects) — Threshold Selection

- **Selected Validation Threshold (by max validation F1):** `conf = 0.05` (`P=0.2814, R=0.7435, F1=0.4083`, empty FP `48.65%`, Small R `0.7419`).
- `conf = 0.10`: `P=0.3277, R=0.4628, F1=0.3837` (empty FP `25.00%`, Small R `0.6290`).
- `conf = 0.15`: `P=0.2966, R=0.2168, F1=0.2505` (empty FP `7.43%`, Small R `0.3419`).
- `conf = 0.20`–`0.30`: `F1` drops to `0.0912` / `0.0542` / `0.0371`.

### 5.3 Candidate-Test (`773` imgs) & Unique-Base (`167` imgs) Confidence Comparison

Full table saved in `aiml/outputs/evaluation/phase_8_70/metrics_comparison.csv`:

| Conf | `v3` Test P / R / F1 (Empty FP) | `v8s` Test P / R / F1 (Empty FP) | `v8s` Small R | `v3` UB F1 | `v8s` UB F1 |
|---:|---|---|---:|---:|---:|
| **0.05** | `0.2321 / 0.7617 / 0.3558` (`80.75%`) | `0.2412 / 0.7158 / 0.3608` (`62.57%`) | 0.7435 | 0.3521 | **0.3884** |
| **0.10** | `0.3104 / 0.6533 / 0.4209` (`63.10%`) | `0.3357 / 0.5439 / 0.4152` (`41.71%`) | 0.6391 | **0.4270** | 0.4148 |
| **0.15** | `0.3735 / 0.4873 /` **`0.4229`** (`44.92%`) | `0.3753 / 0.3350 / 0.3540` (`21.39%`) | 0.3348 | **0.4218** | 0.3408 |
| **0.20** | `0.4345 / 0.3271 / 0.3733` (`21.39%`) | `0.5808 / 0.1650 / 0.2570` (`1.60%`) | 0.0174 | **0.3730** | 0.2645 |
| **0.25** | `0.5105 / 0.1895 / 0.2764` (`10.70%`) | `0.7385 / 0.0938 / 0.1664` (`0.00%`) | 0.0000 | **0.2539** | 0.1866 |
| **0.30** | `0.6146 / 0.1230 / 0.2050` (`4.81%`) | `0.7302 / 0.0449 / 0.0846` (`0.00%`) | 0.0000 | **0.1792** | 0.0964 |

---

## 10. Error Analysis

All 8 required visual grids are saved under `aiml/outputs/evaluation/phase_8_70/visuals/`:
- `1_true_positives.jpg`, `2_clutter_false_positives.jpg`, `3_empty_image_false_positives.jpg`, `4_low_contrast_misses.jpg`, `5_small_object_misses.jpg`, `6_nadir_edge_artifacts.jpg`, `7_high_conf_incorrect.jpg`, `8_baseline_v3_vs_yolov8s.jpg`.
- **At `conf = 0.15` on `candidate_test` (`TP=343, FP=571, FN=681`):**
  - `clutter_fp_on_pos`: `481` | `empty_bg_fp`: `36` | `nadir_edge_fp`: `54`
  - `small_object_misses`: `153` (`230` total small) | `med_large_misses`: `528` (`794` total med/large)
- **Visual Comparison (`8_baseline_v3_vs_yolov8s.jpg`):** On identical `Rec11`, `Rec14`, `Rec20` frames at `0.15`, `v8s` misses a `Rec14` target detected by `v3` and drops a `Rec11` bottom-edge FP, showing a conservative confidence shift rather than better feature discrimination.

---

## 11. Limitations

- `YOLOv8s` (`3.7×` more parameters than `YOLOv8n`) overfit/peaked early at epoch `13` on the `14`-recording GhostVision set and yielded lower `mAP@0.50` (`0.3565` vs `0.3750`) and lower F1 at `0.10–0.30`.
- Across `EXP-GV-01`, `EXP-GV-02`, and `EXP-GV-03`, neither deduplication, geometric orientation augmentation, nor larger YOLOv8s capacity broke the `~0.375 mAP50 / ~0.42 F1` ceiling — demonstrating that the primary bottleneck is **limited unique sonar recording diversity (14 train / 4 test) and low acoustic SNR on small targets**, not `YOLOv8n` capacity.

---

## 12. Promotion / Rejection Decision

- **Decision:** **REJECTED (Negative Result — Not Promoted).** `YOLOv8s` did not improve `mAP@0.50-95` (`0.1314` vs `0.1316`), scored lower `mAP@0.50` (`0.3565` vs `0.3750`), and had lower peak F1 (`0.4152` vs `0.4229` on `candidate_test`; `0.4148` vs `0.4270` on `unique_base`). **`crab_pot_v3` remains the active `MODEL_REGISTRY` checkpoint.**

---

## 13. Checkpoint Path & SHA-256

- **Experimental `best.pt`:** `runs/phase_8_70/exp_gv_03_yolov8s_capacity/weights/best.pt`
- **SHA-256:** `064da97f766a4daa112edb6e34125918979d2f8f34ad54991c84e46996ad9567`

---

## 14–16. Integrity & Test Confirmations

- **Protected Checkpoints Unchanged:**
  - `crab_pot_v3`: `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97`
  - `pipeline` baseline: `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2`
  - `pipeline_v2`: `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71`
- **Dataset Manifest Unchanged:** `crab_pot_manifest_v1.csv` (`e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc`).
- **Unit Tests:** **33/33 PASS** (`19/19` Python `unittest` + `14/14` frontend `node --test`).
- **Next Recommended Direction:** Pause further GhostVision `YOLOv8` capacity/augmentation sweeps on the same 14 recordings; either (a) proceed to Stage 2 multi-class expansion (`AI4Shipwrecks` once downloaded) or (b) run Pipeline `EXP-SP-02` / sonar-domain contrast normalization if Stage 1 Pipeline work is prioritized.
