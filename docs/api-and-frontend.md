# Backend API and AIML Integration

This document describes the current backend implementation in **backend/app/main.py** and its connection to the shared AIML inference system. Frontend behavior is outside this phase.

## Architecture and request flow

FastAPI owns request parsing, upload and parameter validation, HTTP error mapping, and response formatting. It creates one process-wide InferenceManager; that manager uses the AIML registry to choose and load an Ultralytics YOLO checkpoint. The model manager returns shared Detection objects, which FastAPI serializes into the API response.

```mermaid
flowchart LR
    A[Multipart request] --> B[FastAPI route]
    B --> C[Validate fields, extension, size and image bytes]
    C --> D[Central model registry]
    D --> E[Shared inference manager]
    E --> F[Load or switch active YOLO model]
    F --> G[Ultralytics YOLO prediction]
    G --> H[Shared Detection objects]
    H --> I[FastAPI JSON response]
```

### Component responsibilities

| Component | Responsibility |
|---|---|
| backend/app/main.py | Creates the FastAPI app, configures CORS, defines endpoints, validates uploads and thresholds, calls the manager, maps failures to HTTP errors, and serializes predictions. |
| aiml/src/inference/registry.py | Defines immutable model configurations keyed by model ID, including model name, checkpoint path, class names, dataset, task, and inference image size. Resolves relative checkpoint paths against the project root. |
| aiml/src/inference/manager.py | Lazily loads the requested Ultralytics YOLO model, checks the checkpoint and class mapping, serializes load/predict/unload operations, switches between models, selects a device, applies per-request thresholds, handles CUDA out-of-memory fallback, and returns detections. |
| aiml/src/inference/detection.py | Defines the common detection value object and dictionary representation: class ID/name, confidence, and pixel-space x1, y1, x2, y2. |
| aiml/src/inference/predict.py | Keeps the pipeline-only SonarPipelineDetector compatibility wrapper. It delegates to InferenceManager; FastAPI calls the manager directly. |

The app initializes the manager at module import but does not load a checkpoint then. Model loading occurs when a prediction requests a model.

## Model registry and runtime integration

The current registry contains:

| Model ID | Display name | Dataset | Class names | Inference image size | Registered checkpoint |
|---|---|---|---|---:|---|
| crab_pot | GhostVision Crab-Pot Detector | GhostVision | ["Crab-Pot"] | 512 | runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt |
| pipeline | SubPipeMiniSSS Pipeline Detector | SubPipeMiniSSS | ["Pipeline"] | 640 | runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt |

The backend uses the registry for /models, /health, model-ID validation, display names, and checkpoint availability. The manager resolves and checks the selected checkpoint when loading, then verifies that the model’s class names match the registry.

The manager keeps at most one active model per process. On a model switch, it drops the prior model, attempts to move it to CPU, collects Python garbage, and clears the CUDA cache when available before loading the requested model. A lock serializes loading, prediction, and unloading.

For inference, the manager selects CUDA if PyTorch reports it available; otherwise it uses CPU. CUDA out-of-memory during loading retries on CPU. CUDA out-of-memory during prediction drops and reloads the selected model on CPU and retries once. Other exceptions do not trigger this fallback.

The manager passes the registry image size and request confidence/IoU thresholds to Ultralytics. It reads the returned xyxy box, class ID, class name, and confidence and returns Detection objects ordered by descending confidence. These are implementation behaviors. The tests use fake models and simulated device/OOM conditions; they do not exercise actual checkpoints.

## API endpoints

FastAPI’s interactive OpenAPI documentation is available at /docs.

### GET /

Returns static API information.

| Request | Details |
|---|---|
| Content type | None |
| Parameters | None |

Successful response fields:

| Field | Type | Meaning |
|---|---|---|
| message | string | API name |
| problem_statement | string | Project identifier |
| version | string | Application version |
| docs | string | OpenAPI UI path |
| health | string | Health endpoint path |
| models | string | Model-list endpoint path |
| predict | string | Prediction endpoint path |

Success status: 200.

### GET /health

Returns backend, manager, checkpoint, and active-model status. It does not load either model and does not claim a model is loaded merely because a checkpoint exists.

| Request | Details |
|---|---|
| Content type | None |
| Parameters | None |

Successful response fields:

| Field | Type | Meaning |
|---|---|---|
| status | string | ok when the manager exists and all registered checkpoints are available; otherwise degraded |
| backend_ready | boolean | Set to true by this route |
| model_manager_ready | boolean | Whether the shared manager object exists |
| model_loaded | boolean | Whether a model ID is active |
| active_model_id | string or null | Active registry ID, if any |
| device | string or null | Manager device when a model is active; otherwise null |
| available_model_count | integer | Number of registry checkpoint files that exist |
| registered_model_count | integer | Number of registry entries |
| models | array | Per-model status objects described under GET /models |

Success status: 200. Degraded state is reported in the response body; this route does not change the HTTP status to indicate degradation.

### GET /models

Returns entries derived from the centralized registry.

| Request | Details |
|---|---|
| Content type | None |
| Parameters | None |

Successful response has a models array. Each entry contains:

| Field | Type | Meaning |
|---|---|---|
| model_id | string | Registry key, currently crab_pot or pipeline |
| model_name | string | Display name |
| dataset | string | Dataset label |
| task | string | Registry task, currently detect |
| class_names | array of strings | Ordered class-name mapping |
| image_size | integer | Configured Ultralytics inference image size |
| checkpoint_available | boolean | Whether the resolved checkpoint exists when the route runs |

Success status: 200.

### POST /predict

Accepts one image and invokes the shared AIML manager.

| Request | Details |
|---|---|
| Content type | multipart/form-data |
| Required fields | file, model_id |
| Optional fields | confidence_threshold, iou_threshold |
| Defaults | Confidence 0.25; IoU 0.45 |
| Success status | 200 |

#### Multipart fields and validation

| Field | Type | Required | Default | Validation |
|---|---|---:|---:|---|
| file | Uploaded file | Yes | — | Extension must be PNG, JPG, JPEG, BMP, or WebP; content must decode as the matching image format; non-empty; at most 15 MiB (15 × 1024 × 1024 bytes). |
| model_id | Form string | Yes | — | Must exactly match a registry key. Unknown IDs return 404. |
| confidence_threshold | Form number | No | 0.25 | Finite and between 0 and 1 inclusive. |
| iou_threshold | Form number | No | 0.45 | Finite and between 0 and 1 inclusive. |

Thresholds are passed to the manager for that prediction request; they do not change the manager’s configured defaults.

#### Upload processing

The route sanitizes the client filename to its basename and checks the extension against an allowlist. It streams the body into a temporary file in chunks of up to 1 MiB and enforces the 15 MiB limit while reading. Pillow checks that the actual image format matches the extension, verifies the image, then loads it to obtain its original width and height. An extension alone is not treated as proof of image validity.

The temporary file is deleted in a finally block and the uploaded file handle is closed. Early manager, model-ID, and extension validation branches also close the upload handle. XTF is not supported.

#### Successful prediction response

The response contains:

| Field | Type | Meaning |
|---|---|---|
| success | boolean | true for a completed request |
| model_id | string | Requested registry ID |
| model_name | string | Registry display name |
| filename | string | Sanitized uploaded basename |
| image_size | object | Original uploaded dimensions with integer width and height |
| inference_time_ms | number | Milliseconds around the manager predict call, rounded to two decimal places |
| device | string | Manager device after prediction, such as cuda or cpu |
| detections | array | Zero or more detections; an empty result is [] |

Each detection contains:

| Field | Type | Meaning |
|---|---|---|
| id | string | Response-local sequential ID formatted DET-01, DET-02, and so on |
| class_id | integer | Model class index |
| class_name | string | Model class label |
| confidence | number | Confidence score on a 0–1 scale |
| bbox | object | x1, y1, x2, y2 coordinates |

The manager reads Ultralytics boxes.xyxy; the API does not normalize box coordinates. They are pixel-space top-left and bottom-right corners in the source image coordinate system. image_size reports uploaded dimensions, not the configured inference image size.

#### Sample multipart request

```bash
curl -X POST "http://localhost:8000/predict" \
  -F "file=@sonar-image.png;type=image/png" \
  -F "model_id=crab_pot" \
  -F "confidence_threshold=0.25" \
  -F "iou_threshold=0.45"
```

#### Representative response shape

This is an illustrative schema example, not evidence of a real prediction. Field names and structure match the route and its tests.

```json
{
  "success": true,
  "model_id": "crab_pot",
  "model_name": "GhostVision Crab-Pot Detector",
  "filename": "example.png",
  "image_size": {
    "width": 12,
    "height": 8
  },
  "inference_time_ms": 0.0,
  "device": "cpu",
  "detections": [
    {
      "id": "DET-01",
      "class_id": 0,
      "class_name": "Crab-Pot",
      "confidence": 0.93,
      "bbox": {
        "x1": 1.0,
        "y1": 1.0,
        "x2": 8.0,
        "y2": 7.0
      }
    }
  ]
}
```

When the model returns no detections, the same response structure is used with detections: [].

## Error reference

| HTTP status | Trigger in the implementation |
|---:|---|
| 400 | Unsupported extension; empty upload; invalid/corrupt image; image bytes do not match the filename extension; or another image-processing error caught by the route. |
| 404 | model_id is not registered. |
| 413 | Streamed upload exceeds 15 MiB. |
| 422 | Missing required field; malformed form number; confidence/IoU outside 0–1, including non-finite values; or another FastAPI request-validation failure. |
| 500 | Manager prediction raises an exception other than the specially handled missing-checkpoint error. The client receives a generic message; details are logged server-side. |
| 503 | Manager object unavailable, or selected checkpoint file missing. |

Responses use FastAPI’s JSON error format with a detail field. Internal inference errors return generic messages rather than stack traces.

## CORS and configuration

Default allowed origins:

- http://localhost:5173
- http://localhost:5174

Additional origins can be supplied through BACKEND_CORS_ORIGINS as a comma-separated environment variable. The backend trims whitespace and deduplicates origins. The CORS middleware also enables credentials, all HTTP methods, and all headers.

The defaults are development origins. A deployed environment should set explicit trusted origins for that deployment. CORS is a browser-origin policy, not authentication or access control.

## Security and deployment limits

Implemented controls include an extension allowlist, content-format verification, streamed upload-size enforcement, temporary-file cleanup, threshold validation, registry-based model selection, and generic client-facing prediction errors.

The inspected backend does not implement authentication, authorization, rate limiting, or user quotas. It enables credentials and all methods/headers for configured origins, and defaults to localhost development origins. These facts do not establish that the service is production-hardened; production deployment needs an explicit security and operational review.

## Test coverage and evidence

The inspected tests are tests/test_backend_api.py and tests/test_inference_manager.py.

| Test file | Coverage | Mocking and limits |
|---|---|---|
| tests/test_backend_api.py | Root, health, registry model list, missing/unsupported/invalid/oversized uploads, image-format mismatch, unknown model ID, threshold bounds, prediction response fields, threshold forwarding, temporary-file cleanup, and empty detections. | Patches the app manager with a Mock. It creates small test images with Pillow but does not load real YOLO checkpoints or validate actual model predictions. |
| tests/test_inference_manager.py | Registry metadata, threshold forwarding, common detection conversion, model switching, class-name mismatch, missing checkpoint, invalid threshold, and simulated CUDA OOM during load/prediction with CPU retry. | Uses fake models, placeholder checkpoint/image files, and patched PyTorch/CUDA availability. It does not load real weights or establish actual hardware behavior. |

The Phase 5.1 report states that 19 backend and inference tests passed. That is a previously reported result, not a test run for this documentation update. The inspected tests cover API and manager control flow; they do not by themselves verify live browser-to-backend integration or actual inference against both registered checkpoints.

## Source files inspected

- backend/app/main.py
- aiml/src/inference/registry.py
- aiml/src/inference/manager.py
- aiml/src/inference/detection.py
- aiml/src/inference/predict.py
- tests/test_backend_api.py
- tests/test_inference_manager.py
- Existing documentation directory and working-tree status


# Frontend Architecture and Integration

This section documents the React/Vite application as implemented. It complements the backend/API reference above and does not describe planned features as available functionality.

## Application structure and navigation

**frontend/src/main.jsx** mounts **App.jsx** inside React StrictMode and imports the global stylesheet. **App.jsx** owns page selection, the shared header and sidebar, decorative Three.js background, profile modal, and global backend-health status. The sidebar selects among seven page components; the initial active page is Detection Results. The header quick-upload action selects Sonar Analysis.

On startup, App calls the health endpoint and refreshes that status every 15 seconds. Sonar Analysis separately loads the model list and health status when it mounts.

| Page | Actual role and status |
|---|---|
| Overview (Dashboard) | Static dashboard/summary screen with navigation actions and project copy. Operational claims and summary figures are not populated from model or API results. |
| Sonar Analysis | Functional image-prediction screen. Loads backend model metadata, accepts a local image, sends the selected model and thresholds to FastAPI, and displays the returned result. |
| Detection Results | Empty placeholder. It does not save or list prior requests; it provides a button to open Sonar Analysis. |
| Model Evaluation | Static report view. It displays historical SubPipe test-report values with a source path and provenance warning. It does not run evaluation. GhostVision is shown as having no identified held-out report connected to this page. |
| System Workflow | Static workflow/architecture illustration. Its displayed pipeline claims are not an execution trace of the current application; several are unsupported by the code. |
| Dataset Information | Static inventory screen. Its displayed classes, counts, frequencies, split ratio, and survey separation claims are not dynamically loaded and conflict with the current one-class-per-model datasets. |
| Settings & API | Partially functional status screen. Test Health calls the configured health endpoint. The displayed API URL is a local input value only and does not change API_BASE_URL or the Vite environment. Other endpoint descriptions are static. |

The shared **Header** includes navigation to analysis, user profile display, a clock, backend-online/offline status, and styled hydro-link/acoustic labels. The **Sidebar** provides navigation and displays backend connection, manager readiness, active model, and device from the health response. Its radar sweep and echo markers are simulated decoration. **ProfileModal** edits profile fields and saves them in localStorage. **UnderwaterBackground3D** renders decorative Three.js scenery; it is not sonar data or a detection visualization.

The build uses Vite with the React plugin. package.json declares React 19 and scripts for development, production build, lint, and preview. vite.config.js does not define an API proxy; the API service calls its configured URL directly.

## Sonar Analysis workflow

1. **Open Sonar Analysis.** The page requests GET /models and GET /health when it mounts.
2. **Load models.** Model entries come from the backend registry. The initial selection is the first model with checkpoint_available true, or otherwise the first entry. Models with unavailable checkpoints are disabled in the selector, and inference cannot be submitted for them. Loading/request errors are shown in the page.
3. **Select a model.** The selected model’s name, dataset, class names, configured image size, and checkpoint availability are displayed. Current entries are crab_pot (GhostVision, Crab-Pot, 512) and pipeline (SubPipeMiniSSS, Pipeline, 640).
4. **Choose an image.** The user can use the file picker or drop an image. Supported extensions are PNG, JPG, JPEG, BMP, and WebP. The client limit is 15 MiB (15 × 1024 × 1024 bytes). The frontend checks extension and size; FastAPI additionally validates the actual image content. XTF is unsupported.
5. **Set thresholds.** Confidence defaults to 0.25 and IoU to 0.45. Both sliders allow 0–1 in steps of 0.01 and their current values are sent with the request.
6. **Run prediction.** Submit is disabled without a file, a selected model with an available checkpoint, or while a request is already running. The page shows a loading indicator, sends the image and parameters to FastAPI, then displays returned results or an error. Failed requests do not fall back to fabricated predictions.
7. **Review results.** The selected file preview remains visible. The page displays boxes returned by the backend over that image, model name, filename, original dimensions, detection count, inference time, reported device, and a table of ID, class, confidence, and box coordinates.
8. **Handle no detections.** A successful empty detections array displays no boxes and a message that there were no detections at the selected thresholds. No sample detections are inserted.

Results live in the Sonar Analysis component’s React state. Navigating away does not create saved prediction history, which is why Detection Results is an empty placeholder.

## API service integration

**frontend/src/services/api.js** centralizes communication with FastAPI.

| Operation | Request behavior |
|---|---|
| API base URL | Reads VITE_API_URL and strips trailing slashes. If unset, defaults to http://localhost:8000. |
| Health check | GET /health with a 5-second timeout. Returns normalized online/manager/model/device status. On failure, returns an offline result containing an error. |
| Model list | GET /models with a 10-second timeout. Requires the response to contain a models array. |
| Prediction | POST /predict as FormData with file, model_id, confidence_threshold, and iou_threshold. Defaults are 0.25 and 0.45. Timeout is 120 seconds to allow lazy loading or CPU fallback. |
| Generic requests | JSON requests default to a 10-second timeout. Non-OK responses use FastAPI’s detail when available. Network failures and abort timeouts become user-facing errors. |

Before creating FormData, the service checks file extension and size, requires a model ID, and checks that thresholds are finite numbers between 0 and 1 inclusive. The backend remains authoritative for registry membership and image-content validation. The service does not manually set multipart Content-Type; the browser supplies the boundary.

After an HTTP-success prediction response, the service requires success to be true, detections to be an array, and image_size to exist. Invalid response shape is reported as an error.

## Detection visualization and coordinate scaling

The selected file is previewed with a browser object URL; a cleanup effect revokes the URL when it changes or the component unmounts. The result overlay uses that same URL, so boxes are placed over the uploaded image rather than generated canvas content.

The backend supplies pixel-space xyxy coordinates and original image_size width and height. **frontend/src/utils/inferenceDisplay.js** converts each box into percentages. Left/top are x1/image width and y1/image height; width/height are the non-negative coordinate differences divided by image dimensions. Coordinates are clamped to image boundaries first. Invalid dimensions or non-finite coordinates throw an error.

The image and absolute overlay share a positioned wrapper. The image is constrained by available width and a maximum display height of 520 pixels while retaining natural aspect ratio. Percentage positioning therefore scales with the rendered image size.

Boxes and labels use amber styling for crab_pot and cyan for pipeline. Each box label shows the returned class name and confidence as a percentage to one decimal place. The table shows those fields plus coordinates to one decimal place. Empty detections yield no boxes and show the explicit empty-result message.

## Frontend integration diagram

This complements the backend-only request flow above by showing the browser-side request and rendering stages.

```mermaid
flowchart LR
    U[User selects model, image and thresholds] --> P[React Sonar Analysis page]
    P --> S[API service]
    S -->|GET /models and /health| B[FastAPI]
    S -->|multipart POST /predict| B
    B --> M[Registry and inference manager]
    M --> Y[Selected Ultralytics YOLO model]
    Y --> M
    M --> B
    B -->|JSON response| S
    S --> P
    P --> V[Original image preview, scaled boxes and result table]
```

## Feature status and presentation caveats

| UI location | Functional behavior | Static, simulated, or unsupported presentation |
|---|---|---|
| Overview / Dashboard | Navigation actions open the corresponding pages. | Project copy describes detecting nets, containers, scrap metal, and deriving object height. The registered models currently expose only Crab-Pot and Pipeline classes. Dashboard summary figures are not backed by evaluation or live detections. |
| Sonar Analysis | Real upload validation, dynamic model metadata, threshold controls, API prediction, returned box overlay, and empty/error states. | Accent colors are visual styling; they do not change model processing. |
| Detection Results | Button navigation to Sonar Analysis. | No stored result list or prediction history. |
| Model Evaluation | Displays historical SubPipe test-report values with source and provenance warning. | Not a live benchmark. The report does not identify a checkpoint file, so its metrics are not verified for current backend weights. No GhostVision test metrics are shown as verified. |
| Dataset Information | Static text and table. | Lists five classes and instance counts, 3,207 swaths, 360/900 kHz, boxes plus shadows, a 70/15/15 split, and survey-leg separation. These are not backed by the current registry or inspected conversion pipeline. |
| System Workflow | Static workflow illustration. | XTF/JSF ingest, slant-range correction, despeckling, CLAHE, CVAT, sequence-separated stratification, TensorRT FP16/Jetson, acoustic height estimation, WebSocket streaming, cloud sync, human review, and active retraining are not implemented by the current inference path. The 94.8% mAP and 18.1 ms edge-latency values are not connected to verified evaluation artifacts. |
| Header and Sidebar | Backend status is checked; sidebar model/device fields use health data. | “HYDRO-LINK: LIVE” and “360 kHz ACTIVE” are static labels. Radar sweep/echo dots are simulated decoration, not sensor telemetry. Header “Calibrated Demo Engine” wording when offline does not indicate a working mock-prediction fallback. |
| Settings & API | Test Health calls the configured API URL. | Editing the visible URL does not change imported API_BASE_URL. The synthetic demo wording is unsupported: prediction failures are shown as errors and no synthetic fallback is used. |
| sonarCanvas.js | Exports a procedural canvas renderer. | Generates synthetic sonar-like backgrounds, hard-coded container/net shapes, labels/confidences, acoustic-shadow labels, graticule, and optional contrast changes. Source search found no imports in the active frontend, so this utility is not used for real upload previews or prediction overlays. |
| UnderwaterBackground3D | Decorative Three.js scene behind the application. | Generated scenery and animation, not sonar, bathymetry, target visualization, or performance measurement. |

**frontend/README.md** also describes older demonstration features such as XTF, synthetic waterfall inspection, acoustic telemetry, benchmark metrics, and Jetson/TensorRT profiling. Those README claims should not be treated as current behavior where they conflict with the inspected source.

## Frontend files inspected

- frontend/src/App.jsx
- frontend/src/main.jsx
- frontend/src/pages/Overview.jsx
- frontend/src/pages/SonarAnalysis.jsx
- frontend/src/pages/DetectionResults.jsx
- frontend/src/pages/ModelEvaluation.jsx
- frontend/src/pages/SystemWorkflow.jsx
- frontend/src/pages/DatasetInfo.jsx
- frontend/src/pages/SettingsPage.jsx
- frontend/src/components/Header.jsx
- frontend/src/components/Sidebar.jsx
- frontend/src/components/ProfileModal.jsx
- frontend/src/components/UnderwaterBackground3D.jsx
- frontend/src/services/api.js
- frontend/src/utils/inferenceDisplay.js
- frontend/src/utils/sonarCanvas.js
- frontend/package.json
- frontend/vite.config.js

## Related documentation

- [Project overview](../README.md)
- [Data, models, and evaluation provenance](data-models-and-evaluation.md)
- [Reproducibility and testing](reproducibility-and-testing.md)
- [Demonstration and technical viva guide](demo-and-viva-guide.md)
- [Future model extensibility](future-model-extensibility.md)
