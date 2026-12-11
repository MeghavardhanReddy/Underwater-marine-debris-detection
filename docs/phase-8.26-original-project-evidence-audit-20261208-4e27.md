# Phase 8.26 — Original project evidence audit

8 December 2026 · SIH 26057 · Release candidate

**Both original detectors were trained.** The current backend registry selects weights that match the corresponding local backup training outputs byte for byte by SHA-256. Both checkpoints carry validation metrics that uniquely identify a row in their respective training CSVs. Saved test evaluations and browser reports have weaker provenance. The next milestone is to verify the existing models end to end and qualify independent test data. Retraining either model is a separate decision.

## 1. Current evidence — checkpoint identity

| Detector and registry ID | Original training output preserved in backup | Currently configured release checkpoint | Bytes | SHA-256 of both copies |
|---|---|---|---:|---|
| GhostVision YOLOv8n, `crab_pot`, class 0 Crab-Pot, 512 px | `D:\SIH_26057_Backup\runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt` | `D:\SIH_26057_Release_Candidate\runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt` | 6,486,570 | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` |
| SubPipeMiniSSS YOLOv8n, `pipeline`, class 0 Pipeline, 640 px | `D:\SIH_26057_Backup\runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt` | `D:\SIH_26057_Release_Candidate\runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt` | 6,462,890 | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |

The configured paths come from `aiml/src/inference/registry.py`. Architecture and input size agree with the saved run settings. The backend constructs the shared inference manager. The additional backup `D:\SIH_26057_Backup\trained_models\ghostvision_best_epoch33_backup.pt` is identical to the registered Crab-Pot best. Its filename refers to the backup at epoch 33 and does not establish the selected epoch. The untouched G: copy was outside the audit. Registry configuration establishes which file a request selects, independent of whether a server is running.

## 2. Historical training reconstructed from files

Each baseline run directory above contains `args.yaml` and `results.csv` alongside `weights`. The backup also has best/last weights, training batches and results plots. No baseline console training log was identified in those run directories.

| Saved run setting | Crab-Pot | Pipeline |
|---|---|---|
| Pretrained initializer as recorded | `trained_models/yolov8n.pt` | `yolov8n.pt` |
| Data beneath backup `aiml/datasets/processed` | `ghostvision_yolo/data.yaml` | `subpipe_yolo/data.yaml` |
| Requested epochs / recorded epochs / patience | 50 / 33 / 10 | 30 / 30 / 8 |
| Input / batch | 512 / 2 | 640 / 1 |
| Device / workers / AMP | 0 / 2 / enabled | 0 / 2 / enabled |
| Optimizer / configured initial LR | auto / 0.01 | auto / 0.01 |
| Seed / deterministic / mosaic | 0 / enabled / 1.0 | 0 / enabled / 1.0 |
| Best-supported epoch / embedded checkpoint date (IST) | 23 / 3 Nov 2026 | 29 / 5 Nov 2026 |

Both checkpoints record Ultralytics 8.4.198. The local generic initializer hashes to `f59b3d833e2ff32e194b5bb8e08d211dc7c5bdf144b90d2c8412c47ccfc83b36`. The historic arguments record initializer paths without a launch-time digest. Pipeline reached its requested final epoch. Crab-Pot ended ten recorded epochs after its peak, consistent with the configured patience. The termination reason is unconfirmed.

**Additional completed training work.** For each row, the metrics are the highest mAP50–95 validation row, in P / R / mAP50 / mAP50–95 order. Each run has a CSV and weights. Results from the recording-aware split concern a different validation population.

| Run | Recorded / peak epoch | Validation metrics | Lineage or changed condition |
|---|---:|---|---|
| `ghostvision_finetune_from_best` | 13 / 3 | .52978 / .37025 / .38399 / .13236 | Baseline Crab-Pot best as initializer, 20 epochs requested, 512, batch 2, original data. Backup run under `runs/detect/runs/detect`. |
| `ghostvision_mosaic_05_v1` | 22 / 12 | .49211 / .36549 / .33541 / .11180 | Generic initialization, original dataset path, mosaic .5. |
| `ghostvision_recording_aware_v1` | 22 / 12 | .16285 / .37311 / .16943 / .06454 | Generic initialization, local recording-aware dataset YAML, mosaic 1. |
| `sonar_augmentation_v1` | 29 / 19 | .20296 / .36321 / .19497 / .06820 | Same recording-aware YAML, mosaic .5 and rotation 2 degrees. |

The last three run directories are under `D:\SIH_26057_Underwater_Detection\training_results`. Each requested 50 epochs at 512, batch 2. Their best-weight SHA-256 values in table order are `1b57a5253bbc9b74e6e8b862aa5ac9fbdc1593108b859cd86501941f0473e292`, `e758c202902d33bb5645365a1195a037b76b0c9506eeca30ee38fd05a232ed73`, and `e12be6bf0fa248903c6bce67c825f551346f36c80983e2d657fe9fd75ad49cb5`. The earlier fine-tune's best hash is recorded in the Phase 8.20 audit. The recording-aware YAML lists train and validation only. Its name alone cannot establish equivalence to the Phase 8.23 manifest. A separate backup `runs/detect/train` has a 100-row, zero-peak-metric record of uncertain relevance. No additional registered Pipeline training experiment was established.

## 3. Historical performance and strength of attribution

| Detector and evidence | Precision | Recall | mAP50 | mAP50–95 | Provenance |
|---|---:|---:|---:|---:|---|
| Crab-Pot best, legacy validation | .52915 | .42667 | .41344 | .14338 | Embedded in registered checkpoint, unique epoch 23 CSV match |
| Pipeline best, legacy validation | .99825 | .93548 | .99054 | .76462 | Embedded in registered checkpoint, unique epoch 29 CSV match |
| Crab-Pot legacy final-test directory | unavailable | unavailable | .312 | unavailable | Read directly from Crab-Pot PR curve legend. Checkpoint and split unbound. |
| Pipeline historical test report | .992 | .992 | .995 | .748 | Report names YOLOv8n, 640, 185 images and 129 instances. No exact checkpoint, manifest hash or complete command. |

**Checkpoint-to-row verification.** Static ZIP and pickle-opcode inspection of each registered file recovered four scalar detection metrics and three validation losses from its serialized `train_metrics`. All seven numbers matched exactly one CSV row per detector. No pickle was executed, weights deserialized or model evaluated. This binds the saved validation record to specific checkpoint bytes. Dataset attribution comes from the adjacent args, processed YAML and backup inventory. No contemporaneous dataset digest was found in those records. Final CSV rows were .49433 / .37333 / .36245 / .11646 at Crab-Pot epoch 33 and .99905 / .93548 / .98266 / .76096 at Pipeline epoch 30.

**Threshold-specific correctness evidence.** Phase 5, recorded in `docs/data-models-and-evaluation.md`, counted Crab-Pot TP/FP/FN on validation as 701/605/574 at confidence .05 and 4/1/1,271 at .25. The corresponding precision/recall pairs were .537/.550 and .800/.003. Intermediate .10 and .15 points are in the same document. For Pipeline at .25 the recorded counts were 116/8/8, P/R .935/.935. These are aggregate historical checks against labels. Their checkpoint hashes and per-image match records were unavailable. Pipeline's historical test file also records 10.9 ms model inference per image on an RTX 3050 Laptop GPU. This is a historical timing.

**Visual evidence locations.** Both backed-up baseline runs contain raw and normalized confusion matrices, PR/P/R/F1 curves, results plots and three validation batches with paired label and prediction images. Under `D:\SIH_26057_Backup\runs\detect\runs`, the directories `final_evaluation/ghostvision_baseline_final_test` and `detect/subpipe_pipeline_test_evaluation` both contain curves, confusion matrices and paired batch images. The Crab-Pot .312 value is printed on `BoxPR_curve.png` in the former. The Pipeline report is `aiml/outputs/evaluation/subpipe_test_results.txt` in the release. Further folders preserve baseline/fine-tune validation, threshold comparisons and labelled prediction examples. The backup's `runs/empty_test_audit/top8_predictions` has eight rendered images with filename confidences .176–.245. The local original-work tree additionally contains 12 individual prediction JPEGs under `error_analysis/baseline_individual_predictions` and evaluation directories for CLAHE, original-contact, recording-aware and sonar-augmentation comparisons. Visual outputs show that prediction/evaluation work occurred. They cannot establish an exact model hash, reproduce AP from raw detections or certify every box.

## 4. Dataset and split evidence

Both backup YAML files declare one class and relative `images/train`, `images/val`, `images/test` entries. Their stored G: roots were treated as text. For both datasets the actual local test images and YOLO labels are under `D:\SIH_26057_Backup\aiml\datasets\processed\<dataset>\images\test` and the sibling `labels\test`.

| Backup dataset | Train images / objects | Validation images / objects | Legacy test images / objects | Test label files / empty |
|---|---:|---:|---:|---:|
| ghostvision_yolo | 5,721 / 7,468 | 555 / 1,275 | 398 / 567 | 398 / 64 |
| subpipe_yolo | 1,594 / 1,066 | 179 / 124 | 185 / 129 | 185 / 61 |

Legacy test counts and exact image/label stem pairing were rechecked on D:. Train/validation counts and the earlier dataset hashes come from the Phase 8.20 scan. Crab-Pot preserved the upstream partitions. Rec14 alone crosses legacy train/test with 48 and 74 images. Numeric aliasing and missing recording IDs limit independence claims. A Baycove processed training label omitted a source box. Pipeline used filename MD5 buckets, with 85 HF and 100 LF test frames. Every test image had a same-band training neighbour within two seconds according to the later split investigation. Strong Pipeline scores therefore warrant a separate-survey test.

**Release-candidate split work.** Phase 8.23 froze hashed manifests. Crab-Pot development uses 3,529 train and 749 validation images. Its 773-image candidate test includes 699 legacy training images, with 1,623 additional images reserved. The preflight identified 516 legacy training images in the new validation split. Pipeline's development split uses 1,351 train and 437 validation images, 120 guard exclusions and 50 late-cluster reserves. Even with a 60-second guard there are 243 validation visual-similarity candidates. It has zero qualified independent test images. Phase 8.24 documented a manifest-aware loader dry run. These milestones establish reproducible development selection. Neither detector has an established independent acceptance result.

## 5. Integration and prediction parity

**Current source.** `backend/app/main.py` exposes GET /, GET /health, GET /models and POST /predict. Multipart prediction carries the file, model ID, confidence and NMS IoU. Defaults are .25 and .45. The shared manager in `aiml/src/inference/manager.py` loads one model at a time, validates its class map, passes the registered image size and request thresholds to prediction, and reads class, confidence and pixel-space xyxy boxes. The React selector in `frontend/src/pages/SonarAnalysis.jsx` uses server model IDs and checkpoint availability. It submits the selected model and image, and maps returned boxes to overlay coordinates. Backend/manager tests and frontend API, display and request-state tests exist. This audit inspected artifacts without executing the suite.

**Historical acceptance.** `FINAL_ACCEPTANCE_AUDIT.md` describes Phase 8.12 real backend predictions and Phase 8.13 browser rendering for both detectors. It reports no retained screenshot/raw-response bundle in the integration workspace. The later phase history records a stale-response issue and frontend fix, with live follow-up blocked on connectivity. Consequently there is evidence of historical integration work, but no verified same-request chain of direct YOLO output, backend JSON, rendered browser boxes and matched ground truth across both detectors. Mocked or deferred-response tests establish a different kind of correctness from actual predictions.

**Fixture provenance verified now.** All three release `test_inputs` image/label pairs match their respective backup **validation** files by SHA-256. The Crab-Pot `Contact_0_sslo…` label has three boxes, Pipeline `HF_1693569222.750` is empty, and Pipeline `HF_1693569397.779` has one box. These fixtures can exercise positive and negative integration paths. Their directory name does not confer test-set membership.

## 6. Phase 8.25 is a separate development run

Evidence directory: `D:\SIH_26057_Release_Candidate\experiments\ghostvision_yolov8n_manifest_512_phase825`. It contains the launcher, configuration, lists and cache isolation evidence, split verification, training.log, metrics.csv, checkpoint hashes and investigation reports. The generic COCO initializer at `D:\SIH_26057_Backup\trained_models\yolov8n.pt` has the generic digest in section 2. This run used the new manifest, 512, batch 1, workers 0, seed 42, patience 20 and a 100-epoch maximum. The historical Crab-Pot run used the legacy split, batch 2, workers 2 and seed 0.

One epoch completed before interruption during epoch 2. Development validation P/R/mAP50/mAP50–95 were .09838/.34031/.07872/.02888 on 749 images and 955 objects. Final best-checkpoint validation did not run. Both `run/weights/best.pt` and `run/weights/last.pt` were rehashed here and have SHA-256 `8256dd756e7740460551949e1e02d41d265ce4418049aa2ca8d75717d1f5eaad`. The baseline registry still resolves to the original trained checkpoints. Neither this single epoch nor its different validation population establishes a performance regression.

The prior review flagged an external Application Insights connection. Ownership, connection establishment and payload transmission remain unresolved. The approved startup trial had no verified observer and did not launch. The pause remains in effect. This phase conducted no telemetry or network diagnostic.

## 7. Remaining work and proposed acceptance criteria

**Recommended next phase: existing-model integration parity and holdout qualification, subject to approval.** The current evidence supports preserving both registered checkpoints and using them as the reference. It does not justify a blanket restart of training.

1. **Integration parity.** In an approved runtime, use the frozen registered hashes and verified positive/empty fixtures. Record image hash, dimensions, checkpoint hash, device, versions, preprocessing, thresholds, direct detections, API JSON and screenshot. Require identical class IDs and detection counts for the same request. Predeclare numeric tolerances, for example confidence within 0.001 and coordinates within one source pixel under the same execution settings. Validate the displayed model, box placement after scaling, and empty/error states. Require older responses to leave the newest selection, result and loading state intact. Separate agreement between layers from correctness against the label.
2. **Qualified test population.** Freeze image/label hashes and source recording, survey and pass IDs before scoring. Verify zero overlap with training exposure of the specific checkpoint, review near-duplicate pairs, include empty images, and keep paired HF/LF passes together. Exclude unresolved groups. If either detector lacks sufficient independent groups, report the gap and obtain newly documented recordings. Do not relabel development fixtures as acceptance data.
3. **Performance decision.** Only after qualification and separate approval, freeze one operating threshold per detector using development data. Archive class-aware matching rules, raw detections, TP/FP/FN, per-group counts and uncertainty. Require precision and recall each ≥80% at that same threshold and mAP50 ≥80% on the qualified holdout. Report mAP50–95, per-band or object-size errors and false positives on negatives. Decide on targeted training only after the existing checkpoints have an interpretable benchmark.

**Scope.** Fresh observations were limited to local file inventories, hashes, text/CSV and static checkpoint metadata, fixture matching and reading a stored plot. Historical scores are identified by their source. No training, inference, model evaluation, project service, Git operation, G: access or synchronization was performed. The sole audit output is this report.
