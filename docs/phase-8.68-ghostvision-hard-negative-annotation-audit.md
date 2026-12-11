# Phase 8.68 — GhostVision Hard-Negative & Annotation Quality Audit

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Audit Status:** **Completed (Audit-Only — No Training, No Registry Changes, No Label Edits)**

---

## 1. Objective

Phase 8.68 audits three potential root causes of GhostVision Crab-Pot (`crab_pot_v3`) performance limitations on unseen recordings:
1. Incomplete or ambiguous empty-frame annotations.
2. Excessive Roboflow augmentation multiplicity and repeated visual scenes.
3. Potential evaluation-metric distortion from augmented variants inside the `773`-image `candidate_test` split.

---

## 2. Protected Checkpoint & Manifest Hashes

Verified unchanged before and after Phase 8.68:

| Artifact | Path | Verified SHA-256 |
|---|---|---|
| `crab_pot_v3` (Active Registry) | `runs/phase_8_60/crab_pot_v3/weights/best.pt` | `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97` |
| `pipeline` baseline | `runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |
| `pipeline_v2` | `runs/phase_8_58/pipeline_v2_manifest/weights/best.pt` | `243e2ce9191b08f9c946e860a7fa003622679aca1adf1f1f0262c33bb48b2c71` |
| Crab-Pot Manifest v1 | `dataset_manifests/phase_8_23/crab_pot_manifest_v1.csv` | `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc` |
| GhostVision `data.yaml` (Backup) | `D:\SIH_26057_Backup\aiml\datasets\processed\ghostvision_yolo\data.yaml` | `94f275d9fe9c7b6e6d9a7411fb644b5a5e8f79a64c47ab8271ee548b67cf5832` |

---

## 3. Phase 8.64–8.67 Findings Reviewed

- **Phase 8.64:** `crab_pot_v3` achieved `mAP@0.50 = 0.3750`, `mAP@0.50:0.95 = 0.1316`, peak `F1 = 0.4229` (`P=0.3735, R=0.4873`) at `conf=0.15`, with `44.92%` (`84/187`) empty-image false-positive rate on `candidate_test`.
- **Phase 8.65:** Identified `4.43×` training multiplicity (`3,529` / `797` base frames), `2.95×` validation multiplicity (`749` / `254`), and `4.63×` candidate-test multiplicity (`773` / `167`).
- **Phase 8.67 (`EXP-GV-01`):** Deduplicating `train` to `797` base frames degraded `candidate_test` `mAP@0.50` to `0.1444` (`F1@0.15 = 0.1180`), proving Roboflow's geometric/photometric variants were providing necessary orientation diversity on the small `797`-frame base set.

---

## 4. Empty-Frame Audit Methodology

Executed via `aiml/outputs/evaluation/phase_8_68/run_phase_8_68_audit.py` and `finalize_phase_8_68_outputs.py`:
- Reconstructed the exact **72** empty-label frames sampled in Phase 8.67 (`24` `train_clean`, `24` `validation`, `24` `candidate_test`).
- Added the **24** highest-confidence `crab_pot_v3` false-positive empty frames from `validation` and `candidate_test` (`max_conf` `0.24–0.37`), for **96 reviewed empty-label frames total**.
- Rendered 4 annotated contact sheets (`aiml/outputs/evaluation/phase_8_68/visual_review_contact_sheets/empty_audit_sheet_1..4.jpg`) with `crab_pot_v3` bounding boxes (`conf >= 0.10`) and max confidence, then visually classified every frame into categories **A–E**.

---

## 5. Empty-Frame Review Results (`96` Frames)

| Category | Description | Total (`96`) | `train_clean` (`24`) | `validation` (`28`) | `candidate_test` (`44`) |
|---|---|---:|---:|---:|---:|
| **A** | Confirmed empty/background | **49** | 17 | 17 | 15 |
| **B** | Possible Crab-Pot missed by annotation | **18** | 3 | 1 | 14 |
| **C** | Ambiguous sonar contact | **29** | 4 | 10 | 15 |
| **D** | Other object or structure | **0** | 0 | 0 | 0 |
| **E** | Image quality insufficient to decide | **0** | 0 | 0 | 0 |

Full per-frame records (filename, split, recording ID, base-frame ID, prediction confidences, category, and rationale) are saved in `aiml/outputs/evaluation/phase_8_68/annotation_audit.json`.

---

## 6. Suspected Missed Annotation Findings

- **18** reviewed empty-label frames (`3` `train_clean`, `1` `validation`, `14` `candidate_test`) were classified as **Category B** (distinct bright acoustic return resembling an annotated Crab-Pot).
- Those `18` frames correspond to only **7 unique base frames** (`Rec5_00005`, `Rec5_00013`, `Rec6_00096` in `train_clean`; `Rec7_00051` in `validation`; `Rec11_00016`, `Rec11_00021`, `Rec14_00003`/`Rec11_00014` in `candidate_test`).
- In particular, **11 of the top-24 highest-confidence `crab_pot_v3` "false positives"** on empty frames come from rotated/flipped `.rf.` variants of just 3 `Rec11` base frames (`Rec11_00016`, `Rec11_00014`, `Rec11_00021`). No labels were altered.

---

## 7. Candidate-Test Augmentation Multiplicity Findings

Audited in `aiml/outputs/evaluation/phase_8_68/candidate_test_base_frame_audit.json`:
- **Total candidate-test images:** `773` across `4` recordings (`Rec3`: 78, `Rec11`: 417, `Rec14`: 122, `Rec20`: 156).
- **Unique verified base frames:** `167` (`CT_BASE_0001`..`CT_BASE_0167`), average multiplicity `4.6287×`.
- **Exact SHA-256 duplicate groups:** `0`.
- **Augmentation variant groups (`>1` variant):** present across `.rf.<hash>` transformations (rotations, flips, contrast/crop); `uncertain_similarity_pairs_within_ct` (orientation-invariant dHash `≤ 3` across *distinct* base-frame names): `0`.
- **Cross-split overlap with `train`:** `0` base-frame name overlaps, `0` SHA-256 overlaps, and `0` orientation-invariant dHash (`≤ 3`) pairs between `train` and `candidate_test`.

---

## 8. Unique-Base-Frame Test Integrity (`773` Official vs `167` Diagnostic)

A separate diagnostic manifest was created at `datasets/experiments/crab_pot_unique_base_eval/` (`167` unique base frames, `39` empty images, `229` GT objects) while keeping the official `773`-image manifest unchanged:

| Conf | Official `773` P / R / F1 (Empty FP) | Diagnostic `167` Unique-Base P / R / F1 (Empty FP) |
|---:|---|---|
| 0.10 | `0.3104 / 0.6533 / 0.4209` (`63.10%`) | `0.3147 / 0.6638 / 0.4270` (`58.97%`) |
| 0.15 | `0.3735 / 0.4873 / 0.4229` (`44.92%`) | `0.3614 / 0.5066 / 0.4218` (`41.03%`) |
| 0.25 | `0.5105 / 0.1895 / 0.2764` (`10.70%`) | `0.4362 / 0.1790 / 0.2539` (`7.69%`) |

- **Assessment:** Official `candidate_test` **is** recording-disjoint and train-scene-disjoint (`0` overlap with `train`), but is **not** internally base-frame-disjoint (`4.63×` per-scene repetition) and covers only `4` recordings (`167` scenes). Crucially, removing `candidate_test` multiplicity leaves `F1` virtually unchanged (`0.4229 → 0.4218` at `0.15`), proving that `crab_pot_v3`'s ~0.42 F1 ceiling is **not** an artifact of `candidate_test` augmentation multiplicity.

---

## 9. Hard-Negative Candidate Categories

Saved to `datasets/experiments/crab_pot_hard_negative_audit/hard_negative_candidates.csv` and `aiml/outputs/evaluation/phase_8_68/hard_negative_candidates.csv`:
- **49 confirmed negative (Category A) frames** strictly separated from Category B (`18`) and Category C (`29`).
- **17** belong to `train_clean` (eligible for future hard-negative training/mining); **32** belong to `validation`/`candidate_test` (strictly `no_eval_only`).
- **19** of the `49` confirmed background frames triggered `crab_pot_v3` false positives at `conf >= 0.10` (nadir streaks, bright seabed speckles, sediment ripples).

---

## 10. Error Taxonomy (`candidate_test`, `conf = 0.15`)

Saved in `aiml/outputs/evaluation/phase_8_68/error_taxonomy.csv` (`1,362` total error instances at `conf = 0.15`: `525` FN + `837` FP):

| Taxonomy Category | Count | Share | Notes |
|---|---:|---:|---|
| `3_ambiguous_or_clutter_fp_on_pos_image` | 730 | 53.60% | Extra FP boxes on positive images (clutter/adjacent returns) |
| `5_low_contrast_or_missed_target` | 418 | 30.69% | Missed medium/large GT Crab-Pots |
| `4_small_object_miss` | 107 | 7.86% | Missed small GT Crab-Pots (`area < 1024 px²`) |
| `1_confirmed_background_fp_candidate` | 90 | 6.61% | FPs on empty-labeled frames (non-edge) |
| `7_nadir_or_water_column_artifact` | 17 | 1.25% | FPs near top/bottom nadir/edge (`cy < 0.08` or `> 0.92`) |

---

## 11. Recommendations for Future Data Preparation

1. **Preserve multi-orientation diversity** (unlike Phase 8.67's `1:1` deduplication), but generate it cleanly online (`degrees`, `flipud`, `fliplr`) or keep verified `.rf.` variants in `train` while evaluating on the `167`-image `unique_base_eval` alongside `candidate_test (773)`.
2. **Do not auto-relabel** Category B or C frames without domain/raw-annotation review; if cleaned later, isolate any relabeled experiment from `crab_pot_manifest_v1.csv`.
3. **Use only `train_clean`-split Category A frames** (`training_eligible=yes`) for hard-negative weighting; never mix `validation` or `candidate_test` hard negatives into training.

---

## 12. Recommendations for Next Controlled Experiment (`EXP-GV-02`)

- Train on the full `3,529`-image `train` split with **stronger small-object & background-suppression regularization** (e.g., `YOLOv8s` or `YOLOv8n` at `imgsz=640` with online `degrees=90.0, flipud=0.5, fliplr=0.5`, mosaic/mixup tuning, or higher `cls` / focal-like background weighting) and evaluate on **both** `candidate_test (773)` and `unique_base_eval (167)`.

---

## 13. Limitations & Unresolved Cases

- `29` of `96` audited empty frames remain **Category C (Ambiguous)** due to lack of raw high-resolution sonar logs (`xtf`/waterfall context).
- Only `4` recordings (`167` base frames) exist in `candidate_test`, limiting broader survey-level generalization claims.
- All **33/33** unit tests (`19/19` Python + `14/14` Node) pass after Phase 8.68.
