# Phase 8.30 — Release readiness and evidence consolidation

8 December 2026 · SIH 26057 · Local artifact audit

## Executive summary

Both trained YOLOv8n detectors survive intact in the release and backup. The saved experiments demonstrate that the React and FastAPI integration handled an empty prediction and a positive prediction on two specific legacy validation images. The Pipeline box differed slightly between direct and API inference and matched the browser at displayed precision. Neither detector has a qualified independent acceptance set. Production readiness and achievement of the 80% precision, recall and mAP50 targets remain unestablished.

## Architecture and checkpoint evidence

The React Sonar Analysis selector sends a model ID, image, confidence and IoU through multipart POST /predict. FastAPI also exposes GET /health and /models. The shared inference manager selects the registered model, predicts using its configured input size, and returns class, confidence and xyxy corners in original-image pixels. React uses the response image size for percentage-based overlay placement and a request sequence to guard state updates.

The following relative checkpoint paths exist under both D:\SIH_26057_Release_Candidate and D:\SIH_26057_Backup. All four files were freshly hashed. Each pair matched its Phase 8.26 identity.

| Registered ID, class 0, input | Relative best checkpoint | SHA-256 |
|---|---|---|
| crab_pot · Crab-Pot · 512 | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt | 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68 |
| pipeline · Pipeline · 640 | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt | 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2 |

## Dataset and independent test-set status

The backup holds YOLO image/label pairs under aiml/datasets/processed/ghostvision_yolo and subpipe_yolo. Each has legacy train, val and test directories. Phase 8.26 recorded legacy test populations of 398 Crab-Pot images / 567 objects and 185 Pipeline images / 129 objects. Phase 8.23 reassigns rows across those legacy directories. All seven entries in its SHA256SUMS.txt matched current files. The following image/object counts were recomputed from both CSVs; their checksums establish manifest integrity. Individual dataset bytes and label quality were not exhaustively re-audited.

| Detector | Train | Validation | Candidate test | Excluded or reserved |
|---|---:|---:|---:|---|
| Crab-Pot | 3,529 / 4,864 | 749 / 955 | 773 / 1,024 | Reserved 1,623 / 2,467 |
| Pipeline | 1,351 / 1,025 | 437 / 266 | None | Guard 120 / 0; late reserve 50 / 28 |

**Crab-Pot.** Of the new validation and candidate-test assignments, 516/749 and 699/773 respectively belonged to the registered model's legacy training population. Recording grouping cannot undo this exposure. Rec14 spans the historical train/test boundary (48/74 images). Recording aliases, incomplete survey metadata and the reported Baycove missing source annotation require review. The candidate is unqualified for existing-checkpoint acceptance.

**Pipeline.** The historical split used filename buckets. Prior audits found same-band training frames within two seconds of every legacy test frame (85 HF, 100 LF). The 60-second development guard still left 243 validation images flagged for visual similarity. These are review candidates, not 243 confirmed duplicates. Of the 437 new validation images, 340 belonged to legacy training. Survey/pass independence remains unverified across both bands. Qualified independent test images: zero.

## Verified milestone history and integration readiness

The evidence below was cross-checked across the saved 8.29C/D direct outputs, 8.29E API payloads and 8.29F Windows Chrome observations. These records exist locally for all four phases. Phase 8.30 made no live requests. Both fixture hashes were freshly confirmed. All three layers used confidence 0.25 and NMS IoU 0.45.

| Fixture under test_inputs/ | SHA-256 | Direct → FastAPI → Chrome |
|---|---|---|
| crab_pot/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg · 640 × 640 · now reserved | 160d8915de1a8b5a5eeab4774cbf35ddd3177ced09ace3188196c4c87d418809 | 0 → HTTP 200, 0 → 0 and explicit empty-result message |
| pipeline_positive/HF_1693569397.779.png · 5000 × 500 · now train | 15f017c1472754409341805965f5850c866998232c1a7b4a1dfec4b92ee01b95 | 1 Pipeline → HTTP 200, 1 Pipeline → 1 labelled box, 78.0% |

Pipeline direct confidence was 0.780388355255127 and API confidence was 0.7803584337234497. API minus direct was −0.0000299215. The direct box was approximately (3452.698, 7.366, 4034.293, 498.522); API corners were (3452.705322265625, 7.368326187133789, 4034.29931640625, 498.5191345214844). Box IoU was 0.9999650410. Exact equality failed; count and class agreed. Chrome showed (3452.7, 7.4, 4034.3, 498.5), with the outline in the expected position on the 10:1 strip. Both requests finished without UI errors. The browser comparison used the saved 8.29E payloads; no separate same-request raw capture or subpixel overlay measurement was preserved. Phase 8.26 records three ground-truth boxes for the empty-output Crab-Pot fixture. Rendering an empty response correctly does not demonstrate successful object detection.

## Historically reported performance and development work

| Legacy validation, selected epoch | Precision | Recall | mAP50 | mAP50–95 |
|---|---:|---:|---:|---:|
| Crab-Pot, 23 | .52915 | .42667 | .41344 | .14338 |
| Pipeline, 29 | .99825 | .93548 | .99054 | .76462 |

Phase 8.26 matched embedded validation metrics to unique CSV rows. This audit confirmed the backup CSVs contain 33 and 30 rows respectively and the adjacent args specify 512 and 640. No metric was independently reproduced. Contemporaneous dataset hashes were unavailable. The historical Crab-Pot test PR plot reported mAP50 .312; the Pipeline test report gave P/R/mAP50/mAP50–95 of .992/.992/.995/.748. Those test artifacts lack a verified checkpoint-and-split hash pair. Their scores cannot establish field performance.

Phase 8.24 reported successful manifest-aware loader construction with isolated label caches; unchanged launchers still select legacy data. Phase 8.25 used a generic initializer for a separate Crab-Pot experiment. One epoch completed before interruption during epoch 2. Final validation did not run. The telemetry event remains unattributed and training remains paused. The registered checkpoints above remain the baselines.

## Risk register and unresolved evidence

| Risk | Consequence | Required evidence or control |
|---|---|---|
| Recording exposure and survey leakage | Inflated or uninterpretable acceptance scores | Group-level acquisition provenance, training exposure ledger and near-duplicate review |
| Incomplete or ambiguous annotations | Errors in recall and localization estimates | Review Baycove against source and adjudicate flagged labels and negatives |
| Runtime listener lineage | Disk hashes alone cannot attest loaded weights | Historically reported global Python listener PID 19892 with release-venv parent 7300; verify executable, working directory and loaded digest in a separately approved session |
| Limited integration coverage | Two fixtures cover ordinary empty/positive outputs only | Preserve same-request payload and rendering evidence for wider cases, including selection changes and errors |
| Unfinished development run | Epoch-one scores cannot support a deployment or training decision | Preserve run and resolve approval separately |

## Remaining work and recommended next phase

Prioritize **read-only qualification of candidate recording and survey groups**. Produce a provenance ledger for each detector, including acquisition IDs, legacy training exposure, image/label hashes, negative images, unresolved labels and similarity review decisions. Keep paired HF/LF observations of a pass together. Require documented group separation and zero known overlap with the exact checkpoint's training population before designating any acceptance set. If current material cannot satisfy those conditions, identify the new recordings required. Freeze qualified assignments and evaluation rules before any separately approved scoring. Then assess class-specific precision, recall, mAP50 and mAP50–95, with breakdowns for Crab-Pot object size and Pipeline band. Retraining requires a separate decision.

## Evidence references and verification limits

- **Verified from files this phase:** both registered weight pairs, both fixture hashes, the seven Phase 8.23 checksum entries, row/object and exposure counts, source wiring, and the consistency of the C–F records.
- **Historical, without rerun:** training and evaluation results, temporal and visual-similarity scans, manifest-loader dry run, browser observations and experimental interruption.
- **Unresolved:** listener lineage, fine numerical drift, missing survey/pass linkage, label review and historical test attribution.
- **Not evaluated:** current service availability, representative accuracy, independent acceptance and production readiness.

Primary source files inspected: aiml/src/inference/registry.py and manager.py, backend/app/main.py, frontend/src/pages/SonarAnalysis.jsx, both baseline backup args.yaml and results.csv, both Phase 8.23 manifest CSVs and their checksum index. All paths beginning docs/ refer to the release workspace. Additional evidence read: docs/phase-8.24-manifest-loader-dry-run.md, docs/phase-8.25-preflight-report.md, docs/phase-8.26-original-project-evidence-audit-20261208-4e27.md, and the following integration records.

- docs/phase-8.29C-crab-pot-direct-82332154d18e.md
- docs/phase-8.29D-pipeline-direct-51db8c360291.md
- docs/phase-8.29E-fastapi-parity-2cdf5f2021f4.md
- docs/phase-8.29F-browser-parity-c599c54b.md

The docs inventory contained no standalone Phase 8.22 report. Later manifests and surviving reports support the split findings. No G: access, network request, training, inference, evaluation, service action, Git operation, dependency change or existing-file modification occurred. This report is the sole new file.