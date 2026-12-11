# Phase 8.64 — Stage 1 Deep Error Analysis

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Mode:** Diagnostic only (no training, no checkpoint/dataset/registry edits).  
**Analysis Outputs:** `aiml/outputs/evaluation/phase_8_64/phase_8_64_analysis.json`, `visuals/crab_pot_v3/`, `visuals/pipeline/`

---

## 1. Executive Summary

- **`crab_pot_v3` (`da9f1bac...`, `imgsz=640`, `0/773` training overlap):** Achieves `mAP@0.50 = 0.3750` and `mAP@0.50:0.95 = 0.1316` (`21.95 ms/img` on CUDA) on the recording-disjoint `773`-image `candidate_test`. F1 peaks at **`0.4229`** (`conf=0.15`) and **`0.4209`** (`conf=0.10`), while `conf=0.25` misses `830/1,024` objects (`314/586` positive images have zero detections). Empty-image FP rate drops from `80.75%` (`0.05`) to `10.70%` (`0.25`).
- **`pipeline_v2` (`243e2ce9...`, `imgsz=640`):** On `60s`-guarded `validation (437)`, `LF` (`2500×500`, `mAP50=0.8616, mAP50-95=0.5262`) outperforms `HF` (`5000×500`, `mAP50=0.7826, mAP50-95=0.3218`) because `imgsz=640` compresses `10:1` HF strips heavily. On the `50`-image `reserved_late` holdout (`52m` gap — preliminary evidence only), `LF` (`45` imgs) suffers `71.43%` empty-image FP rate (`15/21`) due to nadir-edge contrast shift (`mAP50=0.1764`). Legacy `pipeline_baseline` (`410d3ab6...`) `99.3% mAP50` is **not independent** (`44/50` `reserved_late` frames were in legacy training).

---

## 2. Workspace & Checkpoint Verification

| Model | Checkpoint Path | Verified SHA-256 | Active `registry.py` `image_size` |
|---|---|---|---|
| `crab_pot_v3` | `runs/phase_8_60/crab_pot_v3/weights/best.pt` | `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97` | `640` (verified) |
| `pipeline` baseline | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` | `640` (verified) |
| `pipeline_v2` | `runs/phase_8_58/pipeline_v2_manifest/weights/best.pt` | `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71` | Not registered (exp.) |

---

## 3. Crab-Pot v3 Error Analysis (`773` Images, `1,024` Objects, `187` Empty, `586` Positive)

`Ultralytics val` (`iou=0.45`): `Box(P) = 0.3616`, `Box(R) = 0.5586`, **`mAP@0.50 = 0.3750`**, **`mAP@0.50:0.95 = 0.1316`**. Avg inference: **`21.95 ms/img`** (`cuda:0`).

| Conf | TP | FP | FN | Precision | Recall | F1 | FP Images | Empty FP Rate (`of 187`) | Pos Images Missed (`of 586`) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `0.05` | 780 | 2,580 | 244 | 0.2321 | **0.7617** | 0.3558 | 707 | `80.75%` (`151`) | 17 (`2.9%`) |
| `0.10` | 669 | 1,486 | 355 | 0.3104 | 0.6533 | 0.4209 | 614 | `63.10%` (`118`) | 46 (`7.8%`) |
| `0.15` | 499 | 837 | 525 | 0.3735 | 0.4873 | **0.4229** | 480 | `44.92%` (`84`) | 95 (`16.2%`) |
| `0.20` | 335 | 436 | 689 | 0.4345 | 0.3271 | 0.3733 | 289 | `21.39%` (`40`) | 195 (`33.3%`) |
| `0.25` | 194 | 186 | 830 | **0.5105** | 0.1895 | 0.2764 | 153 | **`10.70%` (`20`)** | 314 (`53.6%`) |

- **Object Size Recall (`conf=0.10` / `0.25`):** Small (`230`): `0.6957` / `0.1043`; Medium (`731`): `0.6744` / `0.2271`; Large (`63`): `0.2540` / `0.0635`.
- **Confidence Overlap (`conf=0.10`):** TP median `0.2001` (`p25=0.1495, p75=0.2625`) vs FP median `0.1607` (`p25=0.1198, p75=0.2106`) — heavy overlap with seabed clutter.
- **`Maybe-Crab-Pot` Cross-Check:** `0` FPs overlapped raw `Maybe-Crab-Pot` boxes (`IoU >= 0.30`). Visual review of `09_FP_EMPTY_Rec03_Sensor_Depth_wcp_ss_star_00006...png` confirms some empty-labeled frames contain unannotated dark linear contacts/shadows (`conf=0.21`), indicating annotation incompleteness contributes to empty-frame FPs.

---

## 4. Pipeline HF vs. LF Performance Analysis (`conf=0.25, IoU=0.50`)

| Model | Subset | Images (Objs, Empty) | Avg ms | `mAP@0.50` | `mAP@0.50:0.95` | TP / FP / FN | P / R / F1 | Empty FP Rate |
|---|---|---|---:|---:|---:|---|---|---:|
| **`pipeline_v2`** | `val_all` (`60s` guard) | `437` (`266`, `171`) | `40.73` | `0.8401` | `0.4613` | `222 / 130 / 44` | `0.6307 / 0.8346 / 0.7184` | `8.19%` (`14/171`) |
| **`pipeline_v2`** | `val_HF` (`5000×500`) | `168` (`84`, `84`) | `25.04` | `0.7826` | **`0.3218`** | `59 / 26 / 25` | `0.6941 / 0.7024 / 0.6982` | `11.90%` (`10/84`) |
| **`pipeline_v2`** | `val_LF` (`2500×500`) | `269` (`182`, `87`) | `36.12` | `0.8616` | **`0.5262`** | `163 / 104 / 19` | `0.6105 / 0.8956 / 0.7261` | `4.60%` (`4/87`) |
| **`pipeline_v2`** | `late_all` (`52m` gap) | `50` (`28`, `22`) | `30.89` | `0.1697` | `0.0470` | `3 / 40 / 25` | `0.0698 / 0.1071 / 0.0845` | `68.18%` (`15/22`) |
| **`pipeline_v2`** | `late_HF` (`5000×500`) | `5` (`4`, `1`) | `41.25` | `0.3062` | `0.1558` | `0 / 0 / 4` | `0.0000 / 0.0000 / 0.0000` | `0.00%` (`0/1`) |
| **`pipeline_v2`** | `late_LF` (`2500×500`) | `45` (`24`, `21`) | `28.61` | `0.1764` | `0.0447` | `3 / 40 / 21` | `0.0698 / 0.1250 / 0.0896` | **`71.43%` (`15/21`)** |
| **`pipeline_base`** *(LEAKED)* | `val_all` | `437` (`266`, `171`) | `31.33` | `0.9933` | `0.7565` | `258 / 11 / 8` | `0.9591 / 0.9699 / 0.9645` | `1.17%` (`2/171`) |
| **`pipeline_base`** *(44/50 train)* | `late_all` | `50` (`28`, `22`) | `29.58` | `0.9926` | `0.7293` | `28 / 9 / 0` | `0.7568 / 1.0000 / 0.8615` | `13.64%` (`3/22`) |

- **Key Findings:** `pipeline_v2` degrades on `HF` (`mAP50-95=0.3218` vs `0.5262` `LF`) due to `10:1` aspect ratio compression at `640`, and fails on `reserved_late` (`71.43%` `LF` empty-image FP rate) due to nadir-edge contrast shift (`late_LF_01_LF_1693573348.86.png` fires `0.32` on the dark nadir boundary).

---

## 5. Prioritized Stage 1 Improvement Plan

| Priority | Target | Problem & Evidence | Proposed Change | Expected Benefit & Success Metric |
|---:|---|---|---|---|
| **1** | **Crab-Pot** | `84/187` (`44.9%`) empty FPs at `0.15`; unannotated contacts in empty frames (`09_FP_EMPTY...png`) | Audit empty-frame FPs & include clean hard-negative background crops + mild sonar-contrast/gain jitter | Reduce `empty_image_fp_rate` (`<20%` at `0.15`), raise `mAP50 > 0.45` on `candidate_test` |
| **2** | **Crab-Pot** | `TP`/`FP` confidence distributions overlap (`0.20` vs `0.16` median); `yolov8n` capacity limit (`3.01M` params) | Train `yolov8s` (if weights acquired) or `yolov8n` with `imgsz=640`, `rect=True`/tiled crops, and `copy_paste`/mosaic tuning | Improve `F1@0.20–0.25` above `0.45` without losing small-object recall |
| **3** | **Pipeline** | `HF` `10:1` compression (`mAP50-95=0.3218`) & `reserved_late` nadir-edge FPs (`71.4%`) | Test **port/starboard half-swath tiling** (split `5000×500` into left/right `~2500×500` tiles, matching `LF`) + nadir masking/augmentation | Raise `val_HF` `mAP50-95` toward `LF` (`>0.45`) and cut `reserved_late` nadir FPs |
| **4** | **Both** | `reserved_late` is only `50` imgs (`5` HF); GhostVision has license conflict | Acquire additional independent SSS crab-pot & pipeline survey data in Stage 2 dataset research | Establish true multi-survey acceptance benchmarks |

**Reproducible Command:** `.\.venv\Scripts\python.exe -B -u aiml\outputs\evaluation\phase_8_64\run_deep_error_analysis.py`  
**Next Recommended Phase:** **Phase 8.65 — Stage 1 Targeted Remediation or Stage 2 Dataset Research** (recommend **Stage 2 Phase 9.1 Dataset Research & Suitability Audit** first to identify clean external SSS datasets before investing more training cycles on the limited `50`-frame `reserved_late` set, or optionally run Priority 3 `HF` half-swath tiling test on `pipeline_v2`).
