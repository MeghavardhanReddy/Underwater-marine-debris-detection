# Current Project Status — SIH 26057

**Active Workspace:** `D:\SIH_26057_Release_Candidate`  
**Last Updated:** 2026-12-11 (Post-Phase 8.72 AI4Shipwrecks Dataset Audit — Blocked on Official Archive Download)

---

## Stage Overview

| Stage / Workstream | Status | Evidence & Notes |
|---|---|---|
| **Stage 1: Infrastructure (FastAPI + React/Vite + Registry)** | **COMPLETED** | `27/27` unit tests PASS; live `/health`, `/models`, `/predict` (`cuda`) verified in Phases 8.52, 8.53, 8.61, 8.63. |
| **Stage 1: Crab-Pot `v3` Training & Disjoint Evaluation** | **COMPLETED** | `da9f1bac...` trained at `640`, `cls=1.0`; `candidate_test` (`773` imgs) `mAP50=0.3750`, `F1@0.15=0.4229` (`F1@0.10=0.4209`). |
| **Stage 1: `crab_pot` Registry `image_size` Alignment (`512 -> 640`)** | **COMPLETED** | `registry.py:39` & test assertions updated to `640`; `27/27` tests + live `/predict` (`cuda`) PASS (`docs/phase-8.63-registry-resolution-fix.md`). |
| **Stage 1: Deep Error Analysis (Crab-Pot `v3` & Pipeline `HF`/`LF`)** | **COMPLETED** | `phase_8_64_analysis.json` & `docs/phase-8.64-stage-1-deep-error-analysis.md` (peak F1 `0.4229` at `0.15`; `val_LF` `0.8616` vs `val_HF` `0.7826`; `late_LF` `71.43%` empty FP). |
| **Stage 1: Quality Improvement Strategy & Experiment Plan** | **COMPLETED** | `stage1_quality_diagnosis.json` & `docs/phase-8.65-stage-1-model-quality-improvement-strategy.md` (identified `4.43×` Roboflow frame multiplicity & `48.1%` late dark-nadir shift; planned `EXP-SP-01`/`EXP-GV-01`). |
| **Stage 1: `EXP-SP-01` Pipeline Half-Swath Experiment** | **COMPLETED** | `938b8a1d...` improved `val` half-swath `mAP50` (`0.8401 → 0.8933`) but failed `reserved_late` (`0.0007`, `0` TPs due to nadir-edge shift); **not promoted** (`docs/phase-8.66-pipeline-half-swath-experiment.md`). |
| **Stage 1: `EXP-GV-01` Crab-Pot Clean-Augmentation Experiment** | **COMPLETED** | `e97aac75...` trained on `797` deduplicated base frames (`1:1`, `0` dHash near-dups) degraded `candidate_test` (`mAP50` `0.3750 → 0.1444`, `F1@0.15` `0.4229 → 0.1180`); **not promoted** (`docs/phase-8.67-crab-pot-clean-augmentation-experiment.md`). |
| **Stage 1: GhostVision Hard-Negative & Annotation Audit (Phase 8.68)** | **COMPLETED** | Audited `96` empty frames (`49` A confirmed bg, `18` B suspected missed across `7` base frames, `29` C ambiguous), `167` unique `candidate_test` base frames (`F1@0.15 = 0.4218` vs official `0.4229`, `0` train overlap), `49` hard-neg candidates (`17` train-eligible), `1,362` error-taxonomy entries (`docs/phase-8.68-ghostvision-hard-negative-annotation-audit.md`). |
| **Stage 1: `EXP-GV-02` Orientation Robustness Experiment (Phase 8.69)** | **COMPLETED** | `83949afa...` (`degrees=15.0, flipud=0.5, fliplr=0.5`) degraded `candidate_test` (`mAP50` `0.3750 → 0.2242`, `F1@0.15` `0.4229 → 0.0371`, `unique_base` `0.2362` / `0.0331`); **not promoted** (`docs/phase-8.69-crab-pot-orientation-robustness-experiment.md`). |
| **Stage 1: `EXP-GV-03` YOLOv8s Capacity Experiment (Phase 8.70)** | **COMPLETED** | `064da97f...` (`YOLOv8s`, `batch=2`, `47` epochs, peak `656.6 MB` VRAM) achieved `mAP50=0.3565`, `mAP50-95=0.1314`, `F1@0.10=0.4152`, `F1@0.15=0.3540`, `unique_base` `mAP50=0.3433`; **rejected / not promoted** (`docs/phase-8.70-yolov8s-capacity-experiment.md`). |
| **Stage 1: `EXP-SP-02` Sonar Contrast Normalization (Phase 8.71)** | **COMPLETED** | Inference-only `CLAHE 2.0`, `Gamma 0.8/1.2`, `Pct 1–99%`, `CLAHE+Pct` all lowered `validation` `mAP50` (`0.3280 → 0.2593–0.3257`); `CLAHE` cut small-object recall (`0.5348 → 0.2739`) & raised empty FP (`44.92% → 50.27%`); **rejected, no retraining** (`docs/phase-8.71-sonar-domain-contrast-normalization.md`). |
| **Stage 1: Crab-Pot Quality Improvement (~80% Target)** | **IN PROGRESS** | `crab_pot_v3` (`da9f1bac...`) retained (`P=0.3735, R=0.4873, F1=0.4229` at `0.15`); `EXP-GV-01/02/03` & `EXP-SP-02` rejected; `33/33` unit tests PASS (`19` Python + `14` Node). |
| **Stage 1: Pipeline Independent Generalization (~80% Target)** | **IN PROGRESS** | `pipeline_v2` (`243e2ce9...`) retained (`val` `0.8401`, `reserved_late` `0.1697`); `EXP-SP-01` rejected. |
| **Stage 1: Interactive Browser End-to-End Acceptance** | **NEEDS VERIFICATION** | Live headless Chrome SPA + `/health` verified; interactive DOM clicks `NOT TESTED` without browser driver. |
| **Stage 2: Broader Dataset Research & Suitability Report** | **COMPLETED** | `docs/phase-9.1-broader-dataset-research-and-suitability-audit.md` (audited AI4Shipwrecks, SCTD, KLSG, SubPipe, Marine Debris FLS, SeaClear, DRISHTI-SSS; recommended Strategy C + AI4Shipwrecks primary SSS expansion). |
| **Stage 2: Broader Preprocessing, Model Training & Evaluation** | **BLOCKED** | Phase 8.72 confirmed `datasets/stage2_ai4shipwrecks/raw/` is empty and DeepBlue Data (`8623hz41x`) returns `HTTP 403 Cf-Mitigated: challenge` (Cloudflare); **NO-GO pending manual user download** (`docs/phase-8.72-ai4shipwrecks-dataset-audit.md`). |
| **Stage 3: Multi-Model Expansion, Integration & Final Capstone** | **NOT STARTED** | Draft report `docs/final-capstone-project-report.md` covers Stage 1 prototype only. |
