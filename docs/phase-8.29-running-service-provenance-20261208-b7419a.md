# Phase 8.29 — Running service provenance and integration parity

**Decision: BLOCKED before inference for both detectors.** On 8 December 2026 the audit received live responses on both expected URLs. The listener inspection did not yield an owning PID for either response. The exact interpreter path specified for this phase also failed the existence check. No prediction was requested.

## Stage 1 — live service identity

| Check | Backend | Frontend |
|---|---|---|
| Same-audit HTTP observation | GET http://127.0.0.1:8000/health returned HTTP 200, status ok, backend_ready and model_manager_ready true, model_loaded false, active_model_id and device null. Both registered checkpoints were reported available. | GET http://localhost:5173/ returned HTTP 200 and HTML containing /@vite/client. |
| Listener / PID | 8000 responded. Owning PID unavailable. | 5173 responded. Owning PID unavailable. |
| Executable, command line, parent, working directory | Unverified for the live service. | Unverified for the live service. |
| Release identity | BLOCKED | BLOCKED |

Read-only process and socket inspection used netstat, Get-NetTCPConnection, a filtered Get-Process query and psutil. Netstat returned no rows for either port in the audit context. The CIM query reported that access to a CIM resource was unavailable. The process query returned no matching service processes, and psutil reported “GetExtendedTcpTable failed.” Those limitations cannot establish absence of a listener. The HTTP requests used no proxy. A PID-to-response association and the host process tree remain missing.

**Interpreter discrepancy.** The literal requested path, `D:\SIH_26057_Release_Candidate.venv\Scripts\python.exe`, returned False on Test-Path. The separately documented `D:\SIH_26057_Release_Candidate\.venv\Scripts\python.exe` returned True and was used for local file inspection. Its existence does not identify the serving interpreter. The documented backend launch is from the release root with Uvicorn importing `backend.app.main:app` from `backend\app\main.py`. A root working directory can therefore be correct when the resolved module is under the release backend. Neither the serving directory nor the resolved module was established. The expected frontend root is `D:\SIH_26057_Release_Candidate\frontend`. A Vite marker alone cannot distinguish two copies of that project.

## Local artifact identity

Release root: `D:\SIH_26057_Release_Candidate`. Backup root: `D:\SIH_26057_Backup`. Each path in the checkpoint table is relative to both roots. SHA-256 was freshly calculated for both files in each pair. These checks establish local file identity only.

| Registered ID | Registry configuration | Release and backup checkpoint path | SHA-256, identical in both |
|---|---|---|---|
| crab_pot | YOLOv8n, class 0 Crab-Pot, 512 px | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt | 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68 |
| pipeline | YOLOv8n, class 0 Pipeline, 640 px | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt | 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2 |

Each fixture below matched its same-named backup validation image by SHA-256. Its accompanying label also matched the corresponding validation label. The same filenames were absent from the respective legacy train and test directories. Label counts are from Phase 8.26.

| Exact release image path | Image SHA-256 | Legacy split |
|---|---|---|
| D:\SIH_26057_Release_Candidate\test_inputs\crab_pot\Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg | 160d8915de1a8b5a5eeab4774cbf35ddd3177ced09ace3188196c4c87d418809 | GhostVision validation, 3 annotated objects |
| D:\SIH_26057_Release_Candidate\test_inputs\pipeline_positive\HF_1693569397.779.png | 15f017c1472754409341805965f5850c866998232c1a7b4a1dfec4b92ee01b95 | SubPipe validation, 1 annotated object |
| D:\SIH_26057_Release_Candidate\test_inputs\pipeline\HF_1693569222.750.png | 7042c02c693afe8374943341e593b9674226f562b6c8246cb4c0badadc9610a3 | SubPipe validation, empty label |

## Stage 2 — side-by-side disposition

| Detector | Stage 1 provenance | Direct YOLO | API POST /predict | Browser-rendered detections | End-to-end parity |
|---|---|---|---|---|---|
| GhostVision Crab-Pot | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED |
| SubPipeMiniSSS Pipeline | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED |

**Technical integration.** No class, confidence, count or box observations exist for a prediction in this phase. IoU, coordinate deltas and display-rounding differences are unmeasured. No tolerance was applied. The successful health request supplies availability evidence only.

**Model accuracy.** Unassessed. No detection was compared with ground truth.

**Acceptance readiness.** These validation fixtures support a future technical parity comparison. Their provenance does not qualify them as independent acceptance data.

The evidence needed to clear the gate is a contemporaneous, authorized mapping from both listening ports to owning processes and their launch context, sufficient to resolve the backend module and Vite root to the release workspace. The intended interpreter spelling also needs reconciliation. The audit stopped here. No image was submitted, no inference or training ran, neither service was restarted, and the only project write was this report.
