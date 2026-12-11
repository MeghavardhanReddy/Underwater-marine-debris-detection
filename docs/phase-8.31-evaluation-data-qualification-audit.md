# Phase 8.31 — Evaluation data qualification audit

8 December 2026 · SIH 26057 · Existing registered checkpoints

## Executive summary

| Detector | Decision | Decisive evidence |
|---|---|---|
| GhostVision Crab-Pot | **NOT QUALIFIED** | All four candidate recording keys occur in legacy training. Rec9 is a separate lead with zero legacy train or validation rows under that key, but physical recording identity, aliases and seabed coverage remain unresolved. |
| SubPipeMiniSSS Pipeline | **NOT QUALIFIED** | Every legacy test frame has a same-band training neighbour within two seconds. Every proposed development or reserve block includes legacy training rows. Local navigation evidence covers only the late interval and lacks verified survey/pass assignments. |

No candidate acceptance set can be certified independent for either checkpoint. Both decisions apply to accessible evidence for these particular weights. No split was created.

## Checkpoint identities and training exposure

Paths below are relative to D:\SIH_26057_Release_Candidate or D:\SIH_26057_Backup. Registered and backup best.pt files were hashed separately. Each pair matched the supplied identity.

| Model and class 0 | Relative path beneath both roots | SHA-256 |
|---|---|---|
| crab_pot, Crab-Pot, 512 | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt | 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68 |
| pipeline, Pipeline, 640 | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt | 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2 |

Backup args.yaml files specify YOLOv8n initializers, fraction 1.0 and the processed ghostvision_yolo or subpipe_yolo data.yaml. Both YAMLs select images/train, images/val and images/test. Stored G: roots were read as text. Crab-Pot requested 50 epochs and results.csv contains 33 records. Pipeline requested and recorded 30. Phase 8.26 linked the selected weights to validation rows 23 and 29 respectively. Validation therefore matters for model selection even without gradient updates.

The tables reconstruct the **configured exposure population** from legacy_split in the frozen manifests. A legacy train row is treated conservatively as exposed. No contemporaneous epoch-by-epoch sample ledger or launch-time dataset digest establishes the exact bytes decoded for every optimizer step. Initializer pretraining membership is also not exhaustively documented.

| Crab-Pot assignment | Legacy train | Legacy val | Legacy test | Total images / objects |
|---|---:|---:|---:|---:|
| Train | 3453 | 0 | 76 | 3529 / 4864 |
| Validation | 516 | 0 | 233 | 749 / 955 |
| Candidate test | 699 | 0 | 74 | 773 / 1024 |
| Reserved | 1053 | 555 | 15 | 1623 / 2467 |
| Total images | 5721 | 555 | 398 | 6674 |

| Pipeline assignment | Legacy train | Legacy val | Legacy test | Total images / objects |
|---|---:|---:|---:|---:|
| Train | 1114 | 127 | 110 | 1351 / 1025 |
| Validation | 340 | 42 | 55 | 437 / 266 |
| Excluded guard | 96 | 8 | 16 | 120 / 0 |
| Reserved late | 44 | 2 | 4 | 50 / 28 |
| Total images | 1594 | 179 | 185 | 1958 |

## Crab-Pot recording, survey and geographic evidence

Rec3 contributes 78 legacy train rows to the candidate, Rec11 contributes 417, Rec20 contributes 156 and Rec14 contributes 48. All 74 remaining candidate images are legacy test frames from Rec14. The four keys are absent from proposed development train and validation. That property of the new assignment cannot undo the historical exposure of any of those four groups.

**Rec9 merits a provenance inquiry.** It is the only known normalized recording key absent from legacy training. All 233 images (325 objects) are legacy test and now development validation. An independent count in the upstream train/valid/test metadata.jsonl files using the leading Rec9 or Rec09 prefix gave **0 / 0 / 233**. This establishes filename-key isolation from both historical training and historical validation. It cannot establish that the 555 legacy validation images or other keyless files exclude derivatives of this physical recording. Rec9 has also been available for development and legacy test inspection. Prior access and model-selection use would need to be documented before any blind evaluation claim.

The upstream GhostVision README identifies Delaware's Inland Bays and Delaware Bay, including Rehoboth and Indian River Bay sites. This establishes regional provenance only. Source records link filenames to manual object boxes; a sample record has no recording UUID, site, timestamp or track link. The manifest's survey/pass/track triplet is UNKNOWN on all 6,674 rows. Port/starboard suffixes and normalized padded recording numbers alone cannot rule out repeat passes over a pot. The 1,623 keyless reserve rows include Contact, BC, Baycove, TI, MC and BB families. Phase 8.21 documented a missing processed Baycove box for the source filename ending a8597350d6f591fef0d4c52c710afaac.jpg. Quarantine unresolved derivatives and adjudicate that label before considering their use.

## Pipeline recording, survey and geographic evidence

The HF/LF COCO sources identify source PBM names and dimensions. Sample HF and LF entries share timestamp stem 1693569954.939 and date_captured 2024-03-11. Neither a shared date nor a band is a pass identifier. All 1,958 manifest rows have UNKNOWN survey, pass and track fields. Phase 8.21 counted 902 timestamp values in both bands. Independently taking the minimum absolute timestamp difference to all legacy train frames of the same band for each legacy test frame gave **85/85 HF and 100/100 LF within two seconds**, with maximum 2.0 seconds in each band. No verified held-out physical recording, pass or survey was identified.

**Navigation evidence recovered locally.** The backup contains raw/subpipe/SubPipeMini2.zip (4,945,761,374 bytes) and archive_contents.txt. Standard ZIP central-directory opening failed with “End of Central Directory record could not be found.” Read-only inspection of local entry headers and in-memory decompression recovered the config.yaml prefix and complete EstimatedState.csv deflate stream (6,169,342 decoded bytes, consistent with the listing). No archive member was written to disk. Config inspection showed sensor calibration. EstimatedState has 16,200 camera-frame records under Chunk0/Cam0_images, timestamps 1693572852.9043648–1693573393.5422873, local x/y/z, attitude and motion/depth fields. Its header provides no explicit survey/pass or geodetic CRS. Only 50 of 1,958 sonar manifest rows fall within that time range, corresponding to the late reserve. A range match is insufficient to establish synchronized sensor clocks, a sonar-frame position, or disjoint coverage. Of those 50 rows, 44 already belonged to legacy train and two to legacy validation. Archive-wide completeness and other members' contents were not certified.

## Duplicate and near-duplicate evidence

Grouping each manifest by image SHA-256 found zero repeated digest values within either detector. This uses stored hashes; no complete pixel rehash or new visual similarity scan was run. Same-row reuse between legacy and new assignments is still direct exposure. Crops, neighbouring frames, recompression, cross-band views and repeated tracks can have different hashes.

Phase 8.21's Crab-Pot thumbnail difference-hash screen linked recording keys across similar backgrounds and kept components together in the proposed split. Passing that screen cannot resolve aliases or prove independent geography. The prior Pipeline audit flagged 243 development-validation images for visual review even with a 60-second guard. These remain similarity candidates; their count is historical and does not establish 243 physical duplicates.

## Missing evidence and recommended next step

1. **Crab-Pot:** obtain original recording IDs and aliases, frame-to-recording and derivative mappings (especially Rec9 and keyless families), acquisition times, survey/site and vessel-pass logs, trajectories and footprints. Reconcile them against *all* legacy train and model-selection files. Resolve prior access to any candidate and review similar frames at full resolution.
2. **Pipeline:** obtain authoritative mission/survey/pass identifiers, synchronized sonar and navigation clocks, navigation covering the early and late intervals, coordinate reference and geographic origin, track direction and swath width. Bind both bands, repeats and overlapping physical segments to the same acquisition group. The recovered camera chunk is a starting point for a metadata request.
3. If these records cannot establish separation, acquire previously unused, documented surveys with spatially distinct coverage. Inventory lineage before model access. Include representative negatives and positives, both Pipeline bands and small Crab-Pot instances. Have annotations reviewed against source frames, retaining explicit empty labels, uncertainty and corrections. Confirm label rights and record acquisition and annotation versions.
4. Before any separately approved evaluation, require no legacy train or validation overlap by file, derivative, physical recording, survey/pass or overlapping footprint; adjudicate similarity flags, document prior test use, and freeze hashes and the checkpoint-specific exposure ledger. Unresolved groups stay ineligible. No scoring or retraining decision follows from this audit.

## File references and verification limits

- Release: dataset_manifests/phase_8_23/crab_pot_manifest_v1.csv (SHA-256 e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc) and pipeline_manifest_v1.csv (6d35715e964507c5e6b22124eff388a1608dd736b79ab45f87640bab955749d1). Both freshly computed values agree with the prior integrity audit.
- Backup: args.yaml and results.csv adjacent to each baseline weights directory above; aiml/datasets/processed/{ghostvision_yolo,subpipe_yolo}/data.yaml; processed/subpipe_annotated/{SSS_HF_images,SSS_LF_images}/coco_format.json beneath aiml/datasets.
- Backup upstream: aiml/datasets/raw/ghostvision/README.md and {train,valid,test}/metadata.jsonl; aiml/datasets/raw/subpipe/{SubPipeMini2.zip,archive_contents.txt}.
- Historical interpretation: docs/phase-8.21-leakage-resistant-split-design.md, phase-8.26-original-project-evidence-audit-20261208-4e27.md and phase-8.30-readiness-and-evidence-consolidation.md. Key-level absence, legacy exposure cross-tabs, manifest duplicate digests, same-band time distances and navigation interval coverage were checked in this phase. Image-based similarity and original training were not replayed.

Only this report was created. No data split, dataset, label, checkpoint, source or configuration was changed. No training, inference, checkpoint evaluation, service operation, network request, Git operation or G: access occurred.