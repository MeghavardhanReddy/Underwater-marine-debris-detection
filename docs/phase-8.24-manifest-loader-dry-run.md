# Phase 8.24 — Manifest-aware dataset loader dry run

**PASS.** Ultralytics 8.4.198 built the four requested detection datasets using the Phase 8.23 split assignments. Exact membership, source labels, empty negatives, content hashes and one two-image batch per split passed. The result qualifies the inputs for controlled development training through a manifest-aware entry point. GPU training and model performance remain untested.

## Effective loader records

| Detector | Split | Images | Annotated | Empty | Objects | Sample batch N × C × H × W |
|---|---|---:|---:|---:|---:|---|
| Crab-Pot | Train | 3,529 | 2,741 | 788 | 4,864 | 2 × 3 × 512 × 512 |
| Crab-Pot | Validation | 749 | 601 | 148 | 955 | 2 × 3 × 544 × 544 |
| Pipeline | Train | 1,351 | 968 | 383 | 1,025 | 2 × 3 × 640 × 640 |
| Pipeline | Validation | 437 | 266 | 171 | 266 | 2 × 3 × 96 × 672 |

Counts come from the constructed datasets before augmentation. Empty-label frames had present TXT files, zero class rows and zero-row box arrays. They remained available for sampling. The validation batch shapes reflect rectangular stride padding.

## Existing workflow and adapter

Both saved baseline args.yaml files select legacy dataset YAMLs. The backup's Crab-Pot/sonar training scripts call the Ultralytics trainer; one points to the original G: YAML. It was inspected as text only. For Pipeline, the baseline run configuration was located; a dedicated Pipeline training script was not identified in the backup AIML script search. Both use the detection loader. DetectionTrainer.build_dataset calls build_yolo_dataset. The installed image resolver accepts directories, explicit image paths and newline-delimited image lists. It has no parser for the Phase 8.23 CSV columns or assignment semantics.

The phase-local adapter verified the Phase 8.23 checksum index and selected rows by exact train or validation assignment. Absolute image lists resolved under the two D: backup dataset roots went directly into the installed build_yolo_dataset with the class map, fraction 1.0, native train/val modes, image sizes 512/640, and rectangular validation. YOLO derived its companion label paths from the existing images/labels tree. The adapter verified those paths against every manifest row. No dataset copies, new YAML or rewritten path lists were needed.

For every loaded record the adapter verified its image and label SHA-256, class 0, normalized xywh representation and exact float32 agreement between all source and loader coordinates. Loaded paths matched the selected set and cardinality exactly. Each set was disjoint from every other assignment for its detector. Native indexing, transforms and collation completed for a two-image sample from each dataset without calling a model.

## Excluded assignments

| Detector and assignment | Manifest images | Manifest objects | Images loaded into train or validation |
|---|---:|---:|---:|
| Crab-Pot candidate test | 773 | 1,024 | 0 |
| Crab-Pot reserved | 1,623 | 2,467 | 0 |
| Pipeline 60-second guard | 120 | 0 | 0 |
| Pipeline reserved late cluster | 50 | 28 | 0 |

The Crab-Pot candidate contains 699 legacy training images and has unverified survey independence. Pipeline is development only. The 243 visual-similarity candidates identified in Phase 8.23 remain relevant even though path isolation passed.

## HF/LF reporting

| Split | Band | Images | Empty | Objects |
|---|---|---:|---:|---:|
| Train | HF | 670 | 192 | 505 |
| Train | LF | 681 | 191 | 520 |
| Validation | HF | 168 | 84 | 84 |
| Validation | LF | 269 | 87 | 182 |

Every Pipeline path joined back to a manifest band matching its filename prefix. Keep the per-image mapping for future per-band validation metrics and training input counts. Native batches do not add a custom band field. Mosaic may combine multiple source images, so a single band tag on an augmented training sample can be misleading.

## Cache safety and training readiness

Image caching was disabled. Native label scanning ordinarily writes a cache beside the first selected label directory, even with image caching off. Mixed legacy paths could therefore overwrite a legacy cache. Process-local hooks forced a fresh native scan and kept its versioned label cache in memory. A JPEG end-marker precheck rejected potential repair cases before YOLO could write a source image. The first trial omitted the in-memory cache version and stopped at construction with KeyError: version. After correcting that adapter hook, the complete rerun exited 0. The six backup label-cache hashes and all indexed Phase 8.23 artifacts passed the preservation checks.

For future controlled training, wire this exact assignment filter into the trainer's dataset-building entry point, or supply separate train/validation text lists through a new experiment YAML. In either case preserve source read-only protections and use in-memory or isolated experiment-local label caches keyed by detector, split and manifest digest. Use fresh experiment output paths. The unchanged launchers still select legacy data. Use verified clean initialization for a new Crab-Pot comparison and restrict Pipeline claims to development.

## Run and file inventory

Executed from the release root: `.\.venv\Scripts\python.exe -B -u phase_8_24/loader_dry_run.py`.

Created under `D:\SIH_26057_Release_Candidate`:

- `phase_8_24/loader_dry_run.py` — adapter and checks.
- `phase_8_24/Ultralytics/settings.json` — library-generated phase-local settings.
- `docs/phase-8.24-manifest-loader-dry-run.md` — this report.

No pre-existing project file was edited. No training, inference or checkpoint evaluation ran. Phase 8.25 was not started.
