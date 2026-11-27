# Data, Models, and Evaluation Provenance

This document records the two detection models currently registered by this project and the data, training, evaluation, and inference evidence available in the repository. It distinguishes saved run records from Phase 5 evaluation results and from the older SubPipe test report.

## Scope and evidence conventions

- **Repository evidence** means a value read from source, a dataset manifest/YAML, a saved run argument file/result CSV, the model registry, or an evaluation report.
- **Phase 5 record** means an evaluation result provided from the Phase 5 work. The Phase 5 metrics below were not rerun while preparing this document.
- Saved training CSV metrics are validation metrics from the recorded Ultralytics training run. They are not test-set results.
- Where the repository does not identify an artifact, checkpoint hash, command, or split provenance, that gap is stated rather than inferred.

## Model registry

The authoritative runtime mapping is **aiml/src/inference/registry.py**.

| Model ID | Display name | Dataset | Task | Class IDs and names | Inference image size | Registered checkpoint |
|---|---|---|---|---|---:|---|
| crab_pot | GhostVision Crab-Pot Detector | GhostVision | Detection | 0: Crab-Pot | 512 | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt |
| pipeline | SubPipeMiniSSS Pipeline Detector | SubPipeMiniSSS | Detection | 0: Pipeline | 640 | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt |

The repository uses Ultralytics YOLO detection. Both run argument files identify yolov8n.pt as the base model. The registry points to the project’s trained baseline weights; it does not point to the upstream GhostVision model links listed in the dataset README or to the separate GhostVision fine-tuning run.

## GhostVision crab-pot model

### Dataset and annotations

The local source is **aiml/datasets/raw/ghostvision/**. Its README describes the Ghost Pot Side-Scan Sonar Detection Dataset, collected with consumer-grade Humminbird side-scan sonar in Delaware’s Inland Bays and Delaware Bay. The README reports **6,674 images** and describes manually annotated, axis-aligned pixel bounding boxes stored in JSON Lines (metadata.jsonl) records.

The source README identifies two annotation categories:

- Crab-Pot: high-confidence target.
- Maybe-Crab-Pot: ambiguous or low-confidence pot-like target.

The project converter, **aiml/src/convert_ghostvision_to_yolo.py**, intentionally maps only Crab-Pot to class ID 0. Maybe-Crab-Pot annotations are skipped; they are not a second model class. The processed YAML confirms the model has one class named Crab-Pot.

### Processed splits and format

The converter maps source train, valid, and test folders to processed train, val, and test. Counts below are from the current processed image and label directories; they sum to the source README’s 6,674 image count.

| Split | Images | Label files |
|---|---:|---:|
| Train | 5,721 | 5,721 |
| Validation | 555 | 555 |
| Test | 398 | 398 |

Annotations are written in YOLO normalized center format:

    class_id x_center y_center width height

The converter reads source pixel x, y, width, height boxes, clips boxes to the image boundary, drops boxes that become invalid, then normalizes coordinates by the source image width and height. Source images are copied as-is; this converter does not resize them or apply CLAHE or slant-range correction. Training uses Ultralytics image-size 512 with its configured augmentation pipeline. At inference, the manager passes imgsz=512 to Ultralytics, which handles model input resizing internally. The repository does not declare one fixed source image dimension.

The processed dataset YAML is **aiml/datasets/processed/ghostvision_yolo/data.yaml**.

### Training configuration and saved run results

The registered checkpoint belongs to the baseline run under **runs/detect/training_results/ghostvision_yolo_baseline/**. Its saved args.yaml records:

| Setting | Saved value |
|---|---|
| Base model | .\trained_models\yolov8n.pt |
| Dataset YAML | .\aiml\datasets\processed\ghostvision_yolo\data.yaml |
| Requested epochs | 50 |
| Recorded result rows | 33 (epochs 1–33) |
| Image size | 512 |
| Batch size | 2 |
| Device | 0 (CUDA device requested) |
| Patience | 10 |
| Pretrained | true |
| Optimizer | auto |
| Seed / deterministic | 0 / true |
| AMP | true |
| Mosaic / close mosaic | 1.0 / 10 epochs |

Other saved augmentation settings include horizontal flip 0.5, HSV settings, scale 0.5, translation 0.1, and the listed Ultralytics defaults in args.yaml. The record does not explain why the CSV ends at epoch 33 despite a requested 50 epochs.

results.csv is the source of the run’s per-epoch validation metrics. Its highest recorded metrics/mAP50-95(B) row is epoch 23: precision 0.52915, recall 0.42667, mAP@0.50 0.41344, and mAP@0.50:0.95 0.14338. The last recorded row, epoch 33, reports precision 0.49433, recall 0.37333, mAP@0.50 0.36245, and mAP@0.50:0.95 0.11646. These are saved training-run validation rows; neither should be described as an independently rerun test score. The CSV does not itself provide a checkpoint hash-to-row mapping.

### Phase 5 validation confidence evaluation

The following counts and metrics are from the **Phase 5 GhostVision validation evaluation record**, not from a new run in this documentation phase. The Phase 5 evaluation used 555 labelled validation images, including 502 images with at least one ground-truth object and 1,275 ground-truth boxes. Matching was class-aware at IoU ≥ 0.50. The recorded NMS IoU was 0.45.

| Confidence | Detections | TP | FP | FN | Precision | Recall | F1 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.05 | 1,306 | 701 | 605 | 574 | 0.537 | 0.550 | 0.543 |
| 0.10 | 757 | 527 | 230 | 748 | 0.696 | 0.413 | 0.519 |
| 0.15 | 456 | 339 | 117 | 936 | 0.743 | 0.266 | 0.392 |
| 0.25 | 5 | 4 | 1 | 1,271 | 0.800 | 0.003 | 0.006 |

Among these four tested thresholds, 0.05 had the highest recorded F1. The production confidence default remains **0.25**; the Phase 5 evaluation did not change it. The repository does not contain a checked-in script/report tying this sweep to a checkpoint hash, so its exact checkpoint provenance is not independently verifiable from the persisted artifacts.

## SubPipeMiniSSS pipeline model

### Dataset and conversion

The local source is **aiml/datasets/raw/subpipe/SubPipeMini2.zip**; archive_contents.txt inventories the archive. It contains a SubPipeMiniSSS tree with SSS_HF_images and SSS_LF_images data, annotation files including COCO JSON, and associated data. The inspected conversion code reads the annotated HF and LF folders and their coco_format.json files. HF and LF are retained as source labels; the repository does not document expansions of those abbreviations here.

**aiml/src/convert_subpipe_to_yolo.py** reads source PBM imagery and COCO image/annotation records. It converts each image to single-channel grayscale PNG (L) and maps COCO pixel [x, y, width, height] boxes to normalized YOLO center coordinates. Both HF and LF images use the single class ID 0, named Pipeline. The converter uses the COCO record’s width and height; the project does not specify one universal source image dimension.

The split is assigned from an MD5 hash of each filename: under 80 to train, 80–89 to validation, and 90–99 to test. Matching source filenames receive matching splits, but the split is filename-based rather than documented as survey-sequence or geographic separation. Counts in the processed directories are:

| Split | Images | Label files |
|---|---:|---:|
| Train | 1,594 | 1,594 |
| Validation | 179 | 179 |
| Test | 185 | 185 |

The processed YAML is **aiml/datasets/processed/subpipe_yolo/data.yaml**. It declares nc: 1 and names: ['Pipeline'].

### Training configuration and saved run results

The run under **runs/detect/runs/detect/subpipe_pipeline_baseline/** is the baseline associated by the registry with pipeline.

| Setting | Saved value |
|---|---|
| Base model | yolov8n.pt |
| Dataset YAML | .\aiml\datasets\processed\subpipe_yolo\data.yaml |
| Epochs | 30 |
| Image size | 640 |
| Batch size | 1 |
| Device | 0 (CUDA device requested) |
| Patience | 8 |
| Pretrained | true |
| Optimizer | auto |
| Seed / deterministic | 0 / true |
| AMP | true |
| Mosaic / close mosaic | 1.0 / 10 epochs |

The saved results.csv has 30 validation rows. Its highest recorded mAP@0.50:0.95 row is epoch 29: precision 0.99825, recall 0.93548, mAP@0.50 0.99054, and mAP@0.50:0.95 0.76462. The final epoch 30 row reports precision 0.99905, recall 0.93548, mAP@0.50 0.98266, and mAP@0.50:0.95 0.76096. These are training-run validation metrics, not test metrics.

### Phase 5 validation evaluation

The following results are from the **Phase 5 validation evaluation record**, not from a new run in this documentation phase:

- Validation images: 179.
- Images with annotations: 121.
- Ground-truth Pipeline boxes: 124.
- Predictions at confidence 0.25: 124.
- True positives: 116; false positives: 8; false negatives: 8.
- Precision: 0.935; recall: 0.935; F1: 0.935.

These values are validation results and must not be conflated with the historical test report below. The Phase 5 result record is not accompanied in the repository by a reproducible evaluation command or checkpoint hash.

### Historical test report and provenance limitation

**aiml/outputs/evaluation/subpipe_test_results.txt** records a historical SubPipeMini2 test evaluation with 185 images and 129 instances. It reports precision 0.992, recall 0.992, mAP@0.50 0.995, and mAP@0.50:0.95 0.748, along with per-image timing and an NVIDIA RTX 3050 Laptop GPU (4 GB VRAM).

The report labels the model YOLOv8n and image size 640, but does not include the checkpoint path, checkpoint hash, or a reproducible evaluation command. Therefore these historical test metrics **cannot be conclusively attributed to the currently registered pipeline checkpoint**. The report itself also calls the results preliminary and identifies split leakage and cross-scene generalization as areas requiring investigation.

## Inference architecture

**aiml/src/inference/registry.py**, **manager.py**, and **detection.py** implement the shared runtime used by both models.

    Request with model ID, image, confidence and IoU
                         |
                         v
                 Central registry
                         |
                         v
                 Inference manager
                         |
             +-----------+-----------+
             |                       |
         model active?               |
             | no                    | yes
             v                       v
    unload prior model        run Ultralytics
    and clear cache           with imgsz/conf/iou
             |
             v
    load and validate
    checkpoint/classes
             +-----------+-----------+
                         |
                         v
     Detection objects with class and pixel xyxy
                         |
                         v
                    API response

- **On-demand loading and switching:** the manager loads the requested registry entry and keeps one active model. Switching unloads the previous model, collects garbage, and attempts to clear the CUDA cache.
- **Checkpoint and class validation:** loading checks that the configured checkpoint exists and that its class names match the registry.
- **Device selection:** the manager selects CUDA when PyTorch reports it available; otherwise it selects CPU. Training args.yaml files record device 0. The inference code’s CPU fallback is implementation behavior; training arguments do not establish CPU training.
- **CUDA out-of-memory handling:** CUDA OOM during model loading retries on CPU. CUDA OOM during prediction unloads/reloads that model on CPU and retries once. Other errors are propagated.
- **Per-request settings:** prediction receives the model-specific imgsz, confidence threshold, and NMS IoU threshold. Manager defaults are confidence 0.25 and IoU 0.45; callers can supply validated values from 0 to 1.
- **Output:** each shared Detection contains class_id, class_name, confidence, and pixel-space x1, y1, x2, y2. Detection objects are sorted by confidence. The API adds response-level identifiers and detection IDs.
- **Compatibility wrapper:** **aiml/src/inference/predict.py** retains SonarPipelineDetector for older pipeline-only callers and delegates to the same manager.

## Registered checkpoint provenance

The following metadata was read from the current registered files. SHA-256 was calculated read-only during this audit; the checkpoint files were not opened for modification, copied, or relocated.

| Model ID | Checkpoint | Bytes | SHA-256 |
|---|---|---:|---|
| crab_pot | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt | 6,486,570 | 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68 |
| pipeline | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt | 6,462,890 | 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2 |

Both SHA-256 values were rechecked against the checkpoint files after writing this table and match exactly. The registry path and run directory identify the checkpoints’ intended dataset/class pairing; hashes provide file identity for future comparisons.

## Evidence gaps and inconsistencies

1. **GhostVision source README license conflict:** the README front matter declares cc-by-sa-4.0, while its prose later says “GPL license.” This audit does not resolve the dataset’s applicable license; confirm it with the dataset publisher before redistribution.
2. **GhostVision run length:** saved arguments request 50 epochs, but the CSV contains 33 rows. The run record does not explain why it stopped.
3. **Evaluation checkpoint linkage:** the Phase 5 validation records and historical SubPipe test report do not include hashes or reproducible commands. Their scores are reported with their stated split and provenance, not asserted as independently verified scores for the current checkpoint.
4. **SubPipe split leakage/generalization:** filename hashing gives stable image-level splits, not a documented sequence- or geography-level holdout. The historical test report itself warns that leakage and generalization need further investigation.
5. **Reproduction environment:** the recorded training arguments point to local relative paths and do not fully capture a portable software environment. The repository dependency snapshot and Google Drive project location also require environment-specific setup.

## Primary repository evidence

- **aiml/src/inference/registry.py**
- **aiml/src/inference/manager.py**
- **aiml/src/inference/detection.py**
- **aiml/src/inference/predict.py**
- **aiml/src/convert_ghostvision_to_yolo.py**
- **aiml/src/convert_subpipe_to_yolo.py**
- **aiml/datasets/raw/ghostvision/README.md** and split metadata.jsonl files
- **aiml/datasets/raw/subpipe/README.md** (empty), SubPipeMini2.zip, and archive_contents.txt
- **aiml/datasets/processed/ghostvision_yolo/data.yaml**
- **aiml/datasets/processed/subpipe_yolo/data.yaml**
- **runs/detect/training_results/ghostvision_yolo_baseline/args.yaml** and results.csv
- **runs/detect/runs/detect/subpipe_pipeline_baseline/args.yaml** and results.csv
- **aiml/outputs/evaluation/subpipe_test_results.txt**
- Phase 5 validation evaluation records supplied for this documentation task

## Related documentation

- [Project overview](../README.md)
- [Backend API and frontend integration](api-and-frontend.md)
- [Reproducibility and testing](reproducibility-and-testing.md)
- [Demonstration and technical viva guide](demo-and-viva-guide.md)
- [Future model extensibility](future-model-extensibility.md)



