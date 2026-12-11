# Phase 8.60 — Final Targeted Crab-Pot Improvement Report (`crab_pot_v3`)

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Hardware:** Local `NVIDIA GeForce RTX 3050 Laptop GPU` (4,096 MiB VRAM), Ultralytics `8.4.198`, PyTorch `2.11.0+cu128`  
**Evaluation Outputs:** `aiml/outputs/evaluation/phase_8_60/` (`phase_8_60_results.json`, `visuals/`)

---

## 1. Preflight & Fallback Selection

1. **Preserved Pre-Run Hashes:**
   - `crab_pot` baseline (`best.pt`): `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` (**EXACT MATCH**)
   - `crab_pot_v2_640` (`best.pt`): `d1f2992d99f9f201a8d6a04bcb45d30b49c3e7b1f90b5041631f1724b0f8ed19` (**EXACT MATCH**)
   - `crab_pot_manifest_v1.csv`: `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc` (**EXACT MATCH**)
2. **Pretrained Weights Check:** `yolov8s.pt` is not available locally offline in `D:\SIH_26057_Release_Candidate` or `D:\SIH_26057_Backup`. Per the Phase 8.60 protocol, the documented **Fallback** configuration was selected cleanly.

---

## 2. Controlled Experiment Configuration (`runs/phase_8_60/crab_pot_v3/`)

- **Base Weights:** `D:\SIH_26057_Backup\trained_models\yolov8n.pt`
- **Dataset (`p2_data.yaml`):** Recording-disjoint `crab_pot_manifest_v1.csv` (`train=3,529`, `val=749`, `candidate_test=773` held strictly out of training/selection)
- **Settings:** `imgsz=640`, `batch=4`, `amp=True`, `epochs=50`, `patience=15`, `cos_lr=True`, `seed=0`, `deterministic=True`, **`cls=1.0`** (2× default `0.5` classification loss weight to raise true-target confidence above `0.25`)
- **Runtime:** `4,250.51 seconds` (~`70.8 min`, well within the 3-hour cap)
- **Best Checkpoint SHA-256:** `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97`

---

## 3. Evaluation Results (`crab_pot_v3`)

### 3.1 Recording-Disjoint Validation (`749` images, `955` objects, `148` empty)
- Ultralytics `model.val(iou=0.45)`: `Box(P) = 0.3215`, `Box(R) = 0.6057`, **`mAP@0.50 = 0.3133`**, **`mAP@0.50:0.95 = 0.1130`**.
- Threshold sweeps (`IoU=0.50`):
  - `conf=0.10`: `TP=567, FP=1,117, FN=388`, `P=0.3367, R=0.5937, F1=0.4297`
  - `conf=0.25`: `TP=157, FP=231, FN=798`, `P=0.4046, R=0.1644, F1=0.2338` *(vs `0` TPs in `v2`)*
  - `conf=0.50`: `TP=3, FP=7, FN=952`, `P=0.3000, R=0.0031, F1=0.0062`

### 3.2 Recording-Disjoint Candidate Test (`773` images, `1,024` objects, `187` empty)
- Ultralytics `model.val(iou=0.45)`: `Box(P) = 0.3616`, `Box(R) = 0.5586`, **`mAP@0.50 = 0.3750`**, **`mAP@0.50:0.95 = 0.1316`**.
- Threshold sweeps (`IoU=0.50`):
  - `conf=0.10`: `TP=669, FP=1,486, FN=355`, `P=0.3104, R=0.6533, F1=0.4209`, Small recall `0.6957`
  - `conf=0.25`: `TP=194, FP=186, FN=830`, `P=0.5105, R=0.1895, F1=0.2764`, Small recall `0.1043`
- **Visual Examples:** `12` representative TP/FP/FN samples saved under `aiml/outputs/evaluation/phase_8_60/visuals/` (e.g., `05_TP_Rec11_Sensor_Depth_wcp_ss_port_00118...png` shows clean localization on a small target amidst vertical sonar banding).

---

## 4. Final Prototype Checkpoint Recommendation & Limitations

- **Recommendation:** **`crab_pot_v3` (`da9f1bac...`) is the strongest recording-disjoint Crab-Pot checkpoint** and a compelling candidate to replace the legacy `crab_pot` baseline (`3af90d00...`) **only upon explicit user/team approval** (per Phase 8.60 rules, `MODEL_REGISTRY`, backend, and frontend were **not** modified automatically).
  - Unlike `baseline` (`699/773` training overlap on `candidate_test`, `0.0195` recall at `0.25`) and `v2` (`0.0000` recall at `0.25`), `v3` achieves **`0.3750 mAP@0.50`** on completely unseen recordings (`Rec3, Rec11, Rec14, Rec20`) and raises default `conf=0.25` recall from `0% → 18.95%` (`194` TPs vs `0` in `v2`, `20` in leaked `baseline`).
- **Honest Limitations:**
  - `conf=0.25` recall (`0.1895`) and `mAP@0.50` (`0.3750`) still fall short of production deployment standards; lowering UI confidence to `0.10` (`R=0.6533`) increases false positives (`1,486` FPs).
  - External multi-survey acceptance data outside GhostVision and SubPipeMiniSSS remains absent.
