# Underwater-marine-debris-detection
### Smart India Hackathon // Problem Statement ID: 26057
**AI-Powered Underwater Marine Debris and Anomaly Detection System**

An end-to-end hydrographic AI platform designed to ingest Side-Scan Sonar (SSS) acoustic waterfall imagery, detect and localize hazardous marine debris (lost ghost fishing nets, sunken shipping containers, submerged pipelines, and scrap metal), and trigonometrically deduce physical height profiles from acoustic shadow projections.

---

## 🏛️ Project Architecture

```
Underwater-marine-debris-detection/
├── frontend/             # React 18 + Vite + Tailwind + Three.js 3D Tactical HUD
├── backend/              # Django REST Framework (DRF) + SQLite/PostgreSQL
├── aiml/                 # YOLOv8 pipeline & dataset conversion scripts
├── trained_models/       # Model weights & checkpoint storage
├── predictions/          # Offline batch inference outputs
└── docs/                 # Documentation and hydrographic references
```

---

## 🚀 Quick Start Guide

### 1. Launch Backend (Django REST Framework)
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000
```
Backend API will be accessible at: `http://localhost:8000/`

### 2. Launch Frontend (React 18 + Vite)
```bash
cd frontend
npm install
npm run dev
```
Frontend Dashboard will be accessible at: `http://localhost:5173/`

---

## 📡 API Contract Highlights
- `GET /health` : Backend & Model health probe.
- `POST /predict` : Multipart sonar waterfall scan inference & acoustic shadow physics.
- `GET /records/` : Historical inspection audit log.
