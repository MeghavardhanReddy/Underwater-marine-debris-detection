# Phase 8.27 — Existing checkpoint integration parity audit

8 December 2026 · SIH 26057 · D:\SIH_26057_Release_Candidate

**Overall status: BLOCKED for both models.** No same-image set of direct detections, HTTP response and rendered browser detections was captured. There is no observed discrepancy to classify as FAIL and no observed agreement to classify as PASS.

## Runtime observations and stop condition

There was no active managed command session. The passive terminal reader returned a Codex app tool error. No existing, usable release-workspace inference interpreter was identified. Desktop inspection found an existing Microsoft Edge window titled Marine AI, with its address bar at localhost:5173. Edge marked the tab Sleeping and exposed no dashboard contents in the inspected state. A retained tab title cannot establish a live Vite server, its workspace identity or a reachable FastAPI instance.

The required direct inference would have needed a new process in the available environment. At that point the audit stopped live testing, per the requested stop condition. No browser reload, image upload, POST /predict, health probe or server start was performed. Server availability therefore remains unknown. No error response, empty prediction or detection mismatch was observed.

## Registered baseline identity

The following values are from Phase 8.26, which hashed the release and backup files and read the registry. **A fresh Phase 8.27 hash comparison was blocked.** The paths below are relative to both D:\SIH_26057_Release_Candidate and D:\SIH_26057_Backup. In each row the former is the registered checkpoint and the latter is its historical training output.

| Registry ID | Architecture, class, input | Checkpoint path under each root | Bytes | Phase 8.26 SHA-256, equal for both copies |
|---|---|---|---:|---|
| crab_pot | YOLOv8n, 0 = Crab-Pot, 512 px | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt | 6,486,570 | 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68 |
| pipeline | YOLOv8n, 0 = Pipeline, 640 px | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt | 6,462,890 | 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2 |

Static evidence identifies aiml/src/inference/registry.py as the mapping used by the backend inference manager. No active server's loaded weight or device was verified in this phase. The partial Phase 8.25 checkpoint is outside this comparison.

## Selected same-image fixtures

Paths are relative to D:\SIH_26057_Release_Candidate. Phase 8.26 compared the image and label bytes by SHA-256 with files in the legacy backup splits. All three matched validation. The earlier report recorded the matches, without listing the individual image digests. Individual SHA-256 strings and native dimensions remain unverified in this phase. The model input sizes above are resize settings, not fixture dimensions.

| Model | Selected release image | Label provenance |
|---|---|---|
| crab_pot | test_inputs/crab_pot/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg | GhostVision legacy validation, 3 annotated boxes |
| pipeline | test_inputs/pipeline_positive/HF_1693569397.779.png | SubPipe legacy validation, 1 annotated box |
| pipeline | test_inputs/pipeline/HF_1693569222.750.png | SubPipe legacy validation, empty label |

The annotations are reference data. In particular, the empty label gives no evidence about how many boxes the model would return.

## Side-by-side results

| Model / fixture | Direct checkpoint | FastAPI POST /predict | Browser | End-to-end |
|---|---|---|---|---|
| Crab-Pot / annotated | BLOCKED — no approved existing runner | BLOCKED — no request | BLOCKED — no rendered result captured | BLOCKED |
| Pipeline / annotated | BLOCKED — same | BLOCKED — no request | BLOCKED — no rendered result captured | BLOCKED |
| Pipeline / empty label | BLOCKED — same | BLOCKED — no request | BLOCKED — no rendered result captured | BLOCKED |

The intended common settings were confidence 0.25, NMS IoU 0.45 and the per-model sizes above. There are no measured HTTP statuses, response model IDs, prediction counts, coordinates, confidence values, stale responses or inference errors. These fields are unobserved rather than zero.

## Comparison method and interpretation

A comparable record requires identical image bytes, model hash, device, preprocessing, input size, confidence and NMS settings. Use original-image pixel xyxy for direct/API boxes. For each class, match boxes one to one by maximum total IoU independent of result order, then report each IoU, signed differences in x1/y1/x2/y2 and confidence, and unmatched detections. Keep exact equality separate from values rounded for display. Browser inspection also requires the selected model, image content rectangle, scale and offsets so that screen coordinates can be translated back to source pixels. The 0.45 setting controls model suppression, not the parity decision. No parity tolerance was chosen and no differences could be computed. The stale-response UI behavior was untested.

**Technical parity:** unresolved. **Model accuracy:** unmeasured here; even identical outputs across layers would establish transport/rendering consistency only. **Independent acceptance readiness:** these are known validation fixtures, and previous project audits have not qualified an independent test set for either detector.

Prior evidence: [Phase 8.26 original project evidence audit](phase-8.26-original-project-evidence-audit-20261208-4e27.md).

The sole project write was this new report. This audit performed no training, inference, checkpoint or source writes, installations, settings changes, Git operations or telemetry investigation. No checkpoint was modified by the audit. Fresh pre/post hashes were unavailable to attest to changes by other actors.
