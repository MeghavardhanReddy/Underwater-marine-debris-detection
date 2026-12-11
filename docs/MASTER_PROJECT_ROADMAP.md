# Master Project Roadmap — SIH 26057

**Project:** AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Active Workspace:** `D:\SIH_26057_Release_Candidate`

---

## Stage 1 — Complete & Harden Existing Two-Model System

- **Phase 8.63 (Immediate Next):** Fix `MODEL_REGISTRY["crab_pot"].image_size` (`512 -> 640`) + update `test_backend_api.py` & `test_inference_manager.py`, run `27/27` unit tests, and run live `crab_pot_v3` (`640`) & `pipeline` (`640`) `/predict` smoke tests.
- **Phase 8.64 — Stage 1 Deep Error Analysis:**
  - *Crab-Pot:* Analyze `v3` FPs/FNs, empty-image false alarms (`187` empty), recording shift, and label ambiguity to decide between annotation filtering, hard-negative/mosaic tuning, or architectural/dataset expansion toward ~80% meaningful P/R/F1.
  - *Pipeline:* Separate HF (`5000×500`) vs LF (`2500×500`) evaluation on `pipeline_v2_manifest` (`437` val / `50` reserved_late), diagnose `reserved_late` domain shift, and investigate additional open SSS pipeline/linear-object data.
- **Phase 8.65 — Stage 1 First-Milestone Demo & Verification:** Complete Stage 1 demonstration package (`Crab-Pot` + `Pipeline`, positive & negative cases, honest metrics, manual browser verification).

## Stage 2 — Expand to Broader Marine Debris & Anomalies

- **Phase 9.1 — Dataset Research & Suitability Audit:** Audit AI4Shipwrecks, additional SSS anomaly/debris datasets, Marine Debris FLS, and SeaClear datasets (source, license, modality, dimensions, classes, leakage risk) before downloading. Keep SSS, FLS, and optical camera datasets strictly separated unless modality compatibility is proven.
- **Phase 9.2 — Controlled Preprocessing & Taxonomy:** Preserve raw data, convert to isolated processed directories, verify boxes/duplicates/session splits, finalize class taxonomy.
- **Phase 9.3 — Broader Model Development (RTX 3050 4GB):** Train lightweight transfer-learned detector(s) (specialized registry models vs unified SSS multi-class model based on Stage 2 evidence) with full hash/metric logging.
- **Phase 9.4 — Stage 2 Cross-Model Evaluation:** Benchmark all models on unseen-session splits (`P`, `R`, `F1`, `mAP50`, `mAP50-95`, empty-image FP rate, latency, VRAM).

## Stage 3 — Full Multi-Model Integration & Capstone Delivery

- **Phase 10.1 — Full Application Integration:** Register expanded models in `MODEL_REGISTRY`, verify backend switching/CPU fallback and frontend UI rendering/export/reset flows, run full test & manual browser acceptance suites.
- **Phase 10.2 — Final Capstone Documentation, Presentation & Viva:** Complete final academic report, architecture diagrams, demo script, slide deck, and viva Q&A clearly separating implemented, verified, experimental, and planned capabilities.
