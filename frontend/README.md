# Frontend

**SIH 26057 — React/Vite client for the underwater sonar detection application**

This directory contains the browser interface. It keeps the existing dark dashboard design and connects the Sonar Analysis page to the FastAPI backend. The API-backed prediction flow uses the model registry and shared inference manager described in the [root project overview](../README.md) and [backend/API guide](../docs/api-and-frontend.md).

## Implemented workflow

- The page checks backend health and loads the available model entries from `GET /models`.
- The model selector displays registry metadata, including model name, dataset, class names, image size, and checkpoint availability.
- Users can select a PNG, JPG/JPEG, BMP, or WebP image up to 15 MiB, set confidence and IoU thresholds, and submit a multipart `POST /predict` request.
- The current defaults are confidence `0.25` and IoU `0.45`.
- The page previews the selected image and displays the backend response: detection count, classes, confidence, bounding-box coordinates, inference time, and device when present. Returned pixel-coordinate boxes are converted to percentages for rendering over the image.
- Empty results and API/validation failures are shown as such; failed real requests are not replaced with sample detections.

## Pages and presentation status

- **Sonar Analysis** is the implemented image prediction workflow.
- **Detection Results** is an empty-state/entry point; it does not provide persistent prediction history.
- **Model Evaluation** presents a historical SubPipe test report. Its source does not identify a checkpoint hash or reproducible command, so those numbers are not established as measurements of the currently registered checkpoint. It is not a live evaluation screen.
- **Overview, System Workflow, Dataset Information, and Settings & API** include dashboard presentation or informational content. Static labels and illustrations on these pages should not be interpreted as live sonar telemetry, preprocessing, deployment, or model-evaluation capabilities.

The interface does not currently provide XTF/JSF ingestion, CLAHE or slant-range preprocessing controls, acoustic measurement/telemetry, TensorRT/Jetson acceleration, cloud synchronization, or a real-time sonar stream. No such features are implemented by the image prediction path.

## Technology and commands

The package manifest declares React 19, Vite, Three.js, Lucide React, Tailwind CSS, and Oxlint. The available scripts are `dev`, `build`, `lint`, and `preview`.

From this directory, after dependencies have been installed from the lockfile:

```powershell
$env:VITE_API_URL = 'http://localhost:8000'
npm run dev -- --host localhost --port 5173
```

The API base URL defaults to `http://localhost:8000` when `VITE_API_URL` is unset. Start the backend first; its default CORS origins include `http://localhost:5173`. For the full Windows environment setup, dependency notes, build/lint/test commands, and Google Drive workaround, see the [reproducibility guide](../docs/reproducibility-and-testing.md).

## Related documentation

- [Project overview](../README.md)
- [API and frontend integration](../docs/api-and-frontend.md)
- [Data, models, and evaluation provenance](../docs/data-models-and-evaluation.md)
