# Phase 8.56 — Model Comparison: GhostVision (`crab_pot`) vs. SubPipeMiniSSS (`pipeline`)

**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Source Evidence:** `aiml/outputs/evaluation/phase_8_56/phase_8_56_metrics.json` & `leakage_analysis.json`

| Dimension | GhostVision (`crab_pot`) | SubPipeMiniSSS (`pipeline`) |
|---|---|---|
| **Architecture / imgsz** | YOLOv8n (`3,132,707` params), `imgsz=512` | YOLOv8n (`3,132,707` params), `imgsz=640` |
| **Checkpoint SHA-256** | `3af90d0080f01a6bcebdefd71b148de10537792db93cd1d94416919ec74a1d68` | `410d3ab6e399176362ef9bd6c747d2c9622f88b0d0e18c2c0b02a328daa02bd2` |
| **Test Split Size** | `398` images (`567` objects, `64` empty) | `185` images (`129` objects, `61` empty) |
| **Ultralytics `mAP@0.50`** | `0.3184` | `0.9950` *(NOT INDEPENDENT)* |
| **Ultralytics `mAP@0.50:0.95`** | `0.1120` | `0.7458` *(NOT INDEPENDENT)* |
| **`conf=0.10, IoU=0.50` (`P / R / F1`)** | `0.3341 / 0.4850 / 0.3957` (`275` TP, `548` FP, `292` FN) | `0.8889 / 0.9922 / 0.9377` (`128` TP, `16` FP, `1` FN) |
| **`conf=0.25, IoU=0.50` (`P / R / F1`)** | `0.8571 / 0.0106 / 0.0209` (`6` TP, `1` FP, `561` FN) | `0.9771 / 0.9922 / 0.9846` (`128` TP, `3` FP, `1` FN) |
| **`conf=0.50, IoU=0.50` (`P / R / F1`)** | `0.0000 / 0.0000 / 0.0000` (`0` TP, `0` FP, `567` FN) | `0.9922 / 0.9845 / 0.9883` (`127` TP, `1` FP, `2` FN) |
| **Target Scale (`test`)** | `117` small, `438` medium, `12` large | `0` small, `1` medium, `128` large (`5000×500` swaths) |
| **Leakage / Split Status** | `0` exact/dHash duplicates vs train; shared recordings (`Rec8`, `Rec14`) | **Severe temporal leakage:** `185/185` test frames `<= 2.0s` from `train`; all `12` 100s buckets overlap |
| **Primary Discrepancy Cause** | Small low-contrast targets, `imgsz=512` downsampling, low confidence calibration (`max` mostly `<0.25`) | Large distinctive targets + consecutive-frame memorization across `train`/`val`/`test` |
| **Targeted Recommendation** | Use `conf=0.10` for dev demo; later retrain at `imgsz=640` on disjoint recordings | Disclose non-independence; later retrain on `pipeline_manifest_v1.csv` temporal splits |
