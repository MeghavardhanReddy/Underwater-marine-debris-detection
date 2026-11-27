# Future Model Extensibility

This document describes what the current application can accommodate and outlines a proposed process for adding approximately three to four additional sonar datasets/models next semester. It does not add models or change the current application.

## Current scope

The registry currently contains two single-class Ultralytics YOLO detection models:

| Model ID | Name | Dataset label | Classes | Image size | Checkpoint |
|---|---|---|---|---:|---|
| crab_pot | GhostVision Crab-Pot Detector | GhostVision | Crab-Pot | 512 | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt |
| pipeline | SubPipeMiniSSS Pipeline Detector | SubPipeMiniSSS | Pipeline | 640 | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt |

The next-semester datasets and model names have not yet been selected. Nothing in this guide represents those models as trained or registered.

## Existing modular boundaries

| Concern | Current implementation | Current limitation |
|---|---|---|
| Model configuration | aiml/src/inference/registry.py defines frozen ModelConfig entries in an immutable MappingProxyType keyed by model_id. | Entries are Python source configuration. There is no external registry service or data-driven discovery of arbitrary checkpoint files. |
| Dataset metadata | Each entry has a dataset string, plus a task string that defaults to detect. | It does not contain dataset provenance, split manifests, preprocessing recipes, evaluation reports, or license data. |
| Checkpoint path | Each entry has a checkpoint string. Relative paths resolve against the project root; absolute paths are allowed. | A configured path must still exist locally. Checkpoints are ignored by Git and are not fetched by the registry. |
| Class mapping | class_names is a tuple. The manager compares the loaded checkpoint’s names to the configured names and rejects a mismatch. | The current inference path expects the checkpoint’s class-name mapping to be exposed in the format supported by the manager. |
| Model loading | aiml/src/inference/manager.py accepts a registry and optional model_loader callable. Its default loader constructs Ultralytics YOLO from the checkpoint path. | The default implementation is YOLO-specific. The optional loader parameter is not a complete public adapter/plugin system. |
| Inference execution | The manager passes source path, confidence, IoU, image size, and device to the active model’s predict method. It reads box coordinates, class IDs/names, and confidence from Ultralytics-style results. | It currently implements bounding-box object detection. Different APIs or outputs need adaptation. |
| Detection output | aiml/src/inference/detection.py returns class_id, class_name, confidence, and pixel-space xyxy coordinates. FastAPI adds a response-local detection ID. | The shared type does not represent segmentation masks, keypoints, oriented boxes, or classification-only results. |
| Backend API | backend/app/main.py uses the registry for /models, /health, model-ID validation, names, image sizes, and checkpoint availability. /predict passes the requested model and thresholds to the manager. | It assumes the manager returns the shared Detection type and uses the same supported image-upload contract. |
| Frontend selection | SonarAnalysis loads /models dynamically and builds its selector from the returned entries. It displays name, dataset, class names, image size, and checkpoint availability. | Users cannot enter arbitrary model IDs; only IDs returned by the backend are selectable. ModelEvaluation is a static report page and does not automatically gain evaluation records for new models. |

The legacy aiml/src/inference/predict.py class SonarPipelineDetector is a pipeline-only compatibility wrapper around the manager. The FastAPI application uses InferenceManager directly.

### Current loading and switching behavior

1. FastAPI creates one shared InferenceManager for the process. Importing the application does not load model weights.
2. The registry entry is selected by model_id. The manager resolves its checkpoint and requires the file to exist before loading.
3. The default loader constructs an Ultralytics YOLO model. The manager moves it to the selected device and checks that checkpoint class names exactly match the registry.
4. The first prediction loads the requested model on demand. If that model is already active, the manager reuses it.
5. On a switch, the manager drops the old model, attempts to move it to CPU, collects garbage, and attempts to clear the CUDA cache before loading the new model. A lock serializes load, predict, and unload operations.
6. CUDA is selected when PyTorch reports it available; otherwise CPU is used. CUDA out-of-memory during load or prediction triggers the implemented CPU retry. This does not guarantee that a model that fails on GPU will meet latency or memory expectations on CPU.
7. Each call supplies the configured image size and thresholds. Detection outputs are sorted by confidence and returned in the common detection format.

## Proposed workflow for adding each future model

The following is a **proposed next-semester workflow**, not an automated capability currently provided by the application.

1. **Select and inspect the dataset.** Record the source, permitted use/license, collection context, sonar modality, file formats, and known limitations.
2. **Define classes and labels.** Specify class IDs/names, annotation conventions, coordinate format, and rules for ambiguous or difficult targets.
3. **Prepare split manifests.** Count images, positive images, and instances per class. Keep train, validation, and test roles distinct. Where survey/recording metadata permits, group related frames so the same survey leg does not leak across splits.
4. **Choose and document preprocessing.** Record grayscale conversion, resizing/cropping, contrast or geometry operations, channel assumptions, and whether transforms occur at training time or inference time.
5. **Train independently.** Save the exact code/configuration, framework/package environment, seed, requested and completed epochs, hardware, and output run directory.
6. **Evaluate on validation data.** Report per-class precision, recall, F1 and mAP with confidence, IoU matching, NMS, and image-size settings. Choose candidate thresholds using validation data only.
7. **Evaluate once on held-out test data.** Keep test metrics separate from validation tuning. Document any duplicate/sequence concerns and the exact test manifest.
8. **Validate the checkpoint.** Confirm the file loads, class IDs/names and output format match the intended model, and a controlled inference returns structurally valid outputs. Record the checkpoint’s SHA-256 digest.
9. **Register the model.** Add a ModelConfig entry with a unique model_id, display name, checkpoint path, ordered class_names, image_size, dataset label, and task. The source registry must be updated; it does not scan for new weights automatically.
10. **Confirm availability and loading.** Verify the file exists at the resolved path, /models reports checkpoint_available, and the manager loads the model with a matching class mapping.
11. **Test switching and resource behavior.** Exercise current→new and new→current switching, CPU fallback, GPU OOM handling where safely testable, and model close/unload. Record actual timing/device/memory observations.
12. **Verify API and browser integration.** Confirm /models exposes the entry, /predict accepts it, response detections match the shared schema, and Sonar Analysis selects and renders it. Update evaluation documentation/page if new evaluation results are to be displayed.

A new dataset/model must not be presented as supported merely because its checkpoint file exists. The complete path—from data and class mapping through prediction, API response, and displayed output—must be verified.

## Future multi-dataset architecture

The diagram shows a proposed extension of today’s registry-driven YOLO detector. Dashed links mark future additions; they are not currently populated models or training services.

```mermaid
flowchart LR
    D1[GhostVision dataset] --> P1[GhostVision preparation and training]
    D2[SubPipeMiniSSS dataset] --> P2[SubPipe preparation and training]
    DN[Future sonar datasets] -. proposed .-> PN[Independent future preparation and training]
    P1 --> C1[crab_pot checkpoint]
    P2 --> C2[pipeline checkpoint]
    PN -. proposed checkpoints .-> CN[Future checkpoints]
    C1 --> R[Central Python model registry]
    C2 --> R
    CN -. future registration .-> R
    U[React model selector] --> F[FastAPI request]
    F --> R
    R --> M[Shared inference manager]
    M --> Y[Ultralytics YOLO detection model]
    Y --> M
    M --> F
    F --> U
```

For a compatible model, the intended extension point is a new registry entry pointing at a separately trained checkpoint. FastAPI and the frontend already obtain model choices from /models and use a shared detection response. This is registration-time extensibility, not automatic discovery or runtime editing of the registry.

The current manager’s default loader and prediction/result handling are specifically Ultralytics YOLO detection. A different architecture should not be assumed to work by adding only a registry row. It may require a model adapter that presents the expected load, device, prediction, class-name, and bounding-box interface—or changes to the manager/API contract if a shared detection adapter is not suitable.

## Hardware and resource considerations

The current target laptop has an NVIDIA RTX 3050 Laptop GPU with 4 GB VRAM. The inference design tries to limit memory use by keeping one model active and switching on demand.

- A registry image_size can differ by model; the current values are 512 and 640. This field sets the inference size passed to Ultralytics, not a complete per-dataset preprocessing pipeline.
- Model switching unloads the previous model and attempts Python/CUDA cleanup. Cleanup is best effort; GPU memory availability also depends on the process and other applications.
- CUDA OOM is caught for the recognized loading and prediction cases and retried on CPU. Other errors do not automatically trigger fallback. CPU fallback may be too slow or may still fail for a larger model.
- Adding larger backbones, higher input sizes, or additional active processes may exceed 4 GB VRAM. The current system does not guarantee all future models fit or run at an acceptable speed.
- The API response reports a device and elapsed time around the manager call. Health reports the active model/device. The application does not currently expose GPU memory telemetry, peak allocation, per-model cold/warm timing history, or a model queue dashboard.

Before accepting a larger model, measure checkpoint load time, first prediction time, subsequent prediction time, GPU memory before/after, CPU fallback behavior, and model-switch cleanup on the actual target hardware. Report observed conditions; do not infer capacity from checkpoint file size alone.

## Recommended dataset and evaluation policy

For every future dataset/model:

1. **Dataset quality:** record source, license/permission, sonar modality, image integrity, annotation format, class definitions, missing/ambiguous labels, and counts by split and class.
2. **Split design:** preserve a held-out test set. If survey, recording, route, or time identifiers exist, group splits by those identifiers where feasible. State when only image-level splitting is possible.
3. **Class imbalance:** report per-class image/instance counts and consider how rare classes affect precision/recall. Do not hide absent or underrepresented classes inside a single aggregate.
4. **Evaluation protocol:** specify image size, confidence threshold, NMS IoU, TP matching IoU, class-aware matching, maximum detections, and the exact dataset manifest.
5. **Metrics:** report per-class and aggregate precision, recall, F1, AP/mAP, detection counts, and relevant error examples. Include timing and device only when measured.
6. **Threshold selection:** choose candidate confidence thresholds on validation data using a stated operational objective. Freeze the choice before evaluating held-out test data.
7. **Independent testing:** report test metrics separately; do not use the test set to select model, confidence threshold, or preprocessing.
8. **Provenance:** record checkpoint SHA-256, training configuration/code revision, dataset/split manifest, library versions, evaluation command, and report timestamp. This makes it possible to connect reported numbers to a specific artifact.
9. **Comparison:** compare models on a shared, appropriately labelled evaluation protocol. Do not compare a validation score for one model with a historical test score for another as though they were equivalent.

## API and frontend implications

### What can remain stable for compatible detection models

- **GET /models** already reads entries from the central registry and exposes model ID/name, dataset, task, class names, image size, and checkpoint availability.
- **POST /predict** accepts a registry model_id, file, confidence threshold, and IoU threshold. The manager selects the model.
- The common detection response contains class ID/name, confidence, and xyxy bounding boxes. A compatible multi-class YOLO detector can use the same structure.
- Sonar Analysis fetches models dynamically, displays class names and image size, sends the selected ID, and renders returned boxes using the original image dimensions.

Adding a compatible detection model should not require a full UI redesign. It still requires deliberate registry, checkpoint, evaluation, integration, and documentation updates. The current model registry is source code; new IDs do not appear until an entry is added and the backend is restarted.

### Cases that may require implementation changes

| Future model/output | Why current path may not fit | Likely extension |
|---|---|---|
| Another Ultralytics YOLO bounding-box detector with compatible checkpoint/result API | Closest to current contract, but classes, image size, checkpoint format, and output names still need validation. | Registry entry plus model loading/switching/API/browser tests and a verified checkpoint. |
| Non-Ultralytics object detector | The default loader expects Ultralytics YOLO and manager reads its names and boxes result interface. | Model adapter or manager extension that maps load/device/predict/results into shared Detection objects. |
| Segmentation model | A mask is not represented by the current bbox-only Detection/API/UI schema. | Define mask output, upload/response format, rendering, and tests. |
| Classification-only model | It may return image-level class scores and no boxes. | Define a separate or generalized result contract and corresponding UI. |
| Oriented boxes, keypoints, tracking, or multiple frames | Current Detection and frontend render axis-aligned xyxy image boxes for a single uploaded image. | Add explicit typed output fields, backend validation/serialization, and matching visualization. |
| Model requiring special channels, geometry correction, or model-specific preprocessing | Registry has image_size but no preprocessing pipeline/configuration contract. | Add a documented preprocessing adapter and ensure identical, tested train/inference transforms. |

The task field is part of ModelConfig metadata but is currently set to detect and is not a general task-routing mechanism. The API response is a detection response; task metadata alone does not enable segmentation or classification.

## Final documentation index and remaining documentation risks

### Recommended reading order

| File | Reader use |
|---|---|
| README.md | Short project identification; expand later with links to setup and documentation. |
| docs/demo-and-viva-guide.md | Capstone narrative, demo sequence, viva questions, limitations, and presentation checklist. |
| docs/data-models-and-evaluation.md | Dataset, class mapping, training records, metrics, checkpoint paths/hashes, and evaluation caveats. |
| docs/api-and-frontend.md | FastAPI endpoints, validation, model integration, React prediction workflow, and current UI status. |
| docs/reproducibility-and-testing.md | Environment, install/start/test commands, Google Drive workaround, and reproducibility risks. |
| docs/future-model-extensibility.md | Current modular boundaries and proposed process for future compatible models/adapters. |

The root README currently contains only a project title and one-sentence description, so it does not yet point readers to the detailed documents or explain setup.

The separate **frontend/README.md** is materially outdated relative to the implementation. It claims React 18 (the package declares React 19), XTF input, active CLAHE/slant-range controls, acoustic telemetry, synthetic sonar inspection, five detection classes, benchmark metrics, TensorRT/FP16, and Jetson profiling. Those capabilities are not part of the current live prediction path and should not be repeated as implemented facts.

The existing docs also record unresolved provenance issues: GhostVision source README license statements conflict; the Phase 5 evaluations and historical SubPipe test report lack complete checkpoint/hash and reproducible-command linkage; SubPipe split design is filename-based rather than established survey-level isolation; backend dependencies are not fully pinned in a dedicated manifest. These are documentation/evidence gaps, not solved by adding future model IDs.

## Sources inspected

- aiml/src/inference/registry.py
- aiml/src/inference/manager.py
- aiml/src/inference/detection.py
- aiml/src/inference/predict.py
- backend/app/main.py
- frontend/src/services/api.js
- frontend/src/pages/SonarAnalysis.jsx
- frontend/src/pages/ModelEvaluation.jsx
- README.md
- docs/data-models-and-evaluation.md
- docs/api-and-frontend.md
- docs/reproducibility-and-testing.md
- docs/demo-and-viva-guide.md
- frontend/README.md

## Related documentation

- [Project overview](../README.md)
- [Data, models, and evaluation provenance](data-models-and-evaluation.md)
- [Backend API and frontend integration](api-and-frontend.md)
- [Reproducibility and testing](reproducibility-and-testing.md)
- [Demonstration and technical viva guide](demo-and-viva-guide.md)

