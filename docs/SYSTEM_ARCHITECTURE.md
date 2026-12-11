# System Architecture — SIH 26057

## End-to-End Architecture & Data Flow

```mermaid
flowchart LR
    U[User / Researcher] --> F[React 19 + Vite Dashboard]
    F -->|1. Validate PNG/JPG/BMP/WebP <= 15 MB| F
    F -->|2. POST /predict multipart form| B[FastAPI backend/app/main.py]
    B -->|3. Pillow format & bomb check| B
    B -->|4. Lookup model_id| R[MODEL_REGISTRY]
    R --> M[Shared InferenceManager]
    M -->|5. Lazy load on CUDA w/ CPU OOM fallback| Y[Ultralytics YOLOv8n best.pt]
    Y -->|6. Boxes + Confidence| M
    M -->|7. JSON response| B
    B -->|8. Detections + inference_time_ms + device| F
    F --> V[SonarImageViewer / ModelComparison / SessionHistory]
```

## Request Lifecycle
1. User uploads a side-scan sonar image in **Sonar Detection** or **Model Comparison**.
2. Frontend validates extension (`.png`, `.jpg`, `.jpeg`, `.bmp`, `.webp`) and size (`<= 15 MiB`).
3. Frontend sends `POST /predict` (`file`, `model_id`, `confidence_threshold`, `iou_threshold`).
4. FastAPI streams to a temporary file (`<= 15 MiB`), validates actual PIL format vs extension, and runs `Image.verify()`.
5. `InferenceManager` checks `MODEL_REGISTRY`, unloads any different active model to conserve 4 GB VRAM, and loads the requested checkpoint (retrying on CPU if CUDA OOM occurs).
6. YOLOv8n runs inference at `imgsz=640`, filters by `confidence_threshold` and `iou_threshold`, and returns `Detection` objects.
7. FastAPI cleans up the temporary file and returns JSON (`success`, `model_id`, `model_name`, `image_size`, `inference_time_ms`, `device`, `detections`).
8. Frontend renders percentage-scaled bounding boxes inside `SonarImageViewer` and records the run in browser-session history.
