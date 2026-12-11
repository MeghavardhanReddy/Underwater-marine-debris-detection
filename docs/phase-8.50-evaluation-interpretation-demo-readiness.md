# Phase 8.50 — Evaluation Interpretation, Threshold Analysis, and Demo Readiness Assessment

**Date:** 2026-12-10  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Source Evaluation:** `experiments\phase_8_47_crab_pot_manifest_val_eval\outputs\`  
**Mode:** Read-only analysis (no source code, configs, datasets, checkpoints, manifests, or outputs modified).

---

## 1. Executive Summary

The Phase 8.49 isolated runtime evaluation scored the registered GhostVision `crab_pot` baseline checkpoint (`runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt`, SHA-256 `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68`) on the exact Phase 8.23 `validation` split (`749` images, `955` ground-truth boxes, `148` empty-label images, `601` positive images).

All reported metrics across `report.md`, `metrics.json`, `image_results.csv` (`5,992` rows), `object_errors_005.csv` (`955` rows), and `positive_images_without_predictions_005.json` (`41` images) are **100% internally consistent**.

**Key Technical Findings & Caveats:**
1. **Development Validation Only — NOT Independent Acceptance:** Per Phase 8.30, **516 of the 749 validation images belong to the registered model's legacy training population**. These metrics measure behavior on the Phase 8.23 development validation split and **do not establish independent generalization or deployment readiness**.
2. **Host-Level Offline Isolation Remains NOT VERIFIED:** Python-level network/subprocess/filesystem isolation was enforced by `_audit_hook`, but host-level offline isolation (outer PowerShell host / native binaries) remains **NOT VERIFIED**.
3. **Default Threshold (`0.25`) Severely Under-Detects:** At `conf=0.25`, `crab_pot` achieves `Recall = 0.0052` (only `5/955` objects detected) because the model's maximum predicted confidence on this split is `0.3197` (median at `conf=0.05` is `0.1037`).

---

## 2. Verified Performance Metrics

All metrics below are verified from `metrics.json` and cross-checked against `image_results.csv` (`0` discrepancies).

| Conf | Match IoU | TP | FP | FN | Precision | Recall | F1 | Total Detections |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `0.05` | `0.50` | 751 | 1,881 | 204 | 0.2853 | **0.7864** | 0.4187 | 2,632 |
| `0.05` | `0.75` | 286 | 2,346 | 669 | 0.1087 | 0.2995 | 0.1595 | 2,632 |
| `0.10` | `0.50` | 510 | 889 | 445 | 0.3645 | 0.5340 | **0.4333** | 1,399 |
| `0.10` | `0.75` | 182 | 1,217 | 773 | 0.1301 | 0.1906 | 0.1546 | 1,399 |
| `0.15` | `0.50` | 263 | 418 | 692 | 0.3862 | 0.2754 | 0.3215 | 681 |
| `0.15` | `0.75` | 100 | 581 | 855 | 0.1468 | 0.1047 | 0.1222 | 681 |
| `0.25` | `0.50` | 5 | 5 | 950 | **0.5000** | 0.0052 | 0.0104 | 10 |
| `0.25` | `0.75` | 4 | 6 | 951 | 0.4000 | 0.0042 | 0.0083 | 10 |

---

## 3. Threshold Trade-Off Analysis

- **Best Tested Threshold by F1:** **`conf = 0.10` (at IoU `0.50`)** with `F1 = 0.4333` (`Precision = 0.3645`, `Recall = 0.5340`).
- **Best Tested Threshold for Recall:** **`conf = 0.05` (at IoU `0.50`)** with `Recall = 0.7864` (`751/955` objects), at the cost of `1,881` false positives (`Precision = 0.2853`).
- **False-Positive Trade-Off Across Thresholds:**
  - `0.05 → 0.10`: Cuts FPs by **52.7%** (`1,881 → 889`) while retaining `510` TPs, yielding the highest F1 (`0.4333`).
  - `0.10 → 0.15`: Cuts FPs further (`889 → 418`), but recall drops sharply (`0.5340 → 0.2754`).
  - `0.15 → 0.25`: Eliminates almost all detections (`681 → 10` total), collapsing recall to `0.0052` (`950` missed objects out of `955`).

---

## 4. Localization and Object-Size Limitations

### 4.1 Tight Localization Drop (`IoU 0.50 → 0.75`)
At `conf=0.05`, requiring `IoU >= 0.75` drops recall from **`0.7864` (`751` TPs) to `0.2995` (`286` TPs)** — a **61.9% relative drop** in true positives. Even though median matched IoU at `0.50` is `0.7162`, nearly two-thirds of `IoU >= 0.50` matches fall short of `0.75`.

### 4.2 Object Size Breakdown (`small: 310`, `medium: 639`, `large: 6`)

| Conf | IoU | Small Recall (`<1024 px²`) | Medium Recall (`<9216 px²`) | Large Recall (`>=9216 px²`) |
|---:|---:|---:|---:|---:|
| `0.05` | `0.50` | 0.7484 (`232/310`) | 0.8028 (`513/639`) | 1.0000 (`6/6`) |
| `0.05` | `0.75` | 0.3419 (`106/310`) | 0.2817 (`180/639`) | 0.0000 (`0/6`) |
| `0.10` | `0.50` | 0.6323 (`196/310`) | 0.4836 (`309/639`) | 0.8333 (`5/6`) |
| `0.15` | `0.50` | 0.4290 (`133/310`) | 0.1987 (`127/639`) | 0.5000 (`3/6`) |
| `0.25` | `0.50` | **0.0000** (`0/310`) | 0.0078 (`5/639`) | 0.0000 (`0/6`) |

From `object_errors_005.csv` (`conf=0.05, IoU=0.50`):
- **Small objects (`310`):** `232` matched, `38` below threshold only, `18` poor IoU, `22` no overlap at `0.01` floor (`7.1%` total miss rate vs `2.2%` for medium objects).
- **Medium objects (`639`):** `513` matched, `67` below threshold only, `45` poor IoU, `14` no overlap at `0.01` floor.
- **Large objects (`6`):** `6/6` matched at `IoU=0.50`, `0/6` at `IoU=0.75` (bounding-box tightness is weak on large targets).

---

## 5. Empty-Image False-Positive Analysis (`148` empty-label images)

| Conf | Images With Det / No Det (of 749) | Positive Images Missed (of 601) | Empty Images With FP (of 148) | Empty FP Boxes |
|---:|---|---:|---:|---:|
| `0.05` | 632 / 117 | 41 | **72 (48.6%)** | 214 |
| `0.10` | 510 / 239 | 127 | **36 (24.3%)** | 51 |
| `0.15` | 349 / 400 | 260 | **8 (5.4%)** | 9 |
| `0.25` | 7 / 742 | 594 | **0 (0.0%)** | 0 |

At `conf=0.05`, nearly half (`48.6%`) of empty-label sonar frames produce at least one false alarm (`214` FP boxes). Raising to `0.10` halves empty-image false alarms (`24.3%`, `51` boxes) while preserving `510` TPs.

---

## 6. Demonstration & Faculty Presentation Recommendations

### 6.1 Demo Threshold Recommendation vs. Deployment Threshold
- **Development / UI Demo Recommendation (NOT a deployment threshold):** Keep the application's default `0.25` unchanged in code, but during live **Sonar Analysis** demonstrations for `crab_pot`, adjust the UI confidence slider to **`0.10`** (best F1 `0.4333`, moderate empty-frame FPs) or **`0.05`** (high recall `0.7864` with explicit disclosure of high FP rate) when demonstrating on known positive Crab-Pot images. Explain to faculty that `0.25` yields `0.52%` recall on this baseline.
- **Deployment-Ready Threshold:** **NONE.** Neither `0.05`, `0.10`, `0.15`, nor `0.25` meets typical production/acceptance targets (e.g., 80% precision, recall, and mAP@50), and `516/749` validation images overlap legacy training.

### 6.2 Concise Summary for Report, Demo, Presentation & Technical Viva
- **Capstone Report / Presentation:** State that the GhostVision `crab_pot` YOLOv8n (`imgsz=512`) baseline was evaluated on the hash-verified Phase 8.23 development validation split (`749` images, `955` boxes), peaking at `F1=0.4333` (`P=0.3645, R=0.5340`) at `conf=0.10, IoU=0.50` and `R=0.7864` at `conf=0.05, IoU=0.50`, while defaulting to `0.25` misses `950/955` objects.
- **Technical Viva Defense:** Highlight that (1) low confidence scores (`max=0.3197`) stem from small, low-contrast sonar targets and baseline training limits; (2) `516/749` overlap legacy training, so this is development validation only; and (3) `SonarAnalysis.jsx` exposes a live confidence slider so operators/reviewers can inspect sensitivity transparently.

---

## 7. Readiness Matrix

| Dimension | Status | Evidence & Basis |
|---|---|---|
| **Scorer execution** | **READY / VERIFIED** | Phase 8.49 completed `749/749` images (`EXIT_CODE=0`, `14.2s` scoring loop) with `output_hashes.json` verified. |
| **Dataset & checkpoint integrity** | **VERIFIED** | `crab_pot_manifest_v1.csv` (`e404e08f...`), `best.pt` (`3af90d00...`), and all `749` image/label hashes verified pre- and post-run. |
| **Development validation** | **COMPLETED (Qualified)** | Full threshold (`0.05–0.25`), IoU (`0.50/0.75`), size-bucket, and empty-frame metrics recorded; `516/749` legacy-train overlap disclosed. |
| **Independent acceptance testing** | **NOT READY / NOT PERFORMED** | Zero qualified independent Crab-Pot acceptance images exist (`516/749` val and `699/773` candidate-test overlap legacy training). |
| **Host-level offline isolation** | **NOT VERIFIED** | CPython `_audit_hook` isolated Python sockets/writes, but outer PowerShell host / native binary egress was not firewall-verified. |
| **User-facing demonstration** | **CONDITIONALLY READY (Local)** | Application runs locally for qualitative prototype demos using `conf=0.10` slider on `crab_pot`, with explicit disclosure of baseline accuracy & caveats. |

---

## 8. Remaining Risks and Next Steps
1. **Acquire/Qualify Independent Test Data:** Obtain recording-isolated, zero-exposure Crab-Pot and Pipeline acceptance sets (Phase 8.32/8.33 plan).
2. **Retrain / Tune Crab-Pot Baseline:** Explore clean manifest-bound training (comparing `imgsz=512` vs `640` and sonar-appropriate augmentations) to raise confidence calibration above `0.25` and improve `IoU=0.75` localization.
3. **Host-Level Offline Verification:** If strict offline attestation is required, run under a verified host firewall / OS network-disabled profile.
