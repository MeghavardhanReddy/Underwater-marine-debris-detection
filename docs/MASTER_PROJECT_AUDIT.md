# Master Project Audit — SIH 26057

**Project:** AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**SIH Problem Statement:** 26057  
**Active Workspace:** `D:\SIH_26057_Release_Candidate`  
**Audit Date:** 2026-12-10  
**Mode:** Read-only verification of active workspace, registry, checkpoints, datasets, tests, and documentation.

---

## 1. Workspace & Git Verification

| Workspace | Role | Git Status |
|---|---|---|
| `D:\SIH_26057_Release_Candidate` | **Active Release Candidate** (all Phases 8.47–8.62 live here) | No `.git` directory (`RC_HAS_GIT=False`) |
| `D:\SIH_26057_Backup` | Read-only Backup & Dataset Store (`ghostvision_yolo`, `subpipe_yolo`, `yolov8n.pt`) | Preserved untouched |
| `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection` | Original Workspace | `.git` present (`62` uncommitted entries; untouched) |

---

## 2. Model Registry & Checkpoint Verification

Authoritative source: `aiml/src/inference/registry.py`.

| Model ID | Display Name | Registered Checkpoint | Verified SHA-256 | Configured `image_size` | Trained `imgsz` | Status |
|---|---|---|---|---:|---:|---|
| `crab_pot` | GhostVision Crab-Pot Detector | `runs/phase_8_60/crab_pot_v3/weights/best.pt` | `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97` | **`512` (MISMATCH)** | **`640`** (`args.yaml:9`) | **ACTIVE DEFECT** |
| `pipeline` | SubPipeMiniSSS Pipeline Detector | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` | `640` | `640` (`args.yaml`) | Verified match |

Preserved experimental/baseline checkpoints (not overwritten):
- `crab_pot` baseline: `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68`
- `crab_pot_v2_640`: `d1f2992d99f9f201a8d6a04bcb45d30b49c3e7b1f90b5041631f1724b0f8ed19`
- `pipeline_v2_manifest`: `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71`

---

## 3. Existing Model Quality & Dataset Limitations

1. **GhostVision (`crab_pot_v3`, `da9f1bac...`):**
   - **Independent (`0/773` overlap) `candidate_test` (`773` imgs, `1,024` objs, `187` empty) at `imgsz=640`:** `mAP@0.50 = 0.3750`, `mAP@0.50:0.95 = 0.1316`. At `conf=0.10, IoU=0.50`: `P = 0.3104`, `R = 0.6533`, `F1 = 0.4209` (`669` TP, `1,486` FP, `355` FN). At `conf=0.25, IoU=0.50`: `P = 0.5105`, `R = 0.1895`, `F1 = 0.2764` (`194` TP, `186` FP, `830` FN).
   - **Limitations:** Falls well below the Stage 1 ~80% quality target; high false positives at low confidence, missed small/low-contrast targets (`41%` boxes `<1024 px²` at `640×640`), and `cc-by-sa-4.0` vs `GPL` license conflict in raw README.
2. **SubPipeMiniSSS (`pipeline` baseline `410d3ab6...` & `pipeline_v2_manifest` `243e2ce9...`):**
   - **Legacy test (`185` imgs):** `mAP@0.50 = 0.9950` is **NOT INDEPENDENT** (`185/185` frames sit `<= 2.0s` from legacy training frames).
   - **Temporal holdout (`pipeline_v2_manifest`, `reserved_late`, `50` imgs, `52m` gap):** `mAP@0.50 = 0.1697`, `mAP@0.50:0.95 = 0.0470`, `F1 = 0.0845` (`conf=0.25`).
   - **Limitations:** Severe cross-pass domain shift (`90%` LF in `reserved_late`), small independent sample (`50` frames), and unspecified dataset license (`README.md` `0 B`).

---

## 4. Integration, Testing & Technical Debt

- **Completed:** FastAPI backend (`/`, `/health`, `/models`, `/predict`, `YOLO_AUTOINSTALL=false`, 15 MiB cap, Pillow validation, CUDA + CPU OOM fallback), React 19 / Vite 8 frontend (`requestSequence` guard, `%` bbox overlays), `27/27` unit tests PASS (`12/12` backend, `7/7` inference manager, `8/8` frontend Node), live API + headless Chrome SPA `/health` checks (Phases 8.52, 8.53, 8.61).
- **Current Defects & Technical Debt:**
  1. `MODEL_REGISTRY["crab_pot"].image_size` is **`512`** instead of **`640`** (confirmed mismatch with `crab_pot_v3`'s `640` training resolution; `tests/test_backend_api.py:78` and `tests/test_inference_manager.py:90` also expect `512`).
  2. Interactive browser UI automation (file upload, slider interaction, overlay DOM verification) remains `NOT TESTED` by an interactive browser driver (`chrome_devtools` MCP / `playwright` / `selenium` unavailable).
  3. `DetectionResults.jsx` does not persist history across navigation; host-level offline isolation is unverified.
  4. **Stage 2 & Stage 3 (`COMPLETED = 0`):** Broader marine debris / shipwreck / anomaly datasets (e.g., AI4Shipwrecks, Marine Debris FLS, SeaClear) have **NOT** been researched, preprocessed, trained, or integrated yet.

---

## 5. Risks & Immediate Next Actions

- **Risks:** Confusing prototype readiness with deployment readiness; GPU 4 GiB VRAM limits (`batch=4` AMP ceiling); mixing incompatible modalities (SSS vs FLS vs optical) in Stage 2 without taxonomy/suitability vetting.
- **Immediate Next Action (Phase 8.63):** Fix the verified `crab_pot` `image_size=512 -> 640` mismatch in `aiml/src/inference/registry.py` and matching unit tests (`test_backend_api.py:78`, `test_inference_manager.py:90`), re-run `27/27` tests, and run live `/predict` smoke tests on `crab_pot_v3` at `imgsz=640`.
