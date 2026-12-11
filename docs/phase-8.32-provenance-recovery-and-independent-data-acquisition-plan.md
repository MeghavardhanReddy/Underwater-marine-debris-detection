# Phase 8.32 — Provenance recovery and independent data acquisition plan

## Executive summary

Neither existing detector has a verified source of independent acceptance data. The best Crab-Pot recovery lead is a request for the original Humminbird recording-to-export crosswalk from the GhostVision custodians. The best Pipeline recovery lead is the original mission log linking sonar pings to navigation. The surviving camera-linked navigation covers the time range of only 50 sonar rows, 44 from legacy training. A separately documented survey is the fallback for each detector. Availability, rights and geographic separation must be established before either route proceeds.

## Checkpoint-specific scope

Phase 8.31 verified release and backup SHA-256 identities for GhostVision crab_pot (class 0 Crab-Pot, input 512), 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68, and SubPipeMiniSSS pipeline (class 0 Pipeline, input 640), 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2. Those are the exposure baselines. This phase inspected provenance artifacts and did not reload or rehash weights.

## GhostVision and Rec9

The upstream README names consumer-grade Humminbird sonar, Delaware Bay and the Inland Bays, including northern Rehoboth Bay near Dewey Beach, western Indian River Bay and southern Indian River Bay near White Creek. It attributes manual boxes to analysts using mosaics, field notes and independent review. This identifies likely source records to seek. It does not map individual exports to sites.

Across train/valid/test, the JSONL rows contain only file_name and objects at the top level. Counting normalized leading Rec9/Rec09 keys again gave **0 / 0 / 233** and 325 source boxes. For example, Rec9_wcp_ss_port_00049_png_jpg.rf.4e0cac2a6f42385c79c4abbb0486a92d.jpg identifies a view and frame-like sequence. All 233 source JPEGs were checked for the standard EXIF signature; none contained it. This check does not rule out a separate sidecar. No inspected artifact binds this key to a raw recording checksum, physical session, survey/pass, reliable acquisition time or seabed footprint. Prior use of these legacy test images and later development-validation rows also remains unresolved.

The 1,623 reserved Contact, BC, Baycove, TI, MC and BB rows lack a recovered physical-session crosswalk. Site-like names cannot identify a unique outing. Legacy training includes 699 of the 773 candidate-test images, spanning all four proposed keys. Under the Phase 8.31 audit exact manifest hashes did not repeat within this dataset, but transformed crops, common mosaics and repeated coverage remain plausible. Rec9 cannot be cleared against those derivatives.

**Annotation reconciliation.** The source JSONLs contain 9,311 Crab-Pot category entries. The 6,674 processed manifest rows sum to **9,310 objects**. Phase 8.21 documented the omitted box for baycove_14_18_png_jpg.rf.a8597350d6f591fef0d4c52c710afaac.jpg, consistent with the one-object net difference. Aggregate agreement does not audit every other box. The README describes an ambiguous Maybe-Crab-Pot label; none appeared in the raw category count. Preserve ambiguous cases separately during future review.

## Pipeline navigation and physical coverage

The backup listing identifies imagery, HF/LF annotations, config.yaml, EstimatedState.csv and auxiliary depth, altitude, velocity and motion streams. Following Phase 8.31's central-directory failure, two identifiable ZIP local headers were read directly. Both deflate streams reached their end in memory. No member was extracted to disk and archive completeness was not certified.

| Evidence recovered | What it establishes | Remaining gap |
|---|---|---|
| config.yaml | Klein3500 SSS, LF 455 kHz, HF 900 kHz, configured horizontal angle 20°, normalization 0.2 and TVG factor 280. Camera calibration includes offsets and frame rates. | No verified timing offset/drift model, sonar-to-navigation transform, geographic datum or per-frame swath footprint. The configured angle alone cannot reconstruct coverage. |
| EstimatedState.csv | 16,200 camera-linked timestamps from 1693572852.9043648 to 1693573393.5422873. Fields include image, time, local x/y/z in metres, attitude, linear/angular velocities, depth and altitude. Prior inspection identified Chunk0/Cam0_images paths. | Camera-relative time and a local trajectory are available. The geographic origin, sonar-clock relationship, survey and pass boundaries are unresolved. |
| HF/LF COCO records and Phase 8.23 manifest | Timestamp-named PBMs, image IDs and pixel dimensions. A paired example is 1693569954.939.pbm, HF 5000 × 500 and LF 2500 × 500. There are 1,958 manifest rows and 1,319 objects. | COCO date_captured and similar numeric timestamps do not establish synchronized acquisition. Contributor and source URL fields are empty; the COCO license record has no name or URL. |
| Range comparison, recomputed | Only 50 rows lie within the navigation interval. Legacy training accounts for all 5 HF and 39 LF; legacy validation for 2 LF and legacy test for 4 LF. All 50 belong to the late reserve. | Even a successful time join would leave historical exposure in that cluster. The other 1,908 rows fall outside this stream. Spatial overlap across legacy train, validation, test and reserve cannot be quantified from it. |

Phase 8.31 found a same-band training neighbour within two seconds for all 185 legacy test images. HF/LF views and repeated passes over one physical pipeline segment must be grouped for exposure review. Temporal separation alone cannot clear a segment.

## Recovery and acquisition routes

| Route | Locally documented lead or proposed source | Evidence needed before commitment |
|---|---|---|
| Recover original GhostVision lineage | The local card identifies the PINGEcosystem/sss-crab-pot-detection-ds Hugging Face repository, PINGEcosystem/GhostVision project and Bodine et al. publication (DOI 10.3390/jmse14100951). University of Delaware CSHEL and Delaware Sea Grant are acknowledged. | Request recording index, mosaic/crop export history, track logs, field notes, site/pass crosswalk and prior release/use history. Acknowledgment does not establish custody. The card front matter says CC-BY-SA-4.0 while its license section says GPL. Obtain authoritative dataset-specific rights and version before reuse. |
| Recover original SubPipe mission lineage | Local SubPipeMini2.zip, archive inventory and COCO records identify the collection and sensor. The inspected records do not identify a verified repository contact or license grant. | Seek depositor record, canonical archive digest, mission IDs, sonar timestamps and navigation with clock and frame definitions, full survey coverage and authoritative rights. |
| Seek unused sessions or commission new surveys | Proposed acquisition with a sonar operator or original custodian. No local record promises unused data or vessel time. Prefer separately documented sites or pipeline segments, with usable negative coverage and verified target presence. | Written availability, rights, site access, acquisition protocol and proof historical footprints do not intersect. A new date at an old site is insufficient. |
| Screen a public collection | The GhostVision repository is a documented public-source lead for lineage or previously unreleased sessions. Its existing release is already represented. No additional public collection was verified locally as licensed, class-compatible and independent. | A future, separately approved search could establish a versioned repository, curator, sensor, labels, rights and original survey lineage. Current web availability was not checked. |

## Acquisition plan and qualification gates

Each step below is proposed. The default disposition for incomplete evidence is quarantine. No source contact, download or acquisition has been authorized by this audit.

1. **Provenance request / source recovery.** Prepare a custodian request for native recording IDs and digests, aliases, export recipes, deployment/mission, site/pass, start/end UTC, tracks, datum, licenses, label origins and prior access. Include Rec9 example names, keyless families, Pipeline time intervals and both checkpoint IDs. Seek original release/version history. Stop if custodianship or lawful access cannot be established.
2. **Source qualification.** Document which detector and deployment conditions each source represents. Confirm usable side-scan data, known target and negative opportunities, sensor characteristics and permission for annotation, retention and evaluation. Seek multiple independent physical acquisition groups. Justify sample and group counts against desired uncertainty before viewing detector output. Reject mirrors or repackagings of historical data.
3. **Capture recording and survey metadata.** For Crab-Pot require raw recording hash, session, pass, channel/side, frame index, mosaic-to-frame/crop transforms and georeferenced footprint. For Pipeline require mission/pass and segment IDs, HF/LF ping mapping, clock basis, measured offset/drift and alignment validation, navigation reference frame and origin, sensor offsets, heading, altitude/range, and per-pass swath. Retain originals and acquisition logs under an approved future collection protocol. Stop if uncertainty prevents distinguishing footprints.
4. **Review annotations.** Link every labeled frame to its native source and annotation version. Have trained reviewers independently inspect positives, ambiguous cases and sampled negatives, adjudicating disagreements without model output. Retain image dimensions and box convention. Record reviewed empty explicitly; quarantine missing or unreviewed labels. For Crab-Pot record small/ambiguous targets and derivative links. For Pipeline define visible segment boundaries and check each band separately.
5. **Screen duplicates.** Compare exact byte hashes, decoded images, crops, resizes, port/starboard variants, mosaic parents, nearby frames and cross-band/time/track neighbours. Review visual candidates alongside physical track maps. Log each decision and uncertainty. Keep all derivatives and overlapping swaths on the same side of the exposure boundary.
6. **Compare exposure ledgers.** Bind each candidate to the exact checkpoint digest. Compare with legacy training, validation/model selection, prior test access, experiments and known initializer lineage. Examine recording and geographic intersections, including uncertainty around swath edges. A single unresolved parent or intersecting footprint prevents qualification of that group. If legacy coverage cannot be bounded, seek documentary evidence of a demonstrably separate acquisition region.
7. **Freeze the acceptance set.** After provenance, rights, quality, exposure and coverage review, obtain independent sign-off. Version image/label hashes, survey/group membership, rights, exclusions, reviewed negatives and access history. Keep a blind custodian and lock operating settings and analysis rules before releasing evaluation inputs. No freeze occurred here.
8. **Separately approved evaluation.** Require explicit approval for the identified checkpoint and frozen digest. Report uncertainty across acquisition groups, per-band or small-object performance and false positives on reviewed negatives. If data have been used to tune that checkpoint or select thresholds, retire them from blind acceptance.

## Risk register and next milestone

| Risk | Stop condition or mitigation |
|---|---|
| Alias or repeated seabed misidentified as novel | Require original-to-export lineage and disjoint mapped footprints; exclude ambiguous groups. |
| Camera and sonar time coincidence | Require clock validation and independent control points. A nearest-time match alone cannot pass. |
| License ambiguity or incomplete archive | Obtain canonical release, rights and integrity evidence before accepting transfers or reuse. |
| Positive-only collection, missing boxes or false negatives labelled empty | Predefine acquisition coverage, retain reviewed negatives and audit annotation disagreements. |
| Prior test exposure or undisclosed tuning | Require access records and blinded custody. Prefer new acquisitions when historical use cannot be cleared. |

**Recommended next milestone:** approve preparation of a provenance request packet for the two custodial routes, with an exposure-ledger template and a per-survey metadata checklist. Seek separate authorization for external research or outreach. The first tangible success criterion is one custodian-supported frame-to-recording-to-footprint chain reconciled against the relevant checkpoint's exposure. That single chain would demonstrate feasibility only; an entire acceptance population still needs qualification.

## Evidence references and limits

Backup references under D:\SIH_26057_Backup\aiml\datasets: raw/ghostvision/README.md, raw/ghostvision/{train,valid,test}/metadata.jsonl, the 233 matching test JPEGs, raw/subpipe/archive_contents.txt, raw/subpipe/SubPipeMini2.zip (two members in memory), processed/subpipe_annotated/{SSS_HF_images,SSS_LF_images}/coco_format.json. Release references: dataset_manifests/phase_8_23/{crab_pot_manifest_v1.csv,pipeline_manifest_v1.csv}, docs/data-models-and-evaluation.md, and docs/phase-8.31-evaluation-data-qualification-audit.md, including its Phase 8.21 quarantine finding. This audit counted source categories and manifest objects and recomputed navigation time-range membership. Historical exposure and image-similarity findings were carried forward from the cited audits. No new spatial matching, derivative certification or model testing occurred.

Only this report was created. No network request, download, external contact, archive extraction to disk, G: access, split creation, dataset or checkpoint change, source edit, training, inference, evaluation, service operation or Git action occurred.