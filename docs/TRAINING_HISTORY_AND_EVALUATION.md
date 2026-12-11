# Training History and Evaluation

## Verified Experiment Log (GhostVision & SubPipe)

| Phase / Run | Model | Split Evaluated | Key Metrics | Decision |
|---|---|---|---|---|
| **Baseline (`ghostvision_yolo_baseline`)** | YOLOv8n (`512`) | Legacy test (`398` imgs) | `mAP50=0.3184`, `mAP50-95=0.1120` | Superseded by `crab_pot_v3` |
| **Phase 8.60 (`crab_pot_v3`)** | YOLOv8n (`640`, `cls=1.0`) | Recording-disjoint `candidate_test` (`773` imgs) | **`mAP50=0.3750`**, **`mAP50-95=0.1316`**, **`F1@0.15=0.4229`** | **Active Registry Model** (`da9f1bac...`) |
| **Phase 8.66 (`EXP-SP-01`)** | YOLOv8n Half-Swath (`Pipeline`) | `val` vs `reserved_late` (`50` imgs) | `val mAP50=0.8933`, `reserved_late=0.0007` (`0` TPs) | **Rejected** (nadir-edge shift) |
| **Phase 8.67 (`EXP-GV-01`)** | YOLOv8n Clean-Aug (`797` train imgs) | `candidate_test` (`773` imgs) | `mAP50=0.1444`, `F1@0.15=0.1180` | **Rejected** (lost orientation diversity) |
| **Phase 8.68 (Audit)** | `crab_pot_v3` | `unique_base_eval` (`167` imgs) | `F1@0.10=0.4270`, `F1@0.15=0.4218` | Confirmed `candidate_test` multiplicity doesn't distort F1 |
| **Phase 8.69 (`EXP-GV-02`)** | YOLOv8n (`deg=15, flipud=0.5`) | `candidate_test` (`773` imgs) | `mAP50=0.2242`, `F1@0.15=0.0371` | **Rejected** (double-rotation blur) |
| **Phase 8.70 (`EXP-GV-03`)** | YOLOv8s (`batch=2`, `47` epochs) | `candidate_test` (`773` imgs) | `mAP50=0.3565`, `mAP50-95=0.1314`, `F1@0.10=0.4152` | **Rejected** (no gain over `v3`) |
| **Phase 8.71 (`EXP-SP-02`)** | `crab_pot_v3` + CLAHE/Gamma/Pct | `val` (`749`) & `candidate_test` (`773`) | All variants lowered `val mAP50` (`0.3280 → 0.2593–0.3257`) | **Rejected** (no retraining) |

## Active Checkpoints Retained
- `crab_pot`: `runs/phase_8_60/crab_pot_v3/weights/best.pt` (`da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97`)
- `pipeline`: `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` (`410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2`)
