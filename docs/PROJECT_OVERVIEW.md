# Project Overview — SIH 26057

- **Project Title:** AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery
- **SIH Problem Statement:** 26057
- **Active Stable Workspace:** `D:\SIH_26057_Release_Candidate`
- **Original Development Workspace:** `G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection`
- **Verified Backup:** `D:\SIH_26057_Backup`

## Problem & Proposed Solution
Optical underwater imaging degrades rapidly in turbid or deep marine environments. Side-Scan Sonar (SSS) provides wide-swath acoustic seabed imagery, but manual review of sonar waterfalls is slow and error-prone. This project delivers a web-based inference prototype pairing two Ultralytics YOLOv8n detectors (`GhostVision Crab-Pot` and `SubPipeMiniSSS Pipeline`) with a FastAPI inference service and a React + Vite dashboard.

## System Capabilities & Limitations
- **Implemented:** Single-class Crab-Pot detection (`crab_pot_v3`, `640×640`), single-class Pipeline detection (`pipeline`, `640×640`), 15 MiB image upload validation (`PNG/JPG/JPEG/BMP/WebP`), confidence & IoU threshold sliders, interactive zoom/fit/fullscreen bounding-box viewer, side-by-side model comparison, browser-session detection history, PNG/JSON export, and CUDA-to-CPU OOM fallback.
- **Limitations:** Local prototype only; `crab_pot_v3` has `mAP@0.50 = 0.3750` / `F1@0.15 = 0.4229` on recording-disjoint `candidate_test` (`773` imgs) with high background/clutter false positives; `pipeline` baseline legacy test is temporally contaminated; Stage 2 multi-class shipwreck expansion (`AI4Shipwrecks`) is blocked pending manual DeepBlue Data download.

## Current Project Status

| Component | Status | Verified Evidence | Remaining Work |
|---|---|---|---|
| Dataset | **Completed (Stage 1)** | `crab_pot_manifest_v1.csv` (`e404e08f...`), `pipeline_manifest_v1.csv` | Acquire `AI4Shipwrecks` (Cloudflare-gated) for Stage 2 |
| Preprocessing | **Completed (Stage 1)** | YOLO conversion & manifest splits verified; `EXP-SP-02` contrast norm rejected | None required for Stage 1 inference |
| Crab-Pot Model | **Completed (Active)** | `crab_pot_v3` (`da9f1bac...`, `640×640`), `mAP50=0.3750` on `773`-img test | Additional unique survey recordings needed to exceed ~0.42 F1 |
| Pipeline Model | **Completed (Active)** | `pipeline` baseline (`410d3ab6...`, `640×640`) + isolated `pipeline_v2` (`243e2ce9...`) | Multi-survey independent Pipeline test set |
| Backend | **Completed & Verified** | FastAPI `backend/app/main.py`, `InferenceManager`, `19/19` Python tests PASS | Optional persistent DB history if required later |
| Frontend | **Redesigned & Verified** | React 19 + Vite 8, 5 pages, `oxlint` 0 errors, `vite build` PASS, `14/14` Node tests | Live Chrome interactive DOM check (`DevToolsActivePort` unavailable) |
| Model Integration | **Completed & Verified** | Live `/health`, `/models`, `/predict` verified for both models on CUDA | Keep single-active-model switching documented |
| Testing | **Verified** | `33/33` unit tests PASS + live HTTP smoke test PASS | Chrome DevTools interactive click-through |
| Documentation | **Completed** | 10 `docs/` guides + phase reports `8.47–8.72` | Keep metrics synchronized if new models are promoted |
| GitHub Release | **Prepared** | Clean inference setup, `.gitignore`, `.env.example`, `scripts/` | Verify push to `origin/main` |
