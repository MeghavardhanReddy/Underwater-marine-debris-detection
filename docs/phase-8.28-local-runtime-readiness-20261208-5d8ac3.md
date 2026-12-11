# Phase 8.28 — Local runtime readiness audit

8 December 2026 · Windows · D:\SIH_26057_Release_Candidate

**Both services already respond from the Windows browser. Reuse them.** Edge retrieved Marine AI at http://localhost:5173/ and JSON from the backend on port 8000. The dashboard reached CONNECTED and reported a ready model manager with no active checkpoint. This establishes local HTTP readiness for the next phase. The owning PIDs, launch directories and interpreter of the live services remain unverified.

## Live observations

| Read-only check | Observed from the existing Windows Edge window |
|---|---|
| http://127.0.0.1:8000/health | JSON with status ok, backend_ready and model_manager_ready true, model_loaded false, active_model_id and device null, and two available out of two registered models. |
| http://127.0.0.1:8000/models | Returned crab_pot (GhostVision, Crab-Pot, 512) and pipeline (SubPipeMiniSSS, Pipeline, 640), both with checkpoint_available true. |
| http://localhost:8000/health | Returned the same readiness and model registration values as the numeric loopback address. |
| http://localhost:5173/ | Fresh navigation rendered Marine AI. After the initial loading state the dashboard displayed API LINK CONNECTED, MANAGER READY and NONE LOADED. Served HTML referenced /@vite/client and /src/main.jsx, consistent with a Vite development server. |

These application responses establish service availability on both requested ports. No OS socket table or process command lines were collected. The active process owners, bind interfaces beyond the tested loopback URLs, repository roots and on-disk bytes used by those processes are consequently unknown. No raw HTTP status codes were captured in the browser. The result applies to this Windows browser, without establishing reachability from a separate browser environment.

## Release configuration and dependencies

| Component | Release evidence |
|---|---|
| Backend entry and runtime | From the release root, Uvicorn imports backend.app.main:app from backend/app/main.py. The release virtual environment contains .venv/Scripts/python.exe. Earlier release preflight recorded 64-bit Python 3.11.4. backend/ENVIRONMENT.md also describes an older integration-test interpreter in a different directory. Use the release interpreter for any approved replacement launch. |
| Backend packages | Release .venv/Lib/site-packages lists FastAPI 0.162.0, Uvicorn 0.54.0, python-multipart 0.0.33, Pillow 13.0.0, Ultralytics 8.4.198, torch 2.11.0+cu128, torchvision 0.26.0+cu128, NumPy 2.4.6 and OpenCV 5.1.0. These are installed metadata observations. Import tests, pip check, CUDA availability today and inference dependencies at execution time were not tested. |
| Checkpoints | Release-relative paths from the previously verified registry in aiml/src/inference/registry.py are runs/detect/training_results/ghostvision_yolo_baseline/weights/best.pt for crab_pot and runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt for pipeline. The live endpoint reports availability. Checkpoint digests and process provenance still need to be tied to the parity run. |
| Environment and CORS | No user-supplied variable is required for the documented default addresses. Backend source sets YOLO_AUTOINSTALL=false within its process before loading the inference manager. BACKEND_CORS_ORIGINS optionally adds comma-separated origins. Defaults explicitly include http://localhost:5173 and http://localhost:5174. |
| Frontend entry | frontend/index.html imports /src/main.jsx. frontend/package.json defines dev = vite, build = vite build, lint = oxlint src and preview = vite preview. frontend/vite.config.js enables the React plugin and specifies no custom host, port or proxy. |
| API URL | frontend/src/services/api.js reads optional VITE_API_URL, defaults to http://localhost:8000 and strips trailing slashes. Keep the browser origin http://localhost:5173. A browser origin using 127.0.0.1:5173 has a different hostname and is outside the default CORS list. Both backend host spellings worked for top-level health navigation, and the dashboard separately demonstrated a successful API connection from the intended frontend origin. |
| Frontend dependencies and build | frontend/node_modules, node_modules/.bin/vite.cmd, package-lock.json, dist/index.html and dist/assets were present. package.json requests Vite ^8.3.5 and React ^19.3.1. The current shell's Node/npm versions, complete dependency graph and freshness of dist were not verified. Existing outputs and a live dev page do not establish that a new production build will pass. No build was executed. |

No missing direct package was identified among those inspected. The remaining blocker for a **release-specific parity claim** is attribution of the running services to this workspace and its registered checkpoint bytes. A responding API and matching model names alone cannot distinguish two local copies with the same registry. An approved direct-inference runtime is also needed for the direct YOLO comparison.

## Standby startup commands — only after approval and only for an absent service

Both ports were serving Marine AI during this inspection. Do not run these commands alongside the current listeners. If a port is occupied by an unidentified process, leave it alone. The backend documentation illustrates port 8002; the release frontend fallback and the observed working backend here use 8000. Explicit loopback binding, no Uvicorn reload and Vite strict port selection are deliberate choices for reproducible local parity testing.

**PowerShell terminal A — backend**

```powershell
Set-Location -LiteralPath 'D:\SIH_26057_Release_Candidate'
& '.\.venv\Scripts\python.exe' -B -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Expected startup messages include “Application startup complete” and “Uvicorn running on http://127.0.0.1:8000”. Lazy checkpoint loading means model_loaded=false is normal before the first prediction. Using the explicit interpreter avoids activation and -B suppresses Python bytecode writes.

**PowerShell terminal B — frontend**

```powershell
Set-Location -LiteralPath 'D:\SIH_26057_Release_Candidate\frontend'
npm.cmd run dev -- --host localhost --port 5173 --strictPort
```

Expected startup output includes a Vite version, a ready message and Local: http://localhost:5173/. strictPort prevents a silent move to another origin. A future Vite launch may maintain its normal development caches. No such launch or cache preparation was performed here.

**Order and shutdown.** For a future cold start, bring up A, verify /health and /models, then bring up B and wait for CONNECTED. For an approved temporary startup, stop only the foreground servers you started, using Ctrl+C in B and then A. Confirm each prompt returns and allow Uvicorn to finish graceful shutdown. Leave the two previously running services under their existing owners.

## Recommended Phase 8.29 gate

Reuse the reachable services after approval. First confirm their launch workspace or equivalent process provenance, record registered weight and fixture hashes, and verify both URLs from the exact browser that will perform the upload. Then use identical image bytes and thresholds across direct YOLO, API and browser. The readiness checks here establish neither prediction parity nor accuracy.

**Preservation.** No training, inference, image submission, service launch, restart, termination, package installation, settings change, source modification, G: access or Git operation occurred. The sole project write was this report.
