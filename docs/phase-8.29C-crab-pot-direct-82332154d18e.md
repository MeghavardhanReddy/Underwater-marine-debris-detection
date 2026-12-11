# Phase 8.29C - GhostVision Crab-Pot direct inference

2026-12-08T11:04:55.649514+05:30

Model ID: crab_pot. Class 0: Crab-Pot. Native image: 640 x 640 pixels. Model input size: 512.

Checkpoint: D:\SIH_26057_Release_Candidate\runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt

SHA-256: 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68

Fixture: D:\SIH_26057_Release_Candidate\test_inputs\crab_pot\Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg

SHA-256: 160d8915de1a8b5a5eeab4774cbf35ddd3177ced09ace3188196c4c87d418809

Manifest: D:\SIH_26057_Release_Candidate\dataset_manifests\phase_8_23\crab_pot_manifest_v1.csv

Legacy split: val. Phase 8.23 assignment: reserved. The image and label matched the manifest and backup validation files. This fixture is for technical integration only.

Interpreter: D:\SIH_26057_Release_Candidate\.venv\Scripts\python.exe (PowerShell here-string piped to python.exe -B -u -). Used the previously approved release-local interpreter. The sibling Release_Candidate.venv path is absent.

Inference invocation (device selected by CUDA availability):

```python
YOLO(r"D:\SIH_26057_Release_Candidate\runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt").predict(source=r"D:\SIH_26057_Release_Candidate\test_inputs\crab_pot\Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg", imgsz=512, conf=0.25, iou=0.45, device=device, verbose=False, save=False, save_txt=False, save_crop=False)
```

Measured results:

```json
{
  "status": "failed",
  "error": "PermissionError: [WinError 5] Access is denied: 'G:\\\\My Drive\\\\Projects_LPU\\\\SIH_26057_Underwater_Detection\\\\runs\\\\detect\\\\predict'"
}
```

Wall time covers the first predict call including predictor setup, excluding checkpoint construction. Stage times are Ultralytics measurements. Coordinates use source-image pixels in x1, y1, x2, y2 order.

Post-run SHA-256 verification for release and backup weights, fixture and backup image/labels, and manifest: unchanged. No training, source edits, dataset writes or service operations were performed. No API, browser or Pipeline test ran.

## Final attempt

The first call encountered the legacy default output path before returning a prediction. The retry supplied a temporary project path in memory with saving disabled. The detector settings and original files were unchanged.

Executed via PowerShell stdin to D:\SIH_26057_Release_Candidate\.venv\Scripts\python.exe -B -u -

```python
from ultralytics import YOLO
model = YOLO('D:\\SIH_26057_Release_Candidate\\runs\\detect\\training_results\\ghostvision_yolo_baseline\\weights\\best.pt')
model.predict(**{'source': 'D:\\SIH_26057_Release_Candidate\\test_inputs\\crab_pot\\Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg', 'conf': 0.25, 'iou': 0.45, 'imgsz': 512, 'device': 'cuda:0', 'save': False, 'save_txt': False, 'save_crop': False, 'verbose': False, 'project': 'C:\\Users\\megha\\AppData\\Local\\Packages\\openai.codex_2p2nqsd0c76g0\\AC\\#!sandbox.{4b789b32-4f82-4fc1-93ba-892452fff14b}\\Temp', 'name': 'phase829c_no_save'})
```

```json
{
  "status": "completed",
  "device": "cuda:0",
  "torch": "2.11.0+cu128",
  "ultralytics": "8.4.198",
  "wall_seconds": 3.128195199999027,
  "ms_per_image": {
    "preprocess": 29.63849999650847,
    "inference": 13.931299996329471,
    "postprocess": 0.9213000012096018
  },
  "detection_count": 0,
  "detections": [],
  "error": null
}
```

Post-retry hashes unchanged: True
