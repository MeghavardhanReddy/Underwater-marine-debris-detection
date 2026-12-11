# Dataset and Preprocessing Documentation

## Raw vs. Processed Datasets
- **GhostVision (`Crab-Pot`):** Source Roboflow-exported YOLO dataset (`640×640` tiles, `4.43×` offline Roboflow augmentation multiplicity in `train`, `2.95×` in `val`, `4.63×` in `candidate_test`). Processed into `aiml/datasets/processed/ghostvision_yolo` (`6,674` legacy images, `9,310` boxes, `1,548` empty files). Phase 8.23 created recording-disjoint `dataset_manifests/phase_8_23/crab_pot_manifest_v1.csv` (`e404e08f...`).
- **SubPipeMiniSSS (`Pipeline`):** Side-scan sonar waterfall tiles (`LF` and `HF` bands). Phase 8.57/8.58 created `pipeline_manifest_v1.csv` with a 120-image temporal guard separating `train`/`val` from `50` `reserved_late` frames.

## Preprocessing Confirmed in Source Code
- **Dataset Conversion:** `aiml/src/convert_ghostvision_to_yolo.py` and `aiml/src/convert_subpipe_to_yolo.py` convert raw annotations to YOLO normalized `[class_id, cx, cy, w, h]` format.
- **Training Augmentation:** Standard Ultralytics online mosaic (`1.0`, `close_mosaic=10`), `fliplr=0.5`, scale/translate/HSV jitter. Extra online `degrees=15.0, flipud=0.5` (`EXP-GV-02`) and dataset deduplication (`EXP-GV-01`) degraded `candidate_test` and were rejected.
- **Inference Preprocessing:** Ultralytics letterbox resize to `imgsz=640` and `[0, 1]` normalization. **No CLAHE or contrast normalization is applied in production inference** (`EXP-SP-02` in Phase 8.71 showed CLAHE/Gamma/Percentile degraded validation `mAP@0.50` and cut small-object recall).
- **Teammate Inference Separation:** Running the FastAPI + React app requires **only** the two `.pt` checkpoints — no raw or processed datasets are needed.
