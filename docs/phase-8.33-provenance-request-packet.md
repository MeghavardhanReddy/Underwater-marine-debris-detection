# SIH 26057 | Acquisition provenance request packet

**Phase 8.33 | Internal review draft | 8 December 2026 | Unsent**

Our Marine AI project detects crab pots and pipelines in side-scan sonar imagery. We seek records that trace each image back to a physical acquisition so that evaluators can compare it with the data used to train and select our existing models. Neither detector currently has qualified independent acceptance data. The letters below are independent drafts for manual review.

| Registered model | Class 0 | Architecture and input | Checkpoint SHA-256 |
|---|---|---|---|
| crab_pot | Crab-Pot | GhostVision YOLOv8n, 512 | 3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68 |
| pipeline | Pipeline | SubPipeMiniSSS YOLOv8n, 640 | 410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2 |

## Letter A | GhostVision recording and annotation lineage

Dear GhostVision dataset custodian,

We are tracing the lineage of sonar exports used by the SIH 26057 Crab-Pot detector. Our local release contains 6,674 images. When we group filenames under the Rec9/Rec09 numeric key, all 233 images and their 325 source boxes are in legacy test, with zero matching keys in train or validation. Could you help establish which physical recordings generated these exports and whether other filenames depict the same targets or seabed?

1. Could you trace one example, `Rec9_wcp_ss_port_00049_png_jpg.rf.4e0cac2a6f42385c79c4abbb0486a92d.jpg`, to its native Humminbird recording ID and checksum, channel, frame sequence, acquisition time and clock basis? Please identify the exported image and annotation filenames or record IDs, and any mosaic-to-frame, crop, resize, orientation or other export transforms. An existing crosswalk or one worked example would help.
2. Do Rec9 and Rec09 designate the same native recording, a session, or an export convention? Can the Contact, BC, Baycove, TI, MC and BB families be mapped to their source recordings and mosaic parents? Please identify derivatives under other names in historical train or validation. A later candidate grouping included 699 legacy training images across Rec3, Rec11, Rec14 and Rec20.
3. Could you identify the survey, vessel, site, acquisition session and pass for each recording and provide tracks, original geographic footprints or field-note references? Please flag revisits, opposite-direction passes and overlapping seabed. If precise coordinates are restricted, a documented overlap comparison by the custodian would help.
4. Which release versions, export revisions and partition changes affect these files? Are there records of prior evaluation, model selection, threshold tuning, human inspection or model-assisted inspection of Rec9 or its derivatives? Please identify the scope of records available.
5. We counted 9,311 source annotations and 9,310 processed manifest objects. A local audit found a source box paired with an empty processed label for `baycove_14_18_png_jpg.rf.a8597350d6f591fef0d4c52c710afaac.jpg`. Could you identify the authoritative annotation revision, documented omissions or corrections, intended handling of Maybe-Crab-Pot, and how to distinguish reviewed negatives from missing or unreviewed labels? The discrepancy may arise in our processing.
6. The README front matter specifies CC-BY-SA-4.0, while its license section says GPL. Which versioned terms apply to images, annotations and metadata? Please clarify permitted retention, annotation, evaluation, attribution and reporting.

A redacted index, documentary reference or partial answer identifying unknowns would be welcome. Please indicate restrictions before sharing precise locations. Thank you for helping us determine what claims the records support.

SIH 26057 Marine AI project team

## Letter B | SubPipeMiniSSS mission, clocks and coverage

Dear SubPipeMiniSSS mission custodian or depositor,

We are tracing the acquisition history of 1,958 sonar images used by the SIH 26057 Pipeline detector. The archived configuration identifies a Klein3500 with 455 kHz LF and 900 kHz HF. The 16,200 camera-linked navigation records span numeric timestamps 1693572852.9043648 to 1693573393.5422873. Only 50 sonar rows fall within that interval: 44 legacy training, two validation and four test. This range comparison alone cannot establish clock synchronization, sonar-frame position or spatial independence.

1. Which original mission, survey, platform, session and pass identifiers apply? Please describe the sonar acquisition timestamps and navigation timestamps separately, including event represented, epoch, units, clock basis, resets and export conversions. What measured offset, sign convention, drift and uncertainty connect the two clocks? Could you provide the synchronization validation procedure, control points and valid intervals, including records outside the camera interval?
2. Could you trace a paired example such as `1693569954.939.pbm` in the HF and LF annotations from exported image to native ping or ping range, acquisition event, sensor time and pass? How are HF and LF events paired, aggregated or resampled?
3. Please identify the geographic origin, horizontal and vertical coordinate reference systems, axis conventions, platform trajectory and survey/pass boundaries. Which calibration, sensor mounting offsets and attitude transforms apply? What track direction, altitude/range and swath width determine the physical coverage footprints? Please identify repeated or overlapping pipeline segments across passes and bands.
4. Could you identify the canonical archive, expected size, checksum algorithm and digest, release history, member inventory and known omissions? What version-specific data rights permit annotation, retention, evaluation and reporting, and are there location or redistribution restrictions?

One documented frame-to-ping-to-track example and a reference to the underlying mission log would help us assess feasibility. Redacted footprint comparisons are welcome. Please distinguish measured alignment from assumptions and identify records that are unavailable. Thank you for your assistance.

SIH 26057 Marine AI project team

## Internal evidence and attachments

**Verified locally.** Both registered checkpoint hashes matched their backup copies. All seven entries in the Phase 8.23 checksum index matched. We recounted the source boxes, Rec9 partition membership, processed manifest totals and candidate training exposure. The archive listing and in-memory reads of config.yaml and DATA/EstimatedState.csv supported the sensor details, navigation count and interval comparison. Archive-wide completeness was not certified.

**Requested evidence currently unavailable to this review.** Authoritative frame-to-acquisition crosswalks, mapped footprints, prior-use histories, timing validation and version-specific rights clarification remain outstanding. The provider can attest only to records it controls. The project must also check internal inspection and model-selection history.

**Inferences requiring confirmation.** A shared filename prefix could denote one recording or several exports. A keyless crop could share a mosaic parent. A camera timestamp could be numerically close to a sonar timestamp from a different clock. None of those observations establishes independence.

**Review attachments.** Use one ledger row per source version, image and checkpoint. Leave unavailable values blank or mark UNKNOWN. Record NO exposure only with a traceable comparison, and cite the supporting record. The checklist applies to every proposed acquisition group and the set as a whole.

- [Blank exposure ledger](phase-8.33-exposure-ledger-template.csv)
- [Independent acceptance qualification checklist](phase-8.33-independent-acceptance-qualification-checklist.md)

Local references: release docs/phase-8.30-readiness-and-evidence-consolidation.md, docs/phase-8.31-evaluation-data-qualification-audit.md and docs/phase-8.32-provenance-recovery-and-independent-data-acquisition-plan.md; dataset_manifests/phase_8_23/{crab_pot_manifest_v1.csv,pipeline_manifest_v1.csv,SHA256SUMS.txt}. Backup references under aiml/datasets/raw: ghostvision/README.md and {train,valid,test}/metadata.jsonl under ghostvision; subpipe/archive_contents.txt and subpipe/SubPipeMini2.zip.

**Outreach approval.** A project reviewer must verify the recipient's role, disclosure scope and sending channel before manual dispatch. No custodian identity, data availability or permission is presumed. No request has been sent.
