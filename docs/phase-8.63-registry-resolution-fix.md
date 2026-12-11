# Phase 8.63 — Crab-Pot Registry Resolution Fix

**Project:** SIH 26057 — AI-Powered Underwater Marine Debris & Anomaly Detection using Side-Scan Sonar Imagery  
**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Status:** **COMPLETED**

---

## 1. Objective & Files Modified

Align `MODEL_REGISTRY["crab_pot"].image_size` with `crab_pot_v3`'s native `640` training/evaluation resolution (`runs/phase_8_60/crab_pot_v3/args.yaml`).

- `aiml/src/inference/registry.py` (`line 39`): Updated `image_size=512` → `image_size=640`.
- `tests/test_backend_api.py` (`line 78`): Updated `self.assertEqual(models["crab_pot"]["image_size"], 512)` → `640`.
- `tests/test_inference_manager.py` (`line 92`): Updated `self.assertEqual(crab.image_size, 512)` → `640`.

No model weights, datasets, training configurations, or unrelated application files were modified.

---

## 2. Automated Unit Test Results (`27/27 PASS`)

| Suite | Command | Result |
|---|---|---|
| Backend API (`tests/test_backend_api.py`) | `.\.venv\Scripts\python.exe -m unittest discover -s tests -v` | **12/12 PASS** |
| AIML Inference Manager (`tests/test_inference_manager.py`) | `.\.venv\Scripts\python.exe -m unittest discover -s tests -v` | **7/7 PASS** |
| Frontend Node (`src/services/api.test.js`, `src/utils/inferenceDisplay.test.js`) | `node --test src/services/api.test.js src/utils/inferenceDisplay.test.js` | **8/8 PASS** |

---

## 3. Live FastAPI Smoke Tests (`http://127.0.0.1:8004`, CUDA)

Started Uvicorn (`YOLO_AUTOINSTALL=false`, `YOLO_OFFLINE=True`) and shut it down cleanly afterward:
- **`GET /health` & `GET /models`:** `HTTP 200`, `crab_pot` `image_size: 640`, `pipeline` `image_size: 640`, both `checkpoint_available: true`.
- **Crab-Pot Positive Fixture (`Rec11_Sensor_Depth_wcp_ss_port_00118_png_jpg.rf.162bbb4995f72579de00f16bfad48fab.jpg`):**
  - `conf=0.25`: `HTTP 200`, `device: "cuda"`, `9,119.48 ms` (cold load), `detections: []`.
  - `conf=0.10`: `HTTP 200`, `device: "cuda"`, `51.14 ms`, **`1` detection** (`DET-01`: `Crab-Pot`, `confidence: 0.12757782638072968`, `bbox: {x1: 450.45, y1: 218.65, x2: 474.30, y2: 237.60}`).
- **Crab-Pot Zero-Detection Fixture (`test_inputs/crab_pot/Contact_0_sslo_png_jpg.rf.4cb071a566c5fb06fd1f597700261198.jpg`):**
  - `conf=0.25`: `HTTP 200`, `device: "cuda"`, `31.01 ms`, `detections: []`.
  - `conf=0.10`: `HTTP 200`, `device: "cuda"`, `93.84 ms`, `detections: []`.
- **Pipeline Positive Fixture (`test_inputs/pipeline_positive/HF_1693569397.779.png`):**
  - `conf=0.25`: `HTTP 200`, `device: "cuda"`, `674.35 ms`, **`1` detection** (`DET-01`: `Pipeline`, `confidence: 0.7803584337234497`, `bbox: {x1: 3452.71, y1: 7.37, x2: 4034.30, y2: 498.52}`).

---

## 4. Checkpoint Hash Verification & Caveat

- `crab_pot_v3` (`runs/phase_8_60/crab_pot_v3/weights/best.pt`): `da9f1bac569133a68e646283239fba51912e45fc71b21b17358472705d062e97` (**UNCHANGED**)
- `pipeline` baseline (`runs/detect/runs/detect/subpipe_pipeline_baseline/weights/best.pt`): `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` (**UNCHANGED**)
- Aligning `image_size` to `640` fixes the inference configuration mismatch; it does **not** by itself achieve the Stage 1 ~80% detection quality target (`crab_pot_v3` independent `candidate_test` `mAP50` remains `0.3750`).
- **Next Recommended Phase:** **Phase 8.64 — Stage 1 Deep Error Analysis** (diagnosing `crab_pot_v3` FPs/FNs & `pipeline_v2` HF vs LF `reserved_late` domain shift).
