# Phase 8.58 — Baseline vs. Controlled Retraining Comparison

**Workspace:** `D:\SIH_26057_Release_Candidate`

## 1. Pipeline (`SubPipeMiniSSS`) Comparison

| Model / Run | Eval Split | Independence | `mAP@0.50` | `mAP@0.50:0.95` | `conf=0.25, IoU=0.50` (`P / R / F1`) |
|---|---|---|---:|---:|---|
| **Baseline (`410d3ab6...`)** | Legacy `test` (`185` imgs, `129` objs) | **NOT INDEPENDENT** (`185/185 <= 2.0s` from `train`) | `0.9950` | `0.7458` | `0.9771 / 0.9922 / 0.9846` |
| **`pipeline_v2_manifest` (`243e2ce9...`)** | `validation` (`437` imgs, `266` objs) | **60s temporal guard** (same pass) | `0.8401` | `0.4613` | `0.6307 / 0.8346 / 0.7184` |
| **`pipeline_v2_manifest` (`243e2ce9...`)** | `reserved_late` (`50` imgs, `28` objs) | **52m temporal gap** (late pass) | `0.1697` | `0.0470` | `0.0698 / 0.1071 / 0.0845` |

## 2. Crab-Pot (`GhostVision`) Comparison

| Model / Run | Eval Split | Independence | `mAP@0.50` | `mAP@0.50:0.95` | `conf=0.10, IoU=0.50` (`P / R / F1`) | `conf=0.25` Recall |
|---|---|---|---:|---:|---|---:|
| **Baseline (`3af90d00...`, `512`)** | Legacy `test` (`398` imgs, `567` objs) | Shared recordings (`Rec8`, `Rec14`) | `0.3184` | `0.1120` | `0.3341 / 0.4850 / 0.3957` | `0.0106` |
| **Baseline (`3af90d00...`, `512`)** | Phase 8.23 `val` (`749` imgs, `955` objs) | **NOT INDEPENDENT** (`516/749` legacy-train overlap) | — | — | `0.3645 / 0.5340 / 0.4333` | `0.0052` |
| **`crab_pot_v2_640` (`d1f2992d...`, `640`)** | Phase 8.23 `val` (`749` imgs, `955` objs) | **Recording-disjoint** | `0.2962` | `0.0987` | `0.3713 / 0.3581 / 0.3646` | `0.0000` |
| **`crab_pot_v2_640` (`d1f2992d...`, `640`)** | `candidate_test` (`773` imgs, `1,024` objs) | **Recording-disjoint** (`Rec3,11,14,20`) | `0.2045` | `0.0660` | `0.2541 / 0.2725 / 0.2630` | `0.0000` |

## 3. Verdict
- Both baseline checkpoints remain intact and registered in `MODEL_REGISTRY` (no automatic promotion).
- Phase 8.58 quantitatively proved that removing temporal leakage in `pipeline` (`99.5% -> 84.0% -> 17.0% mAP50`) and recording overlap in `crab_pot` (`31.8% -> 29.6% -> 20.5% mAP50`) reveals true cross-session generalization limits that were hidden by legacy splits.
