# Phase 8.25 — GhostVision Crab-Pot pre-training audit

7 December 2026 · Windows release workspace · Read-only preflight

**Decision: hold for approval.** The manifest, checkpoint identity and basic CUDA checks passed. Initializing from the registered GhostVision weights would make this a continuation experiment. **516 of 749 validation images (68.9%) belonged to the initializer's configured training population.** Use validation scores from such a run only as development diagnostics. Available system RAM was low, and no training-memory test was performed.

## Split identity and historical exposure

Rows were joined by unique full image filename to the backup's raw GhostVision train/valid/test metadata.jsonl records. The raw split, manifest legacy split and actual image/label directories agreed. All 6,674 filenames were accounted for. Both paths resolved inside the D: processed dataset; all 13,348 image/label SHA-256 values matched. YOLO rows had five fields, class 0 and the declared object count. Empty labels were retained. The Phase 8.23 checksum index matched its published digest, and all seven indexed artifacts verified. Crab-Pot CSV SHA-256: `e404e08f44212d9b498c9a7c5f75651cb7c136e1ec9e8cfaa2b8d810026bb6cc`.

| Proposed assignment | Images | Positive | Empty | Objects | Legacy train | Legacy validation | Legacy test |
|---|---:|---:|---:|---:|---:|---:|---:|
| Train | 3,529 | 2,741 | 788 | 4,864 | 3,453 | 0 | 76 |
| Validation | 749 | 601 | 148 | 955 | 516 | 0 | 233 |
| Candidate test | 773 | 586 | 187 | 1,024 | 699 | 0 | 74 |
| Reserved | 1,623 | 1,198 | 425 | 2,467 | 1,053 | 555 | 15 |

Validation overlap is concentrated in two recording keys: **Rec7 contributes 495 and Rec21 contributes 21** legacy training images. The remaining **233 are Rec9**, all from legacy test. The historical validation set was a different 555-image population, now wholly reserved. The historical P/R/mAP50/mAP50–95 values of 52.9/42.7/41.3/14.3 percent cannot establish an improvement on this validation set. Legacy membership documents exposure opportunity; individual optimizer-step ingestion logs are unavailable.

## Initializer and training lineage

Registered file: `D:\SIH_26057_Release_Candidate\runs\detect\training_results\ghostvision_yolo_baseline\weights\best.pt`. Size **6,486,570 bytes**. Current SHA-256 **3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68** matches the backup counterpart and the Phase 8.20 audit. Weights were read for hashing only.

The adjacent args.yaml identifies pretrained YOLOv8n initialized from trained_models/yolov8n.pt, the legacy GhostVision YAML, fraction 1.0, 512 input, batch 2, device 0 and 50 requested epochs. The CSV contains 33 epochs. The backup YAML declares images/train for training. Its stale G: root was read as text only. The backup mosaic launcher also references a legacy YAML. Calling that launcher directly would bypass manifest selection.

## Runtime snapshot

| Check | Observation |
|---|---|
| Interpreter | Release .venv, Windows x64 Python 3.11.4 |
| Installed stack | PyTorch 2.11.0+cu128, CUDA build 12.8, cuDNN integer version 91900, Ultralytics 8.4.198 |
| GPU | NVIDIA GeForce RTX 3050 Laptop GPU, driver 621.24; compute capability 8.6 and sm_86 included in PyTorch |
| Basic CUDA compatibility | torch.cuda.is_available() returned true; adding one to a two-element GPU tensor returned [2.0, 2.0] after transfer to CPU |
| VRAM | NVIDIA reported 4,096 MiB total, 3,962 MiB free. PyTorch reported about 3,306 MiB free after CUDA context initialization. These are separate snapshots. |
| System memory | 15.73 GiB usable total; 1.89 GiB available during the torch probe, 2.26 GiB on a later reading |
| Output disk D: | 164.76 GiB free of 217.05 GiB |
| Output location | experiments parent absent. Proposed experiments/ghostvision_yolov8n_manifest_512_phase825 unoccupied at inspection. Recheck immediately before creation. |
| Existing release run directories identified by args.yaml | runs/detect/training_results/ghostvision_yolo_baseline and runs/detect/runs/detect/subpipe_pipeline_baseline. phase_8_24 is a separate loader-validation directory. |

Two Windows loader workers may put considerable pressure on available RAM. Recheck RAM and VRAM before launch. Batch-1 training, validation memory peaks and two-worker stability remain untested. Any change of worker count should be documented and agreed before launch. Stop on CUDA OOM.

## Loader and cache boundary

Reviewed the Phase 8.23 README, Phase 8.24 adapter source and successful dry-run report. The adapter chooses only exact train and validation assignments, checks full membership and labels, disables image caching, and checks JPEG end markers before native verification. Candidate-test and reserved files were audited for integrity here; neither assignment enters the development loader. No loader or trainer was run in this preflight.

Phase 8.24 bypasses native label-cache reads and intercepts cache saves while preserving the version field in memory. Its process-local hooks surround dataset construction in a dry-run function and do not automatically apply to a trainer. Before any approved run, apply equivalent isolation to every train and validation construction, including the final best-checkpoint validation. Place any persisted caches, settings and outputs inside the new experiment directory. Keep the backup read-only. Verify effective path sets at the training entry point. A direct unadapted model.train call has not been cleared.

**Approval decision.** The requested initializer is eligible for a continuation study if the user accepts the 68.9% validation overlap. For a cleaner comparison on the manifest split, approve a separate experiment using generic initialization with documented lineage. Neither choice establishes survey-level independence. No source edit, experiment directory, package installation, checkpoint evaluation, inference or training occurred. The sole new file is this report.
