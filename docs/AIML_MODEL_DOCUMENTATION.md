# AIML Model Documentation

Central registry: `aiml/src/inference/registry.py` (`MODEL_REGISTRY`). Inference manager: `aiml/src/inference/manager.py` (`InferenceManager`).

## Model 1: GhostVision Crab-Pot Detector (`crab_pot` / `crab_pot_v3`)
- **Dataset:** GhostVision Side-Scan Sonar (`aiml/datasets/processed/ghostvision_yolo`, `crab_pot_manifest_v1.csv`).
- **Splits (Recording-Disjoint Manifest v1):** Train `3,529` imgs (`14` recordings), Validation `749` imgs (`955` objs, `148` empty, `3` recordings), Candidate Test `773` imgs (`1,024` objs, `187` empty, `4` recordings).
- **Architecture:** Ultralytics YOLOv8n (`nc=1`, class `0: Crab-Pot`), `imgsz=640`.
- **Training Config (`runs/phase_8_60/crab_pot_v3/args.yaml`):** `epochs=50`, `patience=15`, `batch=4`, `amp=True`, `cos_lr=True`, `close_mosaic=10`, `cls=1.0`, `seed=0`.
- **Active Checkpoint:** `runs/phase_8_60/crab_pot_v3/weights/best.pt`
- **Verified SHA-256:** `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97`
- **Verified Candidate-Test Metrics (`773` imgs):** `mAP@0.50 = 0.3750`, `mAP@0.50:0.95 = 0.1316`, `F1@0.15 = 0.4229` (`P=0.3735, R=0.4873`), `F1@0.10 = 0.4209` (`P=0.3104, R=0.6533`).
- **Limitations:** High background/clutter false-positive rate (`44.92%` empty-image FP at `conf=0.15`) and low recall on tiny targets across unseen sonar recordings.

## Model 2: SubPipeMiniSSS Pipeline Detector (`pipeline`)
- **Dataset:** SubPipeMiniSSS Side-Scan Sonar (`pipeline_manifest_v1.csv`, `1,958` total imgs: `1,351` train / `437` val / `120` temporal guard / `50` reserved-late).
- **Architecture:** Ultralytics YOLOv8n (`nc=1`, class `0: Pipeline`), `imgsz=640`.
- **Active Checkpoint:** `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt`
- **Verified SHA-256:** `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2`
- **Preserved Experimental Checkpoint (`pipeline_v2`):** `runs/phase_8_58/pipeline_v2_manifest/weights/best.pt` (`243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71`).
- **Limitations:** Legacy SubPipe test split (`mAP50=0.995`) has severe temporal frame leakage; on temporally independent `reserved_late` (`50` imgs, ~52 min later), severe dark-nadir intensity shift degrades generalization (`pipeline_v2` `reserved_late` `mAP50=0.1697`).

## Inference Procedure
`InferenceManager` loads one checkpoint at a time on `cuda` (with automatic reload/retry on `cpu` if CUDA OOM occurs), runs `model.predict(source=..., conf=..., iou=..., imgsz=640)`, and returns normalized `Detection` records (`class_id`, `class_name`, `confidence`, `bbox`).
