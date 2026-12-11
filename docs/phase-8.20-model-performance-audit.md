# Phase 8.20 · Model performance audit

7 December 2026 · SIH 26057 · Windows release candidate

**Decision.** Establish a recording-independent baseline before increasing model capacity. Crab-Pot has a documented missing training target and weak historical localization. Pipeline already has strong historical scores, but every test image has a same-band training neighbour within five seconds. Neither detector has a freshly reproduced, independent test result meeting the three 0.80 targets. The two tasks should continue to have separate models, thresholds, and scorecards.

## Verified dataset inventory

Release root: `D:\SIH_26057_Release_Candidate`. Backup root: `D:\SIH_26057_Backup`. Paths below are relative to the explicitly identified root. The measured datasets are in the **backup**.

| Dataset YAML under the backup | Class map | Split entries |
|---|---|---|
| `aiml/datasets/processed/ghostvision_yolo/data.yaml` | 0 = Crab-Pot | `images/train`, `images/val`, `images/test` |
| `aiml/datasets/processed/subpipe_yolo/data.yaml` | 0 = Pipeline | Same three relative entries |

Both YAML files declare one class. Their absolute `path` values start with `G:/My Drive/Projects_LPU/SIH_26057_Underwater_Detection/` and end in their respective processed dataset directories. The audit resolved the relative entries under D: and never followed the G: paths. Future runs need a separately approved, run-local dataset definition.

| Dataset | Split | Images | Labels | Empty labels | Images with boxes | Class-0 instances |
|---|---|---:|---:|---:|---:|---:|
| Crab-Pot | Train | 5,721 | 5,721 | 1,431 | 4,290 | 7,468 |
| Crab-Pot | Validation | 555 | 555 | 53 | 502 | 1,275 |
| Crab-Pot | Test | 398 | 398 | 64 | 334 | 567 |
| Pipeline | Train | 1,594 | 1,594 | 577 | 1,017 | 1,066 |
| Pipeline | Validation | 179 | 179 | 58 | 121 | 124 |
| Pipeline | Test | 185 | 185 | 61 | 124 | 129 |

**Snapshot identity.** SHA-256 over all sorted relative image and label paths, each encoded as UTF-8 POSIX path, tab, lowercase file SHA-256, newline. Includes image and TXT label files under the two split trees. YAML and cache files are excluded.

| Dataset | Snapshot SHA-256 |
|---|---|
| Crab-Pot | `ace0e63c3191c91b817f4feda0c2a26172f5292746fb0ba807b8fbd1e7bcd214` |
| Pipeline | `fdcf7db96030e4800f5dc7afec2d6407379a6f108deba7f15ea56501cc3c201f` |

## Label quality and object scale

Across all six splits, every image had its same-stem TXT and every TXT had an image. The scan found zero duplicate image stems within a split, malformed or non-finite rows, unexpected classes, zero/negative extents, numerically identical repeated boxes within a label, or box corners outside the image by more than 0.000001 in normalized coordinates. These checks establish structural integrity. They cannot detect a plausible box around the wrong object, two slightly different boxes around one object, or an omitted target.

**Confirmed Crab-Pot discrepancy.** The training image `baycove_14_18_png_jpg.rf.a8597350d6f591fef0d4c52c710afaac.jpg` has one raw Crab-Pot box at pixel xywh `[463, 619, 17.5, 14.5]` within its 640 × 640 frame. Its processed label is empty. This accounts for the split-level difference of one between 7,469 raw training objects and 7,468 processed rows. Why it was omitted is unknown. The converter can skip existing pairs, so rerunning it would not by itself establish a correction. The raw JSONL category lists contained only Crab-Pot in this snapshot despite the README and converter describing Maybe-Crab-Pot. Preserve genuinely empty negatives and review suspicious empties against source images before any authorized correction.

| Dataset and resize | Native box width × height, P10 / median / P90 (px) | After aspect-preserving resize, P10 / median / P90 (px) | Boxes with shorter side <8 input px |
|---|---|---|---:|
| Crab-Pot, 512 | 16.5 × 14.7 / 38.5 × 38.7 / 85.0 × 87.1 | 13.2 × 11.7 / 30.8 × 30.9 / 68.0 × 69.7 | 313 / 9,310 (3.4%) |
| Pipeline, 640 | 188.0 × 266.4 / 264.0 × 494.0 / 511.0 × 499.0 | 39.9 × 49.3 / 57.2 × 63.9 / 70.7 × 127.5 | 0 / 1,319 |

Width and height percentiles are marginal percentiles across all labeled instances. The estimate multiplies both dimensions by input size divided by the longer image edge, before augmentation. Crab-Pot has a small-object tail, but the majority of its labels are larger. Stratify failures before assuming that resolution alone will fix recall. For a 5000 × 500 Pipeline frame the unpadded content at 640 is about 640 × 64. Full-frame localization and band-specific performance deserve review even when the target is large.

## Split leakage and provenance

Crab-Pot conversion preserves the upstream train/valid/test folders. Pipeline conversion assigns original COCO filenames via MD5 modulo 100, with buckets 0–79 for train, 80–89 for validation and 90–99 for test. HF and LF identifiers are preserved in the output names. The corresponding backup scripts are `aiml/src/convert_ghostvision_to_yolo.py`, `convert_subpipe_to_yolo.py`, `convert_subpipe_to_yolo_resume.py`, and `extract_subpipe_annotated.py` in the same directory.

There were **zero cross-split byte-identical image hash groups** in either dataset. Stripping the Roboflow `.rf.` suffix also exposed zero shared stems across splits. For a similarity screen, every image was converted to grayscale, resized to 9 × 8 with Lanczos, and encoded by its 64 horizontal intensity comparisons. Each image in the second split was compared against every image in the first. Counts below use a nearest Hamming distance of three bits or less. This coarse signature can match similar sonar backgrounds and miss transformed copies.

| First → second split | Crab-Pot similarity candidates | Pipeline similarity candidates | Pipeline images within 5 seconds of a same-band image in first split |
|---|---:|---:|---:|
| Train → validation | 110 / 555 | 178 / 179 | 179 / 179 |
| Train → test | 0 / 398 | 185 / 185 | 185 / 185 |
| Validation → test | 0 / 398 | 174 / 185 | 96 / 185 |

**Crab-Pot.** Leading `Rec<number>_` tokens identify 27 distinct recording identifiers in training and four in test. `Rec14` occurs in both. Validation has no names matching that pattern, so absence of a token cannot establish scene independence. In particular, contact crops can lack a recoverable recording ID in the filename. A manual comparison of the 110 candidates and mapping crops to source survey/track is still needed.

**Pipeline.** For example, training `HF_1693569220.750` and test `HF_1693569227.750` have identical coarse hashes. The full same-band nearest-timestamp scan above provides stronger evidence of interleaving than hashing alone. The figures establish temporal proximity, not proof that every neighbouring frame depicts the same pipe segment. A filename holdout is available. An independent survey holdout has yet to be demonstrated.

## Registered checkpoints, runs and historical metrics

Runtime mapping was checked in release `aiml/src/inference/registry.py`. Each release file below had the same SHA-256 as the corresponding backup file. No model was loaded.

| Detector | Registered path under release | SHA-256 |
|---|---|---|
| Crab-Pot | `runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt` | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` |
| Pipeline | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |

Both run directories contain `args.yaml` and per-epoch `results.csv` alongside `weights/`. Architecture and initialization below are taken from the run records. The backup's `yolov8n.pt` and `trained_models/yolov8n.pt` both hash to `f59b3d833e2ff32e194b5bb8e08d211dc7c5bdf144b90d2c8412c47ccfc83b36`. Their recorded basenames agree with the runs. The historic launches did not record the initialization file digest.

| Saved setting | Crab-Pot baseline | Pipeline baseline |
|---|---|---|
| Detector / initialization | YOLOv8n, pretrained, local trained_models/yolov8n.pt | YOLOv8n, pretrained, yolov8n.pt |
| Input / batch | 512 / 2 | 640 / 1 |
| Epochs requested / CSV rows / patience | 50 / 33 / 10 | 30 / 30 / 8 |
| Device / workers / AMP | 0 / 2 / true | 0 / 2 / true |
| Optimizer / configured lr0 | auto / 0.01 | auto / 0.01 |
| Seed / deterministic | 0 / true | 0 / true |

Both configurations record mosaic 1.0, close_mosaic 10, horizontal flip 0.5, vertical flip 0, degrees 0, translate 0.1, scale 0.5, mixup 0, HSV h/s/v 0.015/0.7/0.4 and rect false. The actual optimizer selected by auto and effective learning rate need a runtime log. The Crab-Pot CSV ends ten epochs after its peak, consistent with patience, but the termination cause is unconfirmed.

| Evidence and split | Precision | Recall | mAP50 | mAP50–95 |
|---|---:|---:|---:|---:|
| Crab-Pot baseline validation, highest mAP50–95 row, epoch 23 | .52915 | .42667 | .41344 | .14338 |
| Separate backup Crab-Pot fine-tune, peak validation row, epoch 3 of 13 | .52978 | .37025 | .38399 | .13236 |
| Pipeline baseline validation, peak row, epoch 29 | .99825 | .93548 | .99054 | .76462 |
| Pipeline historical test report, 185 images / 129 instances | .992 | .992 | .995 | .748 |

**Reproducibility status.** The validation numbers can be recovered from the CSVs. The CSV rows do not cryptographically identify the epoch stored in each checkpoint. The Pipeline test counts match today's data, but the report lacks a checkpoint digest, dataset digest and complete evaluation command. No independently reproducible Crab-Pot test AP was established. No fresh model metrics were measured.

Release `docs/data-models-and-evaluation.md` records a separate Phase 5 Crab-Pot validation sweep. At confidence .05 it reports P .537 and R .550. At .25 it reports P .800 and R .003. Pipeline Phase 5 validation reports P/R .935/.935. These historical operating points lack a hash-bound evaluation record. Picking a threshold for precision alone would fail the recall objective.

**Other evidence located.** Release `aiml/outputs/evaluation/subpipe_test_results.txt` contains the historical test report. Backup `aiml/` contains `train_ghostvision_mosaic_05.py`, `train_recording_aware.py`, `train_sonar_augmentation.py`, `evaluate_baseline.py`, and `evaluate_model.py`. The evaluation scripts target Crab-Pot validation with different checkpoints. The recording-aware script references an alternate D: dataset and output location. Finding the script does not prove those splits were used for the registered baseline. No standalone trainer launch script for the registered Pipeline run was established. Backup run `runs/detect/runs/detect/ghostvision_finetune_from_best` has best-weight digest `c614d937f082e51ded11d73339cd3aa765fd4411ab297d763059dc9e54a7e770`; it is distinct from the registered baseline. Backup `runs/detect/train` also contains a 100-row all-zero peak-metric run. Its relevance to these detectors is unverified.

## Prioritized experiments and acceptance protocol

**1. Establish evaluation integrity first.** Preserve the existing splits for historical comparison. In a separately authorized experiment workspace, create versioned group assignments with pairwise-disjoint source recordings, both sonar bands and adjacent frames kept together. For Pipeline, prefer entire independent surveys or passes. If only one survey exists, use contiguous track sections with a temporal/spatial exclusion buffer justified by observed scene persistence. Mark this as within-survey validation and obtain a separate survey for external acceptance. For Crab-Pot, recover crop-to-recording relationships and review candidate duplicates. Keep unresolved related families together or exclude them from the independence benchmark. Avoid splitting after tiling or augmenting. A current checkpoint may already have seen images placed in a newly designed holdout. Evaluate it only on verified unseen groups or label the comparison as diagnostic. For a new grouped benchmark, retrain controls from a clean generic initialization.

**2. Crab-Pot first experiment.** In an isolated run, compare YOLOv8n at 512 and 640 on identical grouped data with the same generic pretrained weight hash, physical batch 1, seed, optimizer, augmentation, effective batch and 50-epoch budget, patience 10. Start with an AMP memory smoke test at 512 and repeat at 640. Keep any approved label correction identical in both arms. Hypothesis: 640 improves recall for small targets and box localization. Compare validation AP50–95, recall by box size, and false positives per negative frame. If recall rises but localization stalls, inspect offset/tightness on missed and low-IoU boxes. Next test mosaic 0.5 versus 1.0 alone. Consider overlapping tiles only after measuring context loss, edge truncation and inference cost; merge tile predictions in original image coordinates. A simple continuation from the existing best has already yielded weaker historical validation AP.

**3. Pipeline first experiment.** First measure a leakage-controlled YOLOv8n reference at 640, batch 1, AMP, 30 epochs, patience 8 from generic initialization. Use the same group manifest for all comparisons. Report HF and LF separately, including empty frames. Keep full-frame context. If grouped validation P/R are strong but AP50–95 lags, compare full-frame input at 640 versus 768 with all other factors fixed, subject to the memory check. Inspect box boundaries in native coordinates and errors by band and along-track position. Consider a context-preserving crop experiment only if native-frame review supports it. A drop after grouping is evidence about the benchmark and must not be hidden by returning to the interleaved split.

**4. Hardware budget.** Live GPU query identified an RTX 3050 Laptop GPU, 4,096 MiB total, 3,832 MiB free at one snapshot, driver 621.24. User reports 16 GB system RAM. Free VRAM varies with display use. Start one detector at a time, batch 1, AMP, workers 0 initially on Windows, RAM caching off. Profile peak allocated/reserved memory and epoch time including validation; verify a complete train/validation cycle before a long run. Increase workers to 1–2 only if I/O limits throughput. Record gradient accumulation/effective batch and optimizer so comparison arms remain interpretable. If memory is insufficient at batch 1, revert to the last measured input size or smaller architecture. No peak training-memory measurements or portability guarantees are available from this audit.

**5. External model candidates.** The GhostVision publisher lists GV-YOLO12, GV-YOLO26 and GV-RF-DETR trained for this dataset family. The YOLO12 file listing includes safetensors and ONNX. Its compatibility with the current Ultralytics training loader has not been established. Treat ONNX as an inference comparator and verify architecture, loader, label map, license and exact revision before any authorized download or fine-tuning. Confirm upstream training-group membership before using any publisher model on the proposed holdout. Unknown exposure disqualifies it as evidence of independent accuracy there. Prefer a completely separate survey for that comparison. For a controlled architecture experiment, YOLO11n is a plausible generic pretrained challenger. YOLO11s has 9.4M parameters versus 2.6M for 11n; try it only after a measured batch-1 memory check. COCO benchmark rankings do not establish sonar improvement. Sources: [publisher collection](https://huggingface.co/collections/PINGEcosystem/ghostvision), [YOLO12 model card](https://huggingface.co/PINGEcosystem/gv-yolo12), [published files](https://huggingface.co/PINGEcosystem/gv-yolo12/tree/main), [Ultralytics model comparison](https://docs.ultralytics.com/models/yolo11).

**6. Acceptance.** Use validation alone for architecture, resize, augmentation, epoch and operating threshold. Predeclare class-aware detection matching at IoU .50 for operating-point P/R, fix NMS separately, and compute AP from a confidence sweep, with mAP50–95 over IoU .50 to .95. Save the PR curve, size/band strata, per-group results, FP/image on negatives and failure examples. Repeat promising validation experiments across seeds and estimate uncertainty by resampling independent recordings when sufficient groups exist. Freeze one candidate and one operating threshold per detector before the final test. Require P ≥ .80 and R ≥ .80 simultaneously at that threshold and mAP50 ≥ .80 on the same held-out population. Compare AP50–95 against the matched baseline. Report confidence intervals and group counts, including inconclusive results when independent groups are scarce. Record software versions, exact command, hashes of input weights, selected weights and dataset/manifest, split, seed, resize, thresholds, NMS and raw predictions. Keep release settings untouched until a separate promotion decision.

**Scope.** All measurements above used read-only inspection, image decoding, hash calculations and text records. No model training, inference, package installation, weight download or dataset repair was performed.
