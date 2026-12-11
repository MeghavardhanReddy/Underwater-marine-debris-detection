# Known Issues and Future Work

## Known Limitations (Verified)
1. **Crab-Pot Generalization Ceiling:** `crab_pot_v3` achieves `mAP@0.50 = 0.3750` / `F1@0.15 = 0.4229` on recording-disjoint `candidate_test` (`773` imgs) with `44.92%` empty-image false positives. Controlled experiments (`EXP-GV-01/02/03`, `EXP-SP-02`) confirmed the bottleneck is limited unique survey diversity (`14` train / `4` test recordings) and small-target SNR.
2. **SubPipe Pipeline Temporal Leakage:** Legacy SubPipe test metrics (`mAP50=0.995`) suffer from consecutive-frame temporal overlap; `reserved_late` (`50` imgs, ~52 min later) exhibits a severe dark-nadir shift.
3. **Browser-Session History Only:** FastAPI does not persist detection history across server restarts; history is stored in browser session state.
4. **Live Chrome DevTools Check:** Automated Chrome DOM clicking (`chrome_devtools` MCP) was not executed (`DevToolsActivePort` ENOENT); production build (`vite build`), `oxlint`, `33/33` unit tests, and live HTTP `/health`, `/models`, `/predict` smoke tests passed.

## Planned Future Work
- **Stage 2 Multi-Class Expansion:** Acquire `AI4Shipwrecks` (currently blocked by Cloudflare anti-bot challenge at DeepBlue Data `8623hz41x`) for multi-class shipwreck/anomaly detection.
- **Additional Survey Recordings:** Expand GhostVision and SubPipe with independent multi-survey side-scan sonar recordings.
- **Native XTF Ingestion:** Add waterfall parsing for raw `.xtf` sonar files.
