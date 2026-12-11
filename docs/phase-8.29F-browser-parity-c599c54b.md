# Phase 8.29F — Browser rendering parity

**8 December 2026 · PASS for both fixtures.** Windows Google Chrome completed both predictions through the existing React Sonar Analysis page. Each result matched the Phase 8.29E API response at the precision displayed by the frontend.

## Runtime and evidence

At 11:37:09 IST the frontend at http://localhost:5173/ and backend endpoints http://127.0.0.1:8000/health and /models returned HTTP 200. Both models were available. Chrome showed the API connected. The listener's current executable lineage remains unresolved. Historical listener PID 19892 and parent PID 7300 do not establish current ownership or the in-memory checkpoint digest.

Both submissions used confidence 0.25 and NMS IoU 0.45. Model identity was checked in the analysis selector and completed prediction panel. The sidebar independently reports backend load status and briefly lagged behind model changes. Both requests progressed from “Running inference…” to completed results without a prediction error. Earlier headless browser attempts did not produce results. The observations below came from the interactive Chrome page. The HTTP statuses and full-precision payload values below come from Phase 8.29E. A fresh raw network response was not captured for the two browser submissions.

## Fixture identity

Paths below are relative to D:\SIH_26057_Release_Candidate. Both fixture hashes were checked against the corresponding Phase 8.29C or 8.29D direct evidence and Phase 8.29E. Both are legacy validation fixtures. Their newer assignments are recorded to avoid treating them as independent samples.

| Model ID | Exact fixture | SHA-256 | Original dimensions | Phase 8.23 assignment |
|---|---|---|---|---|
| crab_pot | test_inputs/crab_pot/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg | 160d8915de1a8b5a5eeab4774cbf35ddd3177ced09ace3188196c4c87d418809 | 640 × 640 | reserved |
| pipeline | test_inputs/pipeline_positive/HF_1693569397.779.png | 15f017c1472754409341805965f5850c866998232c1a7b4a1dfec4b92ee01b95 | 5000 × 500 | train |

## API and browser comparison

| Detector and inference size | Phase 8.29E API | Observed browser result | Verdict |
|---|---|---|---|
| GhostVision Crab-Pot, 512 | HTTP 200, empty detection list | GhostVision Crab-Pot Detector, 0 DETECTIONS, no detection rows or box labels. “No detections for this image at the selected confidence and IoU thresholds.” CUDA inference displayed as 560.59 ms. | PASS |
| SubPipeMiniSSS Pipeline, 640 | HTTP 200, one Pipeline, class ID 0, DET-01, confidence 0.7803584337234497 | One cyan box labelled Pipeline · 78.0%. One table row, DET-01, Pipeline, 78.0%. CUDA inference displayed as 512.61 ms. | PASS |

The Pipeline API reported original-image pixel corners (3452.705322265625, 7.368326187133789, 4034.29931640625, 498.5191345214844). The browser table showed (3452.7, 7.4, 4034.3, 498.5). Every coordinate equals its API value rounded to one decimal place. Confidence equals 78.03584337234497% rounded to one decimal place. The Crab-Pot empty result has no class, confidence or coordinates to compare.

## Visual scaling check

The Pipeline image has a 10:1 aspect ratio. In the inspected Chrome screenshot the sonar strip occupied approximately x=293–728 and y=272–316, about 435 × 44 screen pixels. The cyan outline was at approximately x=594–644, from near the top of the strip to its bottom. The text badge extended above the outline.

Dividing the API x coordinates by 5000 and y coordinates by 500 places its horizontal edges at 69.0541% and 80.6860% of the image width, and its vertical edges at 1.4737% and 99.7038% of the height. Projecting those edges onto the observed strip gives approximately x=593.4–644.0 and y=272.6–315.9. The visible outline corresponds to that region on the sonar strip. The surrounding panel has vertical padding. Screen edges are visual readings and do not establish subpixel equality. No tolerance or pixel-level IoU was assumed.

## Scope and preservation

Technical rendering parity passed at the displayed precision on these two fixtures. The earlier Pipeline direct-to-API comparison had IoU 0.9999650410 and confidence difference −0.0000299215. That upstream difference is separate from the browser's rounding. Model accuracy and independent acceptance were **NOT EVALUATED**.

Only the existing browser workflow was exercised for predictions. No training, source edits, dataset or checkpoint modifications, service configuration changes, or service restarts occurred. The sole project file written during this phase was this report.

Local comparison records in docs: phase-8.29C-crab-pot-direct-82332154d18e.md, phase-8.29D-pipeline-direct-51db8c360291.md, and phase-8.29E-fastapi-parity-2cdf5f2021f4.md.
