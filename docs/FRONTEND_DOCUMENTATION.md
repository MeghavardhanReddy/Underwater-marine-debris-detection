# Frontend Documentation (`frontend/`)

- **Stack:** React `19.3.1`, Vite `8.3.5`, Tailwind CSS, Lucide React, deferred Three.js background (`UnderwaterBackground3D.jsx`).
- **API Client:** `src/services/api.js` (`VITE_API_URL`, defaults to `http://localhost:8000`).
- **Safety Utilities:** `src/utils/inferenceDisplay.js` (`validateImageFile`, `bboxToPercentStyle`, `runInference` / `resetInference` request-sequence race guard).

## Pages & Components
1. **Overview (`src/pages/Overview.jsx`):** Live FastAPI `/health` & `/models` status, quick actions (*Start Sonar Detection*, *Compare Models*), and recent browser-session activity.
2. **Sonar Detection (`src/pages/SonarAnalysis.jsx` + `src/components/SonarImageViewer.jsx`):**
   - Step 1: Drag-and-drop / Browse upload, preview, Clear, extension & 15 MiB validation.
   - Step 2: Model cards from `GET /models` + Confidence (`0.05–0.95`) & IoU (`0.10–0.95`) sliders.
   - Step 3: *Run Detection* button with loading state and duplicate-request lock.
   - Step 4: `SonarImageViewer` with Zoom, Fit, Reset, Fullscreen, Annotated/Original toggle, and percentage-scaled bounding boxes.
   - Step 5: Summary panel with **Download Annotated Image** (PNG), **Download JSON**, **Run Another Detection**, and **Compare Using Other Model**.
3. **Model Comparison (`src/pages/ModelComparison.jsx`):** Side-by-side 3-pane viewer executing sequential `POST /predict` calls for `crab_pot` and `pipeline`.
4. **Detection History (`src/pages/DetectionHistory.jsx`):** Browser-session history with thumbnails, timestamps, detail viewer, and JSON export.
5. **About Project (`src/pages/AboutProject.jsx`):** Problem statement, 8-step architecture workflow, model summaries, and Future Work.
