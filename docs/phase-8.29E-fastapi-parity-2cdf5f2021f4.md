# Phase 8.29E - FastAPI prediction parity

2026-12-08T11:25:15.827810+05:30

Port 8000 is tested via IPv4 loopback. Netstat exposed no matching row, CIM listener inspection was unavailable and the prior reported PID 19892 was not visible. Current ownership and the relationship of the previously reported global Python worker to parent 7300 remain unresolved. Local hashes establish file identity; the server does not attest its loaded digest.

GET /health, HTTP 200

```json
{
  "status": "ok",
  "backend_ready": true,
  "model_manager_ready": true,
  "model_loaded": true,
  "active_model_id": "pipeline",
  "device": "cuda",
  "available_model_count": 2,
  "registered_model_count": 2,
  "models": [
    {
      "model_id": "crab_pot",
      "model_name": "GhostVision Crab-Pot Detector",
      "dataset": "GhostVision",
      "task": "detect",
      "class_names": [
        "Crab-Pot"
      ],
      "image_size": 512,
      "checkpoint_available": true
    },
    {
      "model_id": "pipeline",
      "model_name": "SubPipeMiniSSS Pipeline Detector",
      "dataset": "SubPipeMiniSSS",
      "task": "detect",
      "class_names": [
        "Pipeline"
      ],
      "image_size": 640,
      "checkpoint_available": true
    }
  ]
}
```


GET /models, HTTP 200

```json
{
  "models": [
    {
      "model_id": "crab_pot",
      "model_name": "GhostVision Crab-Pot Detector",
      "dataset": "GhostVision",
      "task": "detect",
      "class_names": [
        "Crab-Pot"
      ],
      "image_size": 512,
      "checkpoint_available": true
    },
    {
      "model_id": "pipeline",
      "model_name": "SubPipeMiniSSS Pipeline Detector",
      "dataset": "SubPipeMiniSSS",
      "task": "detect",
      "class_names": [
        "Pipeline"
      ],
      "image_size": 640,
      "checkpoint_available": true
    }
  ]
}
```


## Crab-Pot

Direct reference: phase-8.29C-crab-pot-direct-82332154d18e.md. Registered input size 512. Class 0 = Crab-Pot.

Checkpoint: D:\SIH_26057_Release_Candidate\runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt

SHA-256: 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68

Fixture: D:\SIH_26057_Release_Candidate\test_inputs\crab_pot\Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg

SHA-256: 160d8915de1a8b5a5eeab4774cbf35ddd3177ced09ace3188196c4c87d418809. Original dimensions 640 x 640. Verified manifest crab_pot_manifest_v1.csv, row images/val/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg. Legacy validation; Phase 8.23 assignment reserved. The exact bytes hashed were sent in the file field.

POST /predict, multipart/form-data, file=Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg (image/jpeg), fields={"model_id": "crab_pot", "confidence_threshold": "0.25", "iou_threshold": "0.45"}

HTTP 200. Full response payload:

```json
{"success":true,"model_id":"crab_pot","model_name":"GhostVision Crab-Pot Detector","filename":"Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg","image_size":{"width":640,"height":640},"inference_time_ms":547.11,"device":"cuda","detections":[]}
```

Direct/API counts: 0/0. Direct device cuda:0; API device cuda. API manager prediction time 547.11 ms. Direct model stage 13.931299996329471 ms. These clocks cover different work.
Both outputs are empty. Per-detection class, score, coordinates and IoU do not apply.
**PASS** under exact numeric equality; no tolerance applied.

## Pipeline

Direct reference: phase-8.29D-pipeline-direct-51db8c360291.md. Registered input size 640. Class 0 = Pipeline.

Checkpoint: D:\SIH_26057_Release_Candidate\runs\detect\runs\detect\subpipe_pipeline_baseline\weights\best.pt

SHA-256: 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2

Fixture: D:\SIH_26057_Release_Candidate\test_inputs\pipeline_positive\HF_1693569397.779.png

SHA-256: 15f017c1472754409341805965f5850c866998232c1a7b4a1dfec4b92ee01b95. Original dimensions 5000 x 500. Verified manifest pipeline_manifest_v1.csv, row images/val/HF_1693569397.779.png. Legacy validation; Phase 8.23 assignment train. The exact bytes hashed were sent in the file field.

POST /predict, multipart/form-data, file=HF_1693569397.779.png (image/png), fields={"model_id": "pipeline", "confidence_threshold": "0.25", "iou_threshold": "0.45"}

HTTP 200. Full response payload:

```json
{"success":true,"model_id":"pipeline","model_name":"SubPipeMiniSSS Pipeline Detector","filename":"HF_1693569397.779.png","image_size":{"width":5000,"height":500},"inference_time_ms":355.63,"device":"cuda","detections":[{"id":"DET-01","class_id":0,"class_name":"Pipeline","confidence":0.7803584337234497,"bbox":{"x1":3452.705322265625,"y1":7.368326187133789,"x2":4034.29931640625,"y2":498.5191345214844}}]}
```

Direct and API counts: 1/1. Both returned class 0, Pipeline. The single box in each response gives an unambiguous pair. Both use original-image pixel xyxy. Direct confidence 0.780388355255127; API confidence 0.7803584337234497; API minus direct -0.0000299215316772.

Direct box: [3452.69775390625, 7.36553955078125, 4034.293212890625, 498.52197265625]. API box: [3452.705322265625, 7.368326187133789, 4034.29931640625, 498.5191345214844]. Coordinate differences (API minus direct, px): [0.007568359375, 0.0027866363525390625, 0.006103515625, -0.002838134765625]. Intersection over union: 0.999965041005118. No resizing is needed for this comparison. The full-precision values differ before any UI rounding. The cause of the differences is unverified.

Direct model stage 10.6891 ms on cuda:0. API manager prediction time 355.63 ms on cuda. No API error. A local reporting step initially looked up the wrong timing key; the completed payload was compared offline without a second submission.

**FAIL under exact numeric equality.** Count and class agree. No alternate acceptance tolerance was applied.

## Disposition

```json
{
  "crab_pot": "PASS",
  "pipeline": "FAIL (exact numeric equality)"
}
```

The comparison concerns API transport and prediction consistency on these two fixtures. Model accuracy and independent acceptance: NOT EVALUATED. No training, checkpoint changes, source edits, dataset changes, service restarts or browser tests were performed. Post-check of all recorded weight, fixture, label and manifest digests: True
