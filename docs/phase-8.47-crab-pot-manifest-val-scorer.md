# Phase 8.47 — Manifest-Bound Crab-Pot Validation Scorer (Static Implementation)

**Date:** 2026-12-10  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Status:** **STATIC IMPLEMENTATION COMPLETE — NOT EXECUTED** (no Python imports, inference, training, CUDA, dataset loaders, or tests were run)

---

## 1. Source and Integrity Verification Report

All required inputs were verified read-only via SHA-256 before implementation:

| Artifact | Path (relative to `D:\SIH_26057_Release_Candidate`) | Verified SHA-256 | Status |
|---|---|---|---|
| Phase 8.23 Manifest | `dataset_manifests\phase_8_23\crab_pot_manifest_v1.csv` | `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc` | Matches expected |
| Registered Checkpoint | `runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt` | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` | Matches expected |
| Staged Config | `phase_8_47_source_files\config(1).json` | `78c2a7f4c23821004b081eddfc32fefe6132a9eb8dc97d53d5839721a536aa5d` | Verified (matches Phase 8.34) |
| Staged D1 Scorer | `phase_8_47_source_files\diagnostic(5).py` | `c23fd296cd8f585dd91a9032115cfc6c62d3c4bf40dbc49cca0f07895390dd0c` | Verified (matches Phase 8.34D1) |
| Manifest Loader | `phase_8_24\loader_dry_run.py` | `c132555ea520c87d9d24827cac2fff49ca6381e3e5b0be377ef2a4f64135b767` | Verified |

---

## 2. Static Implementation Review

New isolated files created under `experiments\phase_8_47_crab_pot_manifest_val_eval\`:
- `experiments\phase_8_47_crab_pot_manifest_val_eval\config.json`
- `experiments\phase_8_47_crab_pot_manifest_val_eval\scorer.py`

### Design Verification Checklist

| Requirement | Implementation in `scorer.py` / `config.json` |
|---|---|
| **Manifest binding & hash** | `load_and_verify_manifest()` asserts `crab_pot_manifest_v1.csv` SHA-256 == `e404e08f...` and `best.pt` SHA-256 == `3af90d00...` before and after scoring. |
| **Exact 749-image validation split** | Filters `row["split_assignment"] == "validation"`, sorted by `relative_image_path`. Asserts exact population: `749` images, `955` objects, `148` empty-label images, `601` positive images. |
| **Path & integrity checks** | Verifies `is_relative_to(dataset_root)` (path-traversal guard), unique `seen_images` and `seen_labels` across all manifest rows, split disjointness, per-file `image_sha256` and `label_sha256`, JPEG `\xff\xd9` end-marker, and `len(gt_boxes) == object_count`. |
| **Original-image geometry** | Reads `(width, height)` via `Image.open(img_path)` and maps normalized YOLO `(cx, cy, bw, bh)` to continuous original-pixel `[x1, y1, x2, y2]`. |
| **Empty-label inclusion** | All `148` empty-label images are scored, tracked in `empty_images`, `empty_images_with_fp`, and `empty_fp_boxes`, and included in `image_results.csv` and `metrics.json`. |
| **Output isolation** | Writes exclusively into `experiments\phase_8_47_crab_pot_manifest_val_eval\outputs\` (`mkdir(exist_ok=False)` and `'x'` exclusive open mode) guarded by `sys.addaudithook(_audit_hook)`. |
| **Development qualification** | `config.json`, `integrity.json`, and `report.md` explicitly state `evaluation_role: "development_validation_only"` and `independent_acceptance: false` (516/749 images overlap legacy training per Phase 8.30). |

---

## 3. Matching and Metric Specification

- **Prediction ordering:** Ultralytics post-NMS boxes (`conf=0.01`, `iou=0.45`, `imgsz=512`, `batch=1`, `half=false`, `augment=false`, `device="cuda:0"`) are sorted by `(-conf, orig_idx)` so confidence ties preserve deterministic prediction order.
- **One-to-one greedy matching:** For each `(conf_thresh, iou_cut)` in `[0.05, 0.10, 0.15, 0.25] × [0.50, 0.75]`:
  - Filter predictions with `conf >= conf_thresh`.
  - For each prediction in descending confidence order, evaluate `box_iou(pbox, gt_boxes[k])` over unmatched GT indices `k`.
  - Select `max(candidates, key=lambda item: (item[0], -item[1]))` — **highest IoU wins, with lowest original GT index `k` as the tie-break** — and accept if `best_iou >= iou_cut`.
- **Reported metrics:** `TP`, `FP`, `FN`, `Precision = TP/(TP+FP)`, `Recall = TP/(TP+FN)`, `F1 = 2PR/(P+R)`, image-level outcomes (`images_with_detections`, `images_without_detections`, `empty_images_with_fp`, `empty_fp_boxes`, `positive_images_with_detections`, `positive_images_missed`), and object size buckets (`small`: area `< 1024` px², `medium`: `1024 <= area < 9216` px², `large`: `area >= 9216` px²).

---

## 4. Safety Review

- **Static implementation only:** Neither `scorer.py` nor any other Python/YOLO/CUDA/test command was executed.
- **Historical artifact protection:** `phase_8_34d1_crab_pot_threshold_localization/`, `phase_8_47_source_files/`, `crab_pot_manifest_v1.csv`, `best.pt`, and `D:\SIH_26057_Backup` remain untouched (hashes re-verified).
- **Runtime guardrails:** `_audit_hook` blocks network sockets, subprocesses, filesystem mutations (`os.remove`, `os.rename`, etc.), and any write outside `OUTPUT_DIR`. `YOLO_AUTOINSTALL=false` is enforced before Ultralytics import.

---

## 5. File Inventory and SHA-256 Hashes

| File | Size (bytes) | SHA-256 |
|---|---:|---|
| `experiments\phase_8_47_crab_pot_manifest_val_eval\config.json` | 1,119 | `8df988487a0470794263c415e35327562b35084fd3b1e5acbddbe5a01ab3ffe` |
| `experiments\phase_8_47_crab_pot_manifest_val_eval\scorer.py` | 23,404 | `a34be8e9cdc8f84c785ed58c0ec5aa20d9fa2e927eddafdb1721a7256492503b` |
| `docs\phase-8.47-crab-pot-manifest-val-scorer.md` | (this report) | — |

---

## 6. Final Phase 8.47 Status Report

- **Implementation status:** Complete (static files written and hash-verified).
- **Execution / runtime validation status:** **NOT EXECUTED** (by authorization scope; no accuracy or runtime results are claimed).
- **Next authorized step (when approved):** Run `.\.venv\Scripts\python.exe -B -u experiments\phase_8_47_crab_pot_manifest_val_eval\scorer.py --config experiments\phase_8_47_crab_pot_manifest_val_eval\config.json` from `D:\SIH_26057_Release_Candidate`.
