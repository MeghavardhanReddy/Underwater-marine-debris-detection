# Phase 8.21 — Leakage-resistant split design

**Decision.** Crab-Pot supports a candidate holdout of **773 images and 1,024 objects**, disjoint by recovered recording key and by the near-duplicate screen defined below. Physical survey independence remains unverified. Pipeline has **zero images currently qualified for an independent test set**. Its filename-based split interleaves training and test observations within seconds, and its two frequency bands frequently observe the same instant.

These are in-memory assignments. The existing split directories and labels remain the baseline. Counts use the existing processed YOLO boxes. Source evidence comes from `D:\SIH_26057_Backup\aiml\datasets`. The baseline audit is [Phase 8.20](phase-8.20-model-performance-audit.md), including checkpoint and dataset digests.

## Crab-Pot

### Recovering and grouping recordings

1. Join each raw GhostVision split's `metadata.jsonl` filename to the same-stem processed label in `processed/ghostvision_yolo/labels/{train,val,test}`. Raw `valid` corresponds to processed `val`.
2. Match a case-insensitive leading `^Rec(\d+)_` and use the integer as the grouping key. There are 21 numeric identifiers, 1 through 21. IDs 1–9 each have padded and unpadded forms. This conservatively merges possible aliases. Port/starboard views, sensor-depth variants, frame numbers and Roboflow suffixes do not create separate recordings. The earlier audit counted literal spellings; its group counts are therefore different.
3. **Rec14** has 48 legacy train images and 74 legacy test images. Its 122 images include 104 positives and 225 boxes. Keep all 122 together. Numeric IDs 8 and 9 also have legacy test images, so literal prefix comparisons alone are insufficient.
4. For every retained image, compute a 64-bit difference hash from a 9 × 8 Lanczos grayscale thumbnail using horizontal comparisons. Link two recording IDs if any image pair has Hamming distance ≤3. Keep each connected component intact. One component contains **1, 2, 5, 6, 10, 12, 13, 16, 18**; the remaining 12 IDs are singletons. This conservative rule can merge different recordings with similar backgrounds. A recording-only pilot left six train/test candidate pairs and one train/validation pair, which motivated this additional constraint.
5. Assign whole components. In test-then-validation order, consider subsets of one through five available components; minimize the sum of squared deviations from 15% of the eligible totals for images, positive images and boxes, with lexicographic tie-breaking. Assign the remainder to train. No prediction or test accuracy was used to select groups.

| Candidate assignment | Numeric recording IDs | Images | Positive | Empty | Objects |
|---|---|---:|---:|---:|---:|
| Train | 1, 2, 4, 5, 6, 8, 10, 12, 13, 15, 16, 17, 18, 19 | 3,529 | 2,741 | 788 | 4,864 |
| Validation | 7, 9, 21 | 749 | 601 | 148 | 955 |
| Test | 3, 11, 14, 20 | 773 | 586 | 187 | 1,024 |
| Reserved pending provenance | No leading recording ID | 1,623 | 1,198 | 425 | 2,467 |
| **Total** | | **6,674** | **5,126** | **1,548** | **9,310** |

The eligible population divides roughly 70/15/15. Positive-frame prevalence is 77.7% in train, 80.2% in validation and 75.8% in test. Only four recording keys contribute test evidence; report per-recording outcomes and uncertainty. The 1,623 reserved images include all legacy validation images. They cover Contact (555), BC (459), Baycove (391), TI (200), MC (15) and BB (3). These families may represent distinct domains or derived views of retained recordings. Their exclusion limits coverage. Do not assign them even to training until their relationships to prospective test recordings are resolved.

**Independence judgment.** The proposed partitions share zero retained numeric recording IDs or cross-partition hash pairs at the stated cutoff, by construction. Neither the filename key nor this screen verifies geography, repeated passes over the same target, or transformed duplicates missed by the thumbnail. The registered checkpoint was trained using legacy train images, including Rec14. This holdout is unsuitable as an unseen test of that checkpoint or a model initialized from it. A newly trained model needs clean initialization and verified training provenance.

### Missing source annotation

The backup's raw `ghostvision/train/metadata.jsonl` gives `baycove_14_18_png_jpg.rf.a8597350d6f591fef0d4c52c710afaac.jpg` one Crab-Pot box at pixel xywh **[463, 619, 17.5, 14.5]**. The image is 640 × 640, the box ends at (480.5, 633.5), and its paired processed TXT is **0 bytes**. The converter's boundary clipping does not explain the omission. Its existing-pair skip could preserve a stale label, but the initiating cause is unknown.

Two other files share the pre-Roboflow stem. The suffix beginning `acae3bfd` has one different source box and one processed box; `e0ec4aba` has no source or processed box. Identify the full filename when reviewing the mismatch. The Baycove family stays reserved. A subsequently approved, verified correction would add one positive image and one box to that reserve only.

## Pipeline

### What the metadata establishes

The HF and LF COCO records under `processed/subpipe_annotated/{SSS_HF_images,SSS_LF_images}/coco_format.json` provide timestamp-like source filenames and image attributes. The inspected records supply no verified survey or pass key. The saved archive listing mentions `EstimatedState.csv` and `config.yaml`; their names alone cannot identify track geometry or revisit boundaries. There are 903 HF and 1,055 LF images, with **902 timestamps present in both bands**. Assign both bands using one survey/pass or time-block rule.

| Legacy split | HF images / positives / objects | LF images / positives / objects |
|---|---:|---:|
| Train | 735 / 456 / 480 | 859 / 561 / 586 |
| Validation | 83 / 54 / 55 | 96 / 67 / 69 |
| Test | 85 / 56 / 58 | 100 / 68 / 71 |

For every legacy test image, the nearest timestamp in legacy train was calculated within its own band. **HF: 85/85 within five seconds; LF: 100/100.** In both bands the minimum, median and maximum distances were approximately **0.99, 1.00 and 2.00 seconds**. This confirms temporal interleaving even before considering cross-band companions.

The pooled timestamps form an early cluster ending at 1693570229.000 and a late cluster beginning at 1693573348.860, separated by **3,119.86 seconds**. Early HF/LF counts are 898/1,010 images and 589/702 objects. Late HF/LF counts are only 5/45 images and 4/24 objects. A gap in acquisition does not prove a change of pass or survey. The late cluster is also too sparse in HF for a persuasive band-specific test.

### Proposed assignments and their permitted uses

**Independent acceptance design.** Treat all current observations as one unresolved survey group. If used for training, this gives HF **903 images / 593 objects** and LF **1,055 / 726**. Verified independent validation and test each currently have **0 images / 0 objects** in both bands. Reserve separate, documented surveys for validation and final test before training for acceptance. Keep both bands, repeated passes of the same physical segment, adjacent tracks with overlapping coverage, and derivatives on one side. If only independent passes from one survey can be documented, report the narrower within-survey claim.

**Within-survey development alternative.** The following chronological pilot gives usable train/validation counts while new surveys are sought. Use it instead of allocating all current data to training if an internal diagnostic is required. Times are numeric filename timestamps; all allocations use the same cutoffs in HF and LF.

| Pilot assignment | Timestamp rule | HF images / positives / objects | LF images / positives / objects |
|---|---|---:|---:|
| Train | t < 1693569900 | 670 / 478 / 505 | 681 / 490 / 520 |
| Excluded guard | 1693569900 ≤ t < 1693569960 | 60 / 0 / 0 | 60 / 0 / 0 |
| Internal validation | 1693569960 ≤ t < 1693571000 | 168 / 84 / 84 | 269 / 182 / 182 |
| Reserved late cluster | t ≥ 1693571000 | 5 / 4 / 4 | 45 / 24 / 24 |
| Independent test | No eligible survey | 0 / 0 / 0 | 0 / 0 / 0 |

The pilot has **1,351 training images / 1,025 objects**, **437 validation images / 266 objects**, and **zero independent test images**. Its 60-second guard is illustrative. All 120 guard images are empty, and HF validation prevalence falls to 50% versus 71% in training. Report per-band precision, recall, localization and false positives per empty frame. Keep the boundary fixed for this diagnostic.

**Pilot similarity check.** Despite the time guard, 243 of 437 validation images had a training match at Hamming distance ≤3, yielding 93,998 coarse candidate pairs across the bands. This can reflect repeated sonar texture as well as scene overlap. The pilot therefore supports temporal debugging only. Establish an exclusion distance using actual track geometry, sonar footprint, displacement and manual review of candidate pairs before asserting pass independence. Do not select a gap by optimizing validation scores.

## Recommended next implementation phase

1. Build a versioned manifest in a separately approved experiment area. Record original path, content and label hashes, source split, normalized recording ID or survey/pass ID, band, timestamp, linked duplicate component, proposed split and exclusion reason. Preserve the baseline directories.
2. For Crab-Pot, verify recording aliases against acquisition records, inspect cross-record thumbnail candidates at full resolution, map Contact and Baycove derivatives, and adjudicate the specific missing box against its exact source image. Recompute counts after any approved change. If reliable survey keys cannot be recovered, publish only the recording-key-disjoint claim.
3. For Pipeline, obtain accessible navigation records and independent labeled surveys with both bands and negative frames. Map timestamps to trajectories, group repeated coverage of the same seabed, and lock whole validation and test surveys before model selection. Report the available group count, band coverage and class prevalence before setting target proportions.
4. Validate one-to-one image/label membership, zero group overlap, zero confirmed duplicate overlap, cross-band co-assignment and exclusion buffers. Compare against this report's counts. Check each candidate's training lineage against the new test manifest. Freeze the manifest digest before any future training or final scoring.

**Scope.** Only this design report was created. No manifest, split directory, label correction, configuration change or model run was produced.
