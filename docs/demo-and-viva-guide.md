# Capstone Demonstration and Technical Viva Guide

**Project:** AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery

This guide supports an academic demonstration of the two currently registered detection tasks. The application is a prototype for image-based decision support and review. It does not detect marine debris in general, make autonomous recovery decisions, or provide a complete survey/telemetry system.

## 1. Project overview

Side-scan sonar (SSS) produces acoustic imagery of the seafloor and targets from a towfish or sonar platform. It is useful for survey contexts where optical imagery may be limited, but sonar images have their own noise, contrast, geometry, and interpretation challenges. In this project, computer vision applies object detection to selected SSS image frames and returns class labels, confidence scores, and image-space bounding boxes.

The current semester implementation contains two independent, single-class YOLO detectors:

- **GhostVision / crab_pot:** detects the Crab-Pot class.
- **SubPipeMiniSSS / pipeline:** detects the Pipeline class.

The intended user is an analyst or evaluator reviewing model outputs on sonar images. The output can help locate candidate targets for human review; it is not a verified geospatial record, physical measurement, automatic salvage instruction, or claim of field-ready performance.

### Current scope and proposed scope

| Current implementation | Proposed future work, not currently implemented |
|---|---|
| Two registered model IDs, each with one class. | Add further sonar datasets and models next semester, subject to data provenance and evaluation. |
| PNG/JPG/JPEG/BMP/WebP image upload through the web application. | XTF/JSF ingestion, stream processing, acoustic telemetry, and survey-track integration. |
| Threshold-configurable YOLO prediction with bounding boxes. | Survey-aware holdout design, broader independent testing, and model-specific threshold review. |
| FastAPI response and React visualization of returned detections. | Authentication, rate limiting, deployment hardening, and production monitoring. |
| One active model at a time with CUDA/CPU inference behavior managed by AIML code. | Additional model/version management and an auditable model release process. |

## 2. End-to-end technical architecture

The project flow is:

1. Side-scan sonar imagery and annotations are prepared into model-specific datasets.
2. Conversion scripts produce YOLO labels and dataset YAML files.
3. Ultralytics YOLO training runs save checkpoints and run records.
4. The centralized registry maps model IDs to checkpoint paths, class names, dataset labels, and inference sizes.
5. The inference manager loads a requested model, applies thresholds, and returns shared detection objects.
6. FastAPI validates an uploaded image and request parameters, calls the manager, and returns JSON.
7. React displays the selected original image and overlays backend detections.

```mermaid
flowchart LR
    A[Side-scan sonar imagery and annotations] --> B[Dataset conversion and YOLO splits]
    B --> C[Ultralytics YOLO training]
    C --> D[Checkpoint and run records]
    D --> E[Central model registry]
    U[User image and model settings] --> F[React application]
    F -->|multipart request| G[FastAPI validation]
    G --> E
    E --> H[Inference manager]
    H --> I[One active YOLO model]
    I --> H
    H -->|Detection objects| G
    G -->|JSON detections| F
    F --> J[Original image with scaled boxes and result table]
```

| Layer | Responsibility |
|---|---|
| AIML | Dataset converters, training records, registry, inference manager, and common detection representation. |
| Backend | FastAPI routes, file/content/threshold validation, checkpoint availability reporting, inference invocation, and response serialization. |
| Frontend | Dynamic model selection, image upload, confidence/IoU controls, API requests, result/error states, and detection visualization. |

The manager loads a model on demand and keeps one active at a time. It selects CUDA when available, otherwise CPU. CUDA out-of-memory has a CPU retry path. These behaviors are in the implementation; automated manager tests simulate the device and OOM branches with fakes.

## 3. Dataset and model comparison

| Item | GhostVision crab_pot | SubPipeMiniSSS pipeline |
|---|---|---|
| Dataset purpose | Side-scan sonar imagery annotated for derelict Crab-Pot detection. | HF/LF side-scan sonar imagery annotated for Pipeline detection. |
| Implemented class | Crab-Pot (class 0). Source category Maybe-Crab-Pot is excluded by the converter. | Pipeline (class 0). |
| Processed splits | Train 5,721; validation 555; test 398 (6,674 total). | Train 1,594; validation 179; test 185 (1,958 total). |
| Split evidence | Source dataset’s train/valid/test organization mapped to train/val/test. | Filename MD5 assignment approximately 80/10/10; not documented as survey-sequence separated. |
| Image preparation | Source images copied as-is. Pixel boxes are clipped and converted to normalized YOLO center coordinates. | Source PBM images converted to grayscale PNG. COCO pixel xywh boxes converted to normalized YOLO center coordinates. |
| Training/inference image size | Training/inference size 512; source dimensions vary. | Training/inference size 640; source dimensions vary. |
| Recorded training configuration | YOLOv8n; requested 50 epochs, batch 2, patience 10, pretrained, optimizer auto, seed 0, deterministic, AMP, device 0. CSV contains 33 epochs. | YOLOv8n; 30 epochs, batch 1, patience 8, pretrained, optimizer auto, seed 0, deterministic, AMP, device 0. |
| Registered checkpoint | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt |
| Phase 5 validation result | At confidence 0.05: 1,306 detections, 701 TP, 605 FP, 574 FN; P=0.537, R=0.550, F1=0.543. This was the highest F1 among thresholds 0.05, 0.10, 0.15, 0.25 in that evaluation. | At confidence 0.25: 179 validation images, 121 annotated images, 124 GT boxes and 124 predictions; TP=116, FP=8, FN=8; P=R=F1=0.935. |
| Other recorded evaluation | No checkpoint-linked held-out test report was identified. | Historical test report: 185 images, 129 instances; P=R=0.992, mAP@0.50=0.995, mAP@0.50:0.95=0.748. It lacks checkpoint hash and reproducible evaluation command. |
| Main limitations | Low recall at production default confidence 0.25 in the Phase 5 threshold evaluation: only 5 detections against 1,275 GT boxes (4 TP, 1 FP, 1,271 FN; F1=0.006). Validation results do not establish test/generalization performance. | Smaller validation/test samples. Filename-level splitting does not establish independent survey-track generalization; the historical report itself warns about possible split leakage/generalization. |

### How to describe metrics accurately

- **Precision** is TP / (TP + FP); it answers what fraction of predicted detections matched a target under the evaluation’s matching rule.
- **Recall** is TP / (TP + FN); it answers what fraction of ground-truth targets were found.
- **F1** is the harmonic mean of precision and recall.
- **mAP** summarizes precision-recall performance across confidence levels and specified IoU criteria. It is not classification accuracy.
- The GhostVision Phase 5 threshold table used class-aware matching at IoU ≥ 0.50 and NMS IoU 0.45. It evaluated 555 labelled validation images, 502 positive images, and 1,275 GT boxes.
- The SubPipe Phase 5 figures are validation results at confidence 0.25. The retained evaluation record does not identify a checkpoint hash or a reproducible command.
- The older SubPipe test report is a **historical test report**, not a verified score for the current registered checkpoint. Do not combine it with Phase 5 validation results.
- The saved training CSV metrics are also validation metrics. They are not test metrics and the CSV rows are not tied to checkpoint hashes in the repository.
- Production confidence defaults remain 0.25 and IoU 0.45. The GhostVision threshold sweep did not change the production default.

## 4. Live demonstration script (approximately 9 minutes)

The two image paths below were verified to exist, open successfully, and have non-empty label files in the processed validation set. They are candidate genuine dataset inputs only; no prediction was run on them while preparing this guide. Do not promise that either image will produce a detection until you rehearse it with the actual backend/checkpoint.

- GhostVision candidate: **aiml/datasets/processed/ghostvision_yolo/images/val/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg** (JPEG, 640 × 640; paired validation label file is non-empty).
- SubPipe candidate: **aiml/datasets/processed/subpipe_yolo/images/val/HF_1693569397.779.png** (PNG, 5000 × 500; paired validation label file is non-empty).

| Time | What to show | What to say | Technical concept |
|---|---|---|---|
| 0:00–0:50 | Title and a representative sonar frame. | “This prototype applies two separately trained detectors to side-scan sonar imagery: Crab-Pot and Pipeline. It returns candidate boxes for a human reviewer; it is not a general debris detector.” | Problem framing and implemented scope. |
| 0:50–1:40 | End-to-end architecture diagram in this guide. | “Dataset preparation and training produce checkpoints. The registry identifies each model; the manager loads one model and returns detections to FastAPI, which the React page visualizes.” | Separation of AIML, API, and UI responsibilities. |
| 1:40–2:20 | Application in the browser; show health status and model list. | “The frontend fetches model metadata from the API. Health reports checkpoint availability separately from whether a model is currently loaded.” | REST endpoints, dynamic registry, lazy loading. |
| 2:20–2:45 | Select crab_pot and show dataset/class/image size. | “This entry is the GhostVision Crab-Pot detector, class Crab-Pot, configured for 512 input size.” | Registry metadata and single-class model. |
| 2:45–4:00 | Upload the verified GhostVision candidate and submit. | “The request sends the file, model ID, confidence and IoU values. These boxes and scores are whatever the backend actually returned. Here, the production defaults are confidence 0.25 and IoU 0.45.” | Multipart API and thresholds. Read the response; if it is empty, report that honestly. |
| 4:00–4:35 | Point to the returned image, overlay labels, and result table. | “The API returns pixel-space xyxy boxes and the original dimensions. The page converts coordinates to percentages so the overlay follows the displayed image.” | Coordinate systems and responsive scaling. |
| 4:35–5:00 | Switch the model selector to pipeline. | “The second detector is loaded on demand. The manager unloads the prior model before switching.” | One-active-model memory strategy. |
| 5:00–6:20 | Upload the verified SubPipe candidate and submit. | “This is the Pipeline model, configured for 640. I will describe only the detections actually returned for this image.” | Model-specific configuration; avoid conflating validation with this sample. |
| 6:20–7:00 | Explain the returned Pipeline boxes/confidences if present. | “The result table and overlay use the same backend response; confidence is a model score, not a probability of field recovery.” | Interpretation of scores and outputs. |
| 7:00–7:40 | Show a valid image that returns no detections, if verified during rehearsal; otherwise explain the empty state and the mocked test coverage. | “A successful empty response is displayed as no detections. We do not add example boxes. This specific empty result is only a real inference example if it was produced by the selected checkpoint.” | Empty-result behavior and evidence discipline. |
| 7:40–9:00 | Summarize limitations and next steps. | “GhostVision’s Phase 5 validation showed low recall at the unchanged default threshold. SubPipe validation was stronger on a small split, while its historical test report is not tied to the current checkpoint. Broader independent data, provenance-bound evaluation, and deployment security remain future work.” | Evaluation provenance, limitations, planned scope. |

**Empty-result rehearsal note:** no specific real zero-detection image was verified while preparing this guide. A validation image with an empty label file is not guaranteed to produce zero model detections. Verify a real inference first; otherwise demonstrate the UI behavior as implementation/test coverage, not as a live model result.

## 5. Technical viva questions and concise answers

1. **What is side-scan sonar?**  
   It is an acoustic imaging method that forms port/starboard views of the seabed and objects from reflected sound energy.

2. **Why use sonar rather than ordinary RGB images?**  
   The project’s input is side-scan sonar; acoustic imagery can support seabed surveys where optical visibility is limited. The model is trained for these sonar images, not ordinary photos.

3. **What does the current system detect?**  
   Two classes through separate models: Crab-Pot and Pipeline.

4. **Does it detect all marine debris or anomalies?**  
   No. The current registry contains only those two one-class detectors.

5. **What is the role of image preprocessing?**  
   Dataset converters prepare annotations and image formats for YOLO. GhostVision images are copied as-is; SubPipe PBM images become grayscale PNG. No CLAHE/slant-range operation is in the live prediction workflow.

6. **What annotation format is used for training?**  
   YOLO normalized center format: class ID, normalized center x/y, normalized width/height.

7. **What is YOLO object detection?**  
   A model predicts object classes, confidence scores, and bounding boxes in one detection pipeline.

8. **What architecture is used here?**  
   The recorded training arguments identify YOLOv8n with Ultralytics. The registry loads the saved trained checkpoint through Ultralytics.

9. **What do bounding-box coordinates mean?**  
   Backend detections use pixel-space x1, y1, x2, y2 corners in the source image coordinate system. YOLO training labels use normalized center/width/height values.

10. **What is confidence?**  
    A model score for a detection candidate. It is not a calibrated probability that an object exists in the real world.

11. **What does the confidence threshold do?**  
    It filters out predictions below the chosen score. Raising it usually reduces reported boxes and can reduce recall; lowering it can increase both detections and false positives.

12. **What is IoU?**  
    Intersection over Union measures overlap between two boxes as intersection area divided by union area.

13. **What is NMS IoU?**  
    Non-maximum suppression uses overlap to remove redundant boxes. In this API the request IoU threshold is passed to Ultralytics prediction as its NMS IoU setting.

14. **What is precision?**  
    TP / (TP + FP). It measures the fraction of predicted detections counted as true positives under the selected matching protocol.

15. **What is recall?**  
    TP / (TP + FN). It measures the fraction of ground-truth objects detected.

16. **What is F1?**  
    The harmonic mean of precision and recall, useful when both missed objects and false alarms matter.

17. **What is mAP?**  
    Mean Average Precision aggregates precision-recall behavior across classes and, for mAP@0.50:0.95, across IoU thresholds. It is not accuracy.

18. **Why is GhostVision validation performance lower?**  
    The recorded Phase 5 sweep shows a precision/recall trade-off: at 0.05, P=0.537 and R=0.550; at default 0.25, only 4 of 1,275 boxes were TP and recall was 0.003. The evidence shows the performance issue but does not establish its cause.

19. **Why not change GhostVision’s default to 0.05?**  
    The evaluated 0.05 threshold had the best F1 among four tested values, but it also produced 605 false positives. The production default remains 0.25 pending a reviewed threshold decision.

20. **Why is SubPipe validation result stronger?**  
    The Phase 5 record reports P=R=F1=0.935 at confidence 0.25 on 179 validation images and 124 boxes. It is a small validation sample; the difference alone does not prove the model will generalize better.

21. **Can the historical SubPipe test score be attributed to the current checkpoint?**  
    Not conclusively. The report lacks the checkpoint hash and reproducible command.

22. **How were the datasets split?**  
    GhostVision’s existing train/valid/test organization was mapped to train/val/test. The SubPipe converter uses a filename MD5 split near 80/10/10, not a verified survey-sequence split.

23. **What is data leakage and why is it a concern?**  
    Related or near-duplicate observations across train and evaluation splits can make results optimistic. The SubPipe historical report warns that split leakage/generalization need investigation; the split script does not document track-level grouping.

24. **What is overfitting?**  
    A model can fit training data patterns without performing well on independent scenes. Independent survey-level data and evaluation are needed to assess this risk.

25. **Why use separate models?**  
    The datasets and target classes differ. The registry chooses the corresponding checkpoint and class mapping rather than treating them as a shared multi-class model.

26. **What is CUDA and what happens without it?**  
    CUDA enables supported NVIDIA GPU computation. The inference manager uses CPU when CUDA is unavailable; CUDA out-of-memory during loading/prediction triggers a CPU retry.

27. **How are models switched without retaining both in memory?**  
    The manager keeps one active model, unloads it on a switch, collects garbage, and attempts to clear CUDA cache before loading the next model.

28. **What is FastAPI responsible for?**  
    It validates uploaded files and request parameters, exposes health/model/predict routes, calls the inference manager, and returns JSON detections.

29. **How does React connect to FastAPI?**  
    The API service reads VITE_API_URL (default localhost:8000), fetches models/health, and sends prediction fields in multipart FormData. The page renders the response.

30. **What happens when there are no detections or the backend is unavailable?**  
    An empty detection array is shown as an empty result. API failures are shown as errors; the frontend does not create synthetic predictions.

31. **Can the user type any model ID in the browser?**  
    No. The UI selector is populated from GET /models. The backend API accepts a model_id field and rejects unregistered IDs.

32. **What is the most important next evaluation improvement?**  
    Run reproducible evaluation scripts against identified checkpoint hashes on independent, survey-aware data, report class/count/matching protocols, and review confidence thresholds before changing defaults.

33. **Is the application production-secure?**  
    It validates files and thresholds and has configurable CORS, but it has no authentication or rate limiting. It is not documented as production-hardened.

## 6. Limitations and proposed future work

### Current limitations

- GhostVision Phase 5 validation results show low recall at the unchanged production confidence default 0.25. The best F1 in the tested sweep was at 0.05, with many false positives.
- SubPipe validation and test sets are comparatively small. A filename-based split does not establish survey-leg independence.
- Historical SubPipe test metrics and Phase 5 evaluation records do not include checkpoint hashes and reproducible commands tying all scores to the registered weights.
- First prediction may take longer because model loading is lazy. The frontend allows up to 120 seconds for prediction requests. No exact first-run latency is guaranteed.
- GPU availability and memory affect runtime. The UI has no device selector; the manager chooses CUDA/CPU and only retries CPU on the implemented fallback conditions.
- The backend has no authentication or rate limiting and uses development CORS defaults.
- The UI offers the two registry-backed models; there is no arbitrary model-ID text entry.
- The application does not implement XTF/JSF ingestion, acoustic telemetry, physical height estimation, TensorRT deployment, cloud sync, human review workflow, or automatic retraining.
- Additional sonar datasets/models are proposed for next semester, not part of the current implementation.

### Reasonable future improvements

- Add new datasets/models only with documented sources, licenses, annotations, class definitions, and split methodology.
- Create reproducible evaluation scripts and reports tied to checkpoint hashes; keep validation and held-out test results separate.
- Design survey/sequence-aware holdouts and evaluate across distinct sonar scenes.
- Review and select thresholds using validation data and a declared precision/recall objective; do not adjust production defaults from the test set.
- Add backend dependency locking, deployment-specific CORS, authentication, rate limits, monitoring, and secure storage controls before external deployment.
- Improve first-load user feedback and make device/runtime status explicit without claiming hardware behavior that was not observed.
- Treat XTF/JSF, telemetry, geometry correction, field deployment, and additional classes as separate future engineering projects.

## 7. Presentation checklist

### Before the demonstration

- [ ] Read the current project overview and note the two supported classes only.
- [ ] Confirm the registered GhostVision and SubPipe checkpoints exist at the paths in docs/data-models-and-evaluation.md.
- [ ] Confirm the genuine labelled validation image files listed in the demonstration script remain available.
- [ ] Rehearse each prediction with the actual backend/checkpoint; record what actually happens, including zero detections or errors.
- [ ] Do not treat an empty annotation label as proof that the model will return no detections.
- [ ] Confirm the API origin is http://localhost:8000 and frontend origin is http://localhost:5173, or configure CORS for the exact origins.
- [ ] Keep the approved reproducibility guide available: docs/reproducibility-and-testing.md.

### Backend and frontend startup

- [ ] Start FastAPI from the backend directory using the existing .venv.
- [ ] Check GET /, GET /health, and GET /models.
- [ ] Confirm checkpoint_available for both registry entries; note whether model_loaded is still false.
- [ ] Start Vite with VITE_API_URL=http://localhost:8000.
- [ ] Open the frontend at http://localhost:5173.
- [ ] Confirm the API is online and the model selector loads entries.

### Image selection

- [ ] Use genuine sonar images from the appropriate processed validation dataset.
- [ ] GhostVision input should be a Crab-Pot validation image; SubPipe input should be a Pipeline validation image.
- [ ] Upload PNG, JPG, JPEG, BMP, or WebP; stay under the 15 MiB limit.
- [ ] Show the uploaded image and the actual API response. Do not manually add boxes or substitute synthetic canvas content.
- [ ] Keep confidence/IoU values visible and explain any changes. Defaults are 0.25 and 0.45.

### GPU, network, and browser checks

- [ ] Check GPU visibility before the demo with nvidia-smi and the environment’s PyTorch CUDA status. Do not infer the device from GPU presence alone; read the API prediction response device field.
- [ ] Keep backend and frontend in separate terminals and watch their logs.
- [ ] Use a browser origin allowed by backend CORS, normally http://localhost:5173.
- [ ] The first prediction may include lazy checkpoint loading. Allow the configured request timeout; do not report an unfinished request as a prediction.
- [ ] If inference times out, explain the limitation and use only a separately rehearsed CPU execution path if one is available. There is no in-app device toggle, and slowness alone does not trigger CPU fallback.
- [ ] If FastAPI becomes unavailable, show the UI error, restore the backend, and retry only if time allows. There is no synthetic prediction fallback.

### Empty-result and closing checklist

- [ ] Use a valid image that actually returns an empty detections array if a real example was verified in rehearsal.
- [ ] If no real zero-detection example is verified, describe the empty-state behavior and its mocked test coverage; do not claim a live empty inference.
- [ ] State validation results as validation, and label historical SubPipe test results as historical/unlinked to the current checkpoint.
- [ ] Close the presentation by stating current limitations and proposed work.
- [ ] Stop backend/frontend processes with Ctrl+C.
- [ ] Leave project files, datasets, checkpoints, node_modules, virtual environments, and staging directories intact.

## 8. Source and provenance notes

Prepared from:

- docs/data-models-and-evaluation.md
- docs/api-and-frontend.md
- docs/reproducibility-and-testing.md
- AIML registry and inference manager
- Dataset YAMLs, conversion scripts, training arguments/result CSVs, and evaluation report referenced in the AIML documentation
- Backend and frontend source/test descriptions in the API/frontend documentation

The two sample image paths in this guide were checked for existence, successful Pillow opening, image format/dimensions, and paired non-empty validation label files. This guide preparation did **not** run model inference, browser verification, tests, or generate screenshots. No live detection result is implied by the sample paths.



## Appendix: Evaluation detail for viva questions

### GhostVision Phase 5 validation threshold sweep

This is the previously reported validation evaluation, not a new run. It used 555 labelled images, 502 positive images, 1,275 ground-truth boxes, class-aware matches at IoU ≥ 0.50, and NMS IoU 0.45.

| Confidence | Detections | TP | FP | FN | Precision | Recall | F1 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.05 | 1,306 | 701 | 605 | 574 | 0.537 | 0.550 | 0.543 |
| 0.10 | 757 | 527 | 230 | 748 | 0.696 | 0.413 | 0.519 |
| 0.15 | 456 | 339 | 117 | 936 | 0.743 | 0.266 | 0.392 |
| 0.25 | 5 | 4 | 1 | 1,271 | 0.800 | 0.003 | 0.006 |

### Saved training-run validation CSV rows

These are recorded training-validation metrics, not test scores and not independently rerun checkpoint evaluations.

| Model | Row described | Precision | Recall | mAP@0.50 | mAP@0.50:0.95 |
|---|---|---:|---:|---:|---:|
| GhostVision | Highest recorded mAP@0.50:0.95 row, epoch 23 | 0.52915 | 0.42667 | 0.41344 | 0.14338 |
| GhostVision | Last recorded row, epoch 33 | 0.49433 | 0.37333 | 0.36245 | 0.11646 |
| SubPipeMiniSSS | Highest recorded mAP@0.50:0.95 row, epoch 29 | 0.99825 | 0.93548 | 0.99054 | 0.76462 |
| SubPipeMiniSSS | Last recorded row, epoch 30 | 0.99905 | 0.93548 | 0.98266 | 0.76096 |

### Historical SubPipeMini2 test-report timings

The historical report also records preprocessing 0.8 ms/image, inference 10.9 ms/image, and postprocessing 1.3 ms/image on an RTX 3050 Laptop GPU (4 GB VRAM). The report does not identify a checkpoint hash or reproducible evaluation command; do not present these as verified timing for the currently registered checkpoint.


### Pre-demo hardware probe (no model inference)

From the repository root, these commands inspect GPU visibility only; they do not load a checkpoint:

```powershell
Set-Location 'G:\My Drive\Projects_LPU\SIH_26057_Underwater_Detection'
nvidia-smi
.\.venv\Scripts\python.exe -c "import torch; available = torch.cuda.is_available(); print('CUDA available:', available); print(torch.cuda.get_device_name(0) if available else 'CPU mode')"
```

The backend prediction response’s device field is the evidence for which device handled an actual request.

### Metric source paths

- Saved GhostVision training-validation rows: runs/detect/training_results/ghostvision_yolo_baseline/results.csv.
- Saved SubPipeMiniSSS training-validation rows: runs/detect/runs/detect/subpipe_pipeline_baseline/results.csv.
- Historical SubPipeMini2 test report: aiml/outputs/evaluation/subpipe_test_results.txt.
- Phase 5 validation figures and provenance caveats: docs/data-models-and-evaluation.md.

## Related documentation

- [Project overview](../README.md)
- [Data, models, and evaluation provenance](data-models-and-evaluation.md)
- [Backend API and frontend integration](api-and-frontend.md)
- [Reproducibility and testing](reproducibility-and-testing.md)
- [Future model extensibility](future-model-extensibility.md)


