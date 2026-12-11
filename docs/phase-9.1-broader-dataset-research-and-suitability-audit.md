# Phase 9.1 — Broader Dataset Research & Suitability Audit

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Mode:** Research and suitability audit only (no downloads, no preprocessing, no training, no checkpoint/dataset modifications).

---

## 1. Executive Summary

Stage 1 established a working FastAPI + React/Vite prototype (`27/27` unit tests PASS) with two registered **Side-Scan Sonar (SSS)** detectors: `crab_pot_v3` (`da9f1bac...`, `mAP50=0.3750` on `773` unseen-recording images) and `pipeline` (`410d3ab6...`, legacy `99.5%` leaked; `pipeline_v2` `reserved_late` `mAP50=0.1697`). Neither model yet meets the Stage 1 ~80% generalization goal, and Stage 2 requires expanding beyond Crab-Pot and Pipeline to broader marine debris, shipwrecks, and seabed anomalies.

Based on primary-source verification:
- **Recommended Primary Stage 2 SSS Expansion Datasets:**
  1. **AI4Shipwrecks** (`CC BY 4.0`) — `286` high-resolution SSS images across `28` distinct shipwrecks with expert segmentation masks convertible to YOLO bounding boxes/crops.
  2. **SCTD (Sonar Common Target Detection)** — SSS/SAS Pascal VOC XML bounding-box dataset (`Ship/Shipwreck`, `Aircraft`, `Human`), academic non-commercial license.
  3. **KLSG (`SeabedObjects-KLSG`)** — ~`1,190` SSS images (`Ship`, `Aircraft`, `Seafloor` background), useful as an SSS shipwreck/background supplement (academic use only; check bbox availability vs image-level class).
- **Separate Modality-Specific Option (Do NOT mix with SSS):** **Marine Debris FLS** (`CC BY-NC-SA 4.0`, `1,868+` ARIS Explorer 3000 FLS images, `11` debris classes) is **Forward-Looking Sonar (FLS)** and should only be used if a separate FLS detector is added to `MODEL_REGISTRY`.
- **Not Suitable for SSS Training:** **SeaClear** main dataset (optical ROV camera, 40 classes). **SeaClear 2.0** multimodal sample is useful only for qualitative/multimodal reference unless verified SSS-compatible.

---

## 2. Existing Stage 1 Status & Constraints

- **Active Models:** `crab_pot` (`runs/phase_8_60/crab_pot_v3/weights/best.pt`, `imgsz=640`, `Crab-Pot`) and `pipeline` (`runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt`, `imgsz=640`, `Pipeline`).
- **Existing Dataset Licenses:** GhostVision raw README has a `cc-by-sa-4.0` vs `GPL` conflict; SubPipeMiniSSS license is unspecified in `aiml/datasets/raw/subpipe/README.md` (`0 B`), though upstream `SubPipe` (arXiv:2401.17907, EU H2020 REMARO, Klein 3500 SSS @ 900 kHz HF & 455 kHz LF) is open-access on Zenodo.
- **Hardware Ceiling:** `NVIDIA GeForce RTX 3050 Laptop GPU` (4,096 MiB VRAM), 16 GB RAM, Windows, Python `3.11.4` (`batch=2–4` with AMP at `imgsz=640`).

---

## 3. Dataset Research Methodology

Each candidate was audited against primary academic papers, GitHub repositories, Zenodo, and 4TU.ResearchData records without assuming compatibility or fabricating missing metadata. Unverified counts, resolutions, or licenses are explicitly marked `Unknown`.

---

## 4. Candidate Dataset Comparison & 5. Official Sources / Access Links

| Dataset Name | Official Source / Access URL | Modality | Image Count | Image Resolution | Object Classes | Annotation Type | YOLO Compat. | Label Quality | License | Training Suit. | Domain Compat. | Main Limitations |
|---|---|---|---:|---|---|---|---|---|---|---|---|---|
| **AI4Shipwrecks** | [umfieldrobotics.github.io/ai4shipwrecks](https://umfieldrobotics.github.io/ai4shipwrecks/), [github.com/umfieldrobotics/ai4shipwrecks-scripts](https://github.com/umfieldrobotics/ai4shipwrecks-scripts) | **SSS** | `286` (from `28` wrecks) | High-res SSS scans (cropped to square tiles via scripts) | `Shipwreck` | Pixel segmentation masks (expert archaeologists) | **Convertible** (mask → bbox + crops) | Known (expert-verified) | **CC BY 4.0** | **High** | **Compatible** (SSS) | Small image count (`286` full scans); single class (`Shipwreck`) |
| **SCTD (1.0 / 2.0 / 3.0)** | [github.com/MingqiangNing/SCTD](https://github.com/MingqiangNing/SCTD), [github.com/automlresearch/SCTD-3.0](https://github.com/automlresearch/SCTD-3.0) | **SSS / SAS** | Unknown (varies by v1–v3 release) | Unknown (varies) | `Ship/Shipwreck`, `Aircraft`, `Human` | **Pascal VOC XML** bounding boxes | **Convertible** (VOC → YOLO) | Known (benchmark) | **Academic / Non-Commercial** | **Medium–High** | **Compatible** (SSS/SAS) | Commercial restriction; verify exact image counts & SAS vs SSS split per release |
| **KLSG (`SeabedObjects-KLSG`)** | [github.com/HHUCzCz/-SeabedObjects-KLSG--II](https://github.com/HHUCzCz/-SeabedObjects-KLSG--II) | **SSS** | ~`1,190` | Unknown (varies) | `Ship/Shipwreck` (~385–487), `Aircraft` (~62–66), `Seafloor` (~578+) | Image-level class labels (check fork for bboxes) | **Convertible / Uncertain** | Uncertain for bbox localization | **Academic / Research only** | **Medium** | **Compatible** (SSS) | Classification-oriented; bbox annotations may be absent or noisy |
| **SubPipe (Full)** | [github.com/remaro-network/SubPipe-dataset](https://github.com/remaro-network/SubPipe-dataset), [arxiv.org/abs/2401.17907](https://arxiv.org/abs/2401.17907) | **SSS** (Klein 3500 900/455 kHz) + RGB | `SubPipeMini2` = `1,958` SSS; full `SubPipe.zip` ~80 GB | `5000×500` (HF), `2500×500` (LF) | `Pipeline` | COCO JSON bboxes (SSS), seg masks (RGB) | **Direct / Convertible** | Known | Check Zenodo record (EU H2020 REMARO) | **High** | **Compatible** (Stage 1 source) | Single survey pass + short late pass; extreme `10:1` HF aspect ratio |
| **Marine Debris FLS** | [github.com/mvaldenegro/marine-debris-fls-datasets](https://github.com/mvaldenegro/marine-debris-fls-datasets), [DOI: 10.5281/zenodo.15101686](https://doi.org/10.5281/zenodo.15101686) | **FLS** (ARIS Explorer 3000) | `1,868+` (initial seg subset) | Unknown (polar/wedge acoustic) | `11` classes (`tires`, `hooks`, `valves`, `bottles`, `cans`, `propellers`, etc.) + background | Segmentation / bboxes / patch | **Convertible** | Known | **CC BY-NC-SA 4.0** | **High (for FLS only)** | **Incompatible with SSS** | **FLS ≠ SSS**; mostly water-tank/turntable/quarry scenes |
| **SeaClear (Main)** | [github.com/adjuras/seaclear-dataset](https://github.com/adjuras/seaclear-dataset), [4TU: 10.4121/4f1dff25](https://data.4tu.nl/datasets/4f1dff25-e157-4399-a5d4-478055461689) | **Optical (ROV RGB)** | Thousands (exact varies) | Unknown | `40` categories (litter, flora, fauna, robot parts) | COCO JSON (det & inst seg) | **Convertible** (for RGB only) | Known | **CC BY 4.0** | **Low for SSS** | **Incompatible** (Optical ≠ SSS) | Optical underwater photos, not acoustic sonar |
| **SeaClear 2.0 Sample** | [4TU: 10.4121/79b4c858-2344-41e0-bd12-6e44b4d83d39](https://doi.org/10.4121/79b4c858-2344-41e0-bd12-6e44b4d83d39) | **Camera + Sonar** (ROV) | Sample dataset (exact count Unknown) | Unknown | Litter categories | **YOLO** bboxes | **Direct** (for its modality) | Uncertain | Check 4TU record | **Low** | **Uncertain / Partial** | Small sample size; sonar is ROV-mounted (likely FLS/multibeam, not SSS) |
| **DRISHTI-SSS** | `huggingface.co/datasets/rehan9599/drishti-sss` | **SSS + Synthetic** | Unknown | `640×640` tiles | `crab_pot`, `submarine_pipeline`, `shipwreck`, `ghost_net`, `mine_cylinder` | YOLO bboxes | Direct | Uncertain (mixed sources + synthetic) | **CC-BY-SA-4.0** | **Low–Medium** | **Partial** | Third-party compilation mixing synthetic ghost nets & upstream sets; prefer primary sources |

---

## 6. License and Usage Review

- **Open Permissive (`CC BY 4.0`):** AI4Shipwrecks, SeaClear Main — safe for academic research and capstone redistribution with attribution.
- **Share-Alike / Non-Commercial (`CC BY-NC-SA 4.0` / Academic-Only):** Marine Debris FLS (`NC-SA`), SCTD, KLSG — safe for university capstone research and non-commercial evaluation; **cannot** be used commercially without author permission.
- **GhostVision Conflict:** Remains unresolved (`cc-by-sa-4.0` vs `GPL`); do not redistribute raw/trained bundles as commercial assets.

---

## 7. Modality Compatibility Analysis

| Aspect | Side-Scan Sonar (SSS) | Forward-Looking Sonar (FLS) | Optical Underwater Camera |
|---|---|---|---|
| **Geometry** | Top-down acoustic swath strip with central nadir water-column gap; wide aspect ratios (`2500×500`, `5000×500`, or `640×640` crops) | Polar fan/wedge field of view ahead of ROV (`ARIS Explorer 3000`); strong range-angle distortion | Perspective RGB optical projection |
| **Target Appearance** | Bright acoustic highlight + trailing dark acoustic shadow | Acoustic highlight + reverberation in 2D wedge; shorter range, multi-aspect turntable views | Color, texture, turbidity, backscatter haze |
| **Can They Be Combined?** | **Within SSS only** (with resolution/cropping care) | **NO** — do not mix FLS into SSS models | **NO** — optical ≠ sonar |

### Per-Dataset Compatibility Verdict
1. **AI4Shipwrecks:** *3 — Suitable for Stage 2 after preprocessing and label mapping* (convert segmentation masks → bounding boxes + `640×640` crops).
2. **SCTD:** *3 — Suitable for Stage 2 after preprocessing and label mapping* (verify SSS vs SAS files, convert VOC XML → YOLO).
3. **KLSG:** *4 — Useful for research / hard-negative seafloor or classification supplement* (unless verified bounding boxes exist).
4. **Marine Debris FLS:** *2 — Suitable ONLY for a separate modality-specific FLS model* (never mix into SSS).
5. **SeaClear (Main) & SeaClear 2.0:** *5 / 4 — Main is Not Suitable for SSS (optical); 2.0 sample is Useful only for qualitative/multimodal reference.*
6. **DRISHTI-SSS:** *4 — Research reference only* (prefer primary upstream sources to avoid hidden leakage or synthetic artifacts).

---

## 8. Proposed Stage 2 Class Taxonomy & 9. Dataset Mapping

**Do not finalize a unified multi-class taxonomy until AI4Shipwrecks & SCTD raw labels are downloaded and inspected in Phase 9.2.** Preliminary mapping:

| Proposed Class | Primary Source(s) | Sample / Balance Assessment | Natural Seabed / Negative Strategy |
|---|---|---|---|
| `Crab-Pot` | GhostVision (`6,674` imgs) | Sufficient (`4,864` train boxes in manifest) | Retain empty-label seabed frames (`187` in test, `788` in train) |
| `Pipeline` | SubPipeMiniSSS (`1,958` imgs) | Moderate (`1,025` train boxes), single survey | Retain `577` empty frames + nadir-edge augmentation |
| `Shipwreck` | AI4Shipwrecks (`286` scans → many tiles) + SCTD (`Ship`) | Strong after tiling (`ai4shipwrecks-scripts`) | Empty background tiles from AI4Shipwrecks / KLSG seafloor |
| `Sunken-Aircraft` *(optional)* | SCTD (`Aircraft`) + KLSG | Small (~`62–66` in KLSG); underrepresented | Include only if SCTD count is sufficient; otherwise merge or omit |
| `Marine-Debris (FLS)` *(separate model)* | Marine Debris FLS (`1,868+` imgs, `11` classes) | Separate FLS-only detector (`MODEL_REGISTRY` entry 4) | Use FLS background frames; never merge with SSS |

---

## 10. Training Strategy Comparison & 11. Hardware Feasibility

| Criterion | Strategy A: Single Multi-Class SSS Detector | Strategy B: Specialized Model Architecture | Strategy C: Staged Expansion (Recommended) |
|---|---|---|---|
| **Description** | Combine GhostVision + SubPipe + AI4Shipwrecks + SCTD into 1 YOLO model | Separate registry checkpoints per domain (`crab_pot`, `pipeline`, `shipwreck_sss`, optional `debris_fls`) | **Keep/improve Stage 1 specialized models + build Stage 2 SSS Anomaly/Shipwreck detector (`shipwreck_anomaly_sss`)** |
| **Domain Shift Risk** | **High** (`5000×500` SubPipe vs `640×640` Humminbird vs AUV sanctuary wrecks) | **Low** (each model matches its sensor & aspect ratio) | **Low–Moderate** (isolated per domain/modality) |
| **4GB VRAM Feasibility** | Moderate (large combined epoch times) | **High** (each `yolov8n` trains in `0.7–1.5 hr` at `batch=4, imgsz=640, AMP`) | **High** (fits RTX 3050 4GB & `InferenceManager` single-active-model switching) |
| **Recommendation** | Not first choice due to extreme sensor/aspect mismatch | Viable, fits `MODEL_REGISTRY` | **BEST STRATEGY** — preserves verified Stage 1 baselines, avoids cross-sensor degradation, and cleanly adds Stage 2 shipwreck/anomaly (and optional FLS) detectors |

---

## 12. Proposed Stage 2 Training & Evaluation Plan (Summary)

1. **Acquisition & License Check (Phase 9.2):** Download **AI4Shipwrecks** (`CC BY 4.0`) + `ai4shipwrecks-scripts`, and **SCTD** (academic). Verify hashes and exact file counts before preprocessing.
2. **Preprocessing & Split Discipline:** Convert AI4Shipwrecks masks to YOLO bboxes (using `640×640` overlapping tiles), convert SCTD VOC XML to YOLO, run SHA-256 + dHash duplicate checks, and enforce **wreck-ID / survey-disjoint** splits (`0` shared wrecks between train, val, and test!).
3. **Training (`RTX 3050 4GB`):** Start with `yolov8n.pt`, `imgsz=640`, `batch=4`, `amp=True`, `epochs=50`, `patience=15`, `cos_lr=True`, saving to `runs/phase_9_3_shipwreck_sss/` with full SHA-256 logging.
4. **Independent Evaluation & Integration:** Evaluate `P`, `R`, `F1`, `mAP50`, `mAP50-95`, empty-image FP rate, and latency on held-out wrecks; register in `MODEL_REGISTRY` in Stage 3 without overwriting `crab_pot` or `pipeline`.

---

## 13. Risks, Limitations & Next Phase

- **Risks:** AI4Shipwrecks has `28` wrecks (must split by wreck ID, not tile, to avoid leakage!); SCTD commercial restriction; 4GB VRAM requires `batch=4` AMP; Marine Debris FLS must remain separate from SSS.
- **Recommended Dataset Selection:** **AI4Shipwrecks (`CC BY 4.0`)** as primary Stage 2 SSS dataset, supplemented by **SCTD** (after verifying SSS-only subset and license) for broader underwater man-made targets, plus optional **Marine Debris FLS** as a separate FLS-only model if time permits.
- **Next Recommended Phase:** **Phase 9.2 — Stage 2 Dataset Acquisition, Integrity Audit & Preprocessing** (starting with AI4Shipwrecks into an isolated `datasets/stage2_ai4shipwrecks/` directory).

---

## 14. References (Verified Primary Sources)

1. AI4Shipwrecks Official Project & Scripts: https://umfieldrobotics.github.io/ai4shipwrecks/ | https://github.com/umfieldrobotics/ai4shipwrecks-scripts
2. SubPipe Dataset & Paper (arXiv:2401.17907): https://arxiv.org/abs/2401.17907 | https://github.com/remaro-network/SubPipe-dataset
3. SCTD (Sonar Common Target Detection): https://github.com/MingqiangNing/SCTD | https://github.com/automlresearch/SCTD-3.0
4. SeabedObjects-KLSG: https://github.com/HHUCzCz/-SeabedObjects-KLSG--II
5. Marine Debris FLS Dataset: https://github.com/mvaldenegro/marine-debris-fls-datasets | https://doi.org/10.5281/zenodo.15101686
6. SeaClear & SeaClear 2.0 Datasets: https://github.com/adjuras/seaclear-dataset | https://data.4tu.nl/datasets/4f1dff25-e157-4399-a5d4-478055461689 | https://doi.org/10.4121/79b4c858-2344-41e0-bd12-6e44b4d83d39
