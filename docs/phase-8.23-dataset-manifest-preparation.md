# Phase 8.23 - Dataset manifest preparation

Prepared two deterministic v1 inventories in [dataset_manifests/phase_8_23](../dataset_manifests/phase_8_23/README.md). Filter exact split assignments before use. No checkpoint evaluation, inference or training took place. No dataset files, labels, weights or YAML were written.

## Crab-Pot

| Assignment | Images | Annotated | Empty | Objects |
|---|---:|---:|---:|---:|
| train | 3529 | 2741 | 788 | 4864 |
| validation | 749 | 601 | 148 | 955 |
| candidate_test | 773 | 586 | 187 | 1024 |
| reserved | 1623 | 1198 | 425 | 2467 |

Suitable for new recording-key-disjoint development from initialization with verified clean lineage. Candidate test has 699 legacy training images and lacks survey-level provenance. It is NOT INDEPENDENTLY EVALUATED and NOT QUALIFIED for existing-checkpoint acceptance. Reserved rows are excluded from development.

## Pipeline

| Assignment | Images | Annotated | Empty | Objects |
|---|---:|---:|---:|---:|
| train | 1351 | 968 | 383 | 1025 |
| validation | 437 | 266 | 171 | 266 |
| excluded_guard | 120 | 0 | 120 | 0 |
| reserved_late | 50 | 28 | 22 | 28 |

DEVELOPMENT ONLY. There are zero qualified independent test images. The 60-second guard reproduces the pilot but 243 validation frames still have close visual hashes in training. Keep both bands identifiable; see split summary JSON for per-band counts.

## Verification and next phase

Every referenced image and label passed pairing, SHA-256 and annotation checks. Aggregate dataset hashes match Phase 8.20. The Phase 8.22 findings were available in conversation; its named local report was absent. No substitute 8.22 file was created. See [validation report](../dataset_manifests/phase_8_23/manifest_validation_report.md) and [checksums](../dataset_manifests/phase_8_23/SHA256SUMS.txt).

Next, validate a manifest-aware loader in read-only dry-run mode, asserting exact eligibility filters and exclusion counts. Review Crab-Pot recording aliases and Baycove provenance, and obtain independent Pipeline survey/pass evidence before acceptance testing.
