# Phase 8.29D - Pipeline direct inference

2026-12-08T11:14:28.222920+05:30

Registry: aiml/src/inference/registry.py. Model ID pipeline, class 0 Pipeline, YOLOv8n, 640 input, confidence 0.25 and NMS IoU 0.45.

Checkpoint: D:\SIH_26057_Release_Candidate\runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt

SHA-256: 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2 (also matches backup training output).

Fixture: D:\SIH_26057_Release_Candidate\test_inputs\pipeline_positive\HF_1693569397.779.png

SHA-256: 15f017c1472754409341805965f5850c866998232c1a7b4a1dfec4b92ee01b95

Native dimensions (width x height): 5000 x 500.

Manifest: D:\SIH_26057_Release_Candidate\dataset_manifests\phase_8_23\pipeline_manifest_v1.csv

Legacy validation fixture; assigned to development train in Phase 8.23. Image and label bytes match both manifest and original validation files. Label SHA-256: 84fd3c6cab5b683ac848fd20c1e674f440425c7df09e2153c08353aaac15a597. No independent acceptance or accuracy evaluation.

Interpreter: D:\SIH_26057_Release_Candidate\.venv\Scripts\python.exe. Used the previously approved release-local interpreter. The sibling Release_Candidate.venv path is absent. PowerShell piped the inline Python driver to this interpreter with -B -u -.

Exact inference invocation within that process:

```python
from ultralytics import YOLO
model = YOLO('D:\\SIH_26057_Release_Candidate\\runs\\detect\\runs\\detect\\subpipe_pipeline_baseline\\weights\\best.pt')
model.predict(**{'source': 'D:\\SIH_26057_Release_Candidate\\test_inputs\\pipeline_positive\\HF_1693569397.779.png', 'imgsz': 640, 'conf': 0.25, 'iou': 0.45, 'device': 'cuda:0', 'project': 'C:\\Users\\megha\\AppData\\Local\\Packages\\openai.codex_2p2nqsd0c76g0\\AC\\#!sandbox.{1223b0a7-10b5-43e2-9620-0fe820b8228d}\\Temp\\phase829d_o3pda0y3', 'name': 'predict', 'verbose': False, 'save': False, 'save_txt': False, 'save_crop': False})
```

Results (xyxy coordinates in original-image pixels):

```json
{
  "status": "completed",
  "device": "cuda:0",
  "torch": "2.11.0+cu128",
  "ultralytics": "8.4.198",
  "predict_wall_seconds": 2.594227299996419,
  "stage_ms_per_image": {
    "preprocess": 27.84830000018701,
    "inference": 10.68910000321921,
    "postprocess": 15.791799996804912
  },
  "detection_count": 1,
  "detections": [
    {
      "class_id": 0,
      "class_name": "Pipeline",
      "confidence": 0.780388355255127,
      "xyxy": [
        3452.69775390625,
        7.36553955078125,
        4034.293212890625,
        498.52197265625
      ]
    }
  ],
  "error": null
}
```

Wall time covers the first predict call, including predictor setup and synchronization, excluding checkpoint construction. Stage times are Ultralytics measurements.

Pre/post SHA-256 values matched for both checkpoint copies, fixture and backup images and labels, and manifest. No training, source edits, dataset writes, checkpoint writes, service operations or configuration changes were performed. The temporary output directory was supplied per call with prediction saving disabled. The only project output was this report.
