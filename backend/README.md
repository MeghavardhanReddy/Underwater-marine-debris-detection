# MARINE AI — Django REST Framework Backend (Member 3)
### SIH Problem Statement ID: 26057
**AI-Powered Underwater Marine Debris and Anomaly Detection System**

---

## 🌊 Overview
This module represents the complete **Backend & ML Serving (Member 3)** deliverable for the SIH 26057 marine detection suite. It provides a production-grade Django REST Framework (DRF) backend exposing health probes, sonar waterfall image upload and inference, acoustic shadow physics trigonometry, database audit logging, and CORS integration with the React/Vite frontend.

---

## 🚀 Key Features Implemented

1. **RESTful Hydrographic API Services**:
   - `GET /health` / `GET /api/health`: Real-time health probe reporting online status, model loading state, and target compute device (`cuda` or `cpu`).
   - `POST /predict` / `POST /api/predict`: Multipart image ingestion supporting SSS waterfall scans (`.png`, `.jpg`, `.webp`), parameter tuning (`confidence_threshold`, `iou_threshold`, `apply_clahe`), and structured JSON response conforming strictly to `frontend/src/services/api.js`.
   - `GET /records/`: Historical audit log of all sonar inspections and detected targets.
   - `PATCH /detections/<id>/review/`: Lead hydrographer verification and sign-off update endpoint.

2. **Acoustic Physics & Trigonometric Shadow Profiling (`acoustic_physics.py`)**:
   - Deduced physical dimensions in meters ($L, W, H, V$).
   - Acoustic shadow height deduction formula:
     $$\mathbf{H_{obj} = \frac{L_s \times H_t}{R_s}}$$
   - Class-specific categorization (Cargo/Containers, Ghost Nets, Submerged Pipelines, Debris Clusters).
   - Acoustic backscatter dB estimation and navigational hazard risk level assignment.

3. **Dual ML Serving & Calibrated Fallback (`ml_service.py`)**:
   - Seamlessly searches and hooks into trained YOLO checkpoints (`trained_models/best.pt` or `runs/detect/...`).
   - Built-in calibrated fallback engine guaranteeing zero-crash operation when model weights are in training or undergoing fine-tuning.

4. **Security & CORS Integration**:
   - Configured with `django-cors-headers` allowing cross-origin requests from the React frontend running at `http://localhost:5173`.

---

## 💻 Setup & Run Instructions (Windows / Linux / macOS)

### 1. Prerequisites
- Python `3.10+` (Tested on Python `3.12.2`)

### 2. Install Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 3. Run Database Migrations
```bash
python manage.py makemigrations
python manage.py migrate
```

### 4. Run Automated Test Suite
```bash
python manage.py test api
```

### 5. Launch the Development Server
```bash
python manage.py runserver 8000
```
The backend API will be live at **[http://localhost:8000](http://localhost:8000)**.

---

## 📡 API Contract Specification

### `GET /health`
**Response (200 OK):**
```json
{
  "status": "online",
  "model_loaded": false,
  "model_path": null,
  "ultralytics_available": false,
  "device": "cpu",
  "sih_problem_id": "26057",
  "system_name": "Marine AI - SSS Acoustic Debris Detection"
}
```

### `POST /predict`
**Request Payload:** `multipart/form-data`
- `file`: Image file (required)
- `confidence_threshold`: Float (optional, default `0.25`)
- `iou_threshold`: Float (optional, default `0.45`)
- `apply_clahe`: Boolean (optional, default `false`)

**Response (200 OK):**
```json
{
  "scan_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "filename": "swath_sr_2024_098.png",
  "image_size": { "width": 1024, "height": 768 },
  "inference_time_ms": 38.4,
  "postprocess_time_ms": 12.1,
  "model_status": "calibrated-benchmark",
  "swath_resolution": "0.08 m/px",
  "acoustic_frequency": "360 kHz",
  "swath_width": "120 m",
  "detections": [
    {
      "id": "DET-01",
      "class_name": "Sunken Shipping Container",
      "category": "Metal Anomaly / Heavy Cargo",
      "confidence": 0.942,
      "bbox": [582.0, 341.0, 772.0, 486.0],
      "dimensions": { "length": 6.1, "width": 2.4, "height": 2.6, "volume": 38.06 },
      "shadow": { "length": 8.9, "angle": "042° True" },
      "acoustic_signature": "Specular metallic reflection + sharp shadow",
      "risk_level": "MODERATE HAZARD",
      "risk_details": "Navigational snag hazard for bottom-trawling gear; potential marine cargo leakage.",
      "review_status": "Pending Marine Hydrographer Sign-off",
      "backscatter_db": "+28.4 dB"
    }
  ],
  "telemetry": {
    "latitude": "14°18'22.4\"N",
    "longitude": "74°29'08.1\"E",
    "seabed_depth_m": 48.5,
    "salinity_psu": 35.0,
    "temperature_c": 22.4,
    "receive_beams": 256,
    "peak_return": "+28.4 dB @ Beam 140"
  }
}
```
