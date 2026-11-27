# SIH 26057 — Technical Report Revision Notes

**Original Report:** `docs/SIH_26057_DETAILED_TECHNICAL_PROJECT_REPORT.pdf` (preserved unchanged; SHA-256 `31DEB9ED7A2C1C74914121447A17BE7F7D1E31FFCADC0765534F2491F42D022A`, 13 pages)  
**Revised Report:** `docs/SIH_26057_DETAILED_TECHNICAL_PROJECT_REPORT_REVISED.pdf` (13 pages, `2,135,973` bytes, 14 embedded figures + 1 vector architecture diagram)  
**Revision Date:** 2026-11-27

---

## 1. Factual Corrections Made

1. **FastAPI Version Disambiguation (`0.162.0` vs `1.1.0`):**
   - Verified in both `G:\...\.venv` and `D:\SIH_26057_Release_Candidate\.venv` that the installed Python package is `fastapi==0.162.0` (with `uvicorn==0.54.0`), matching `backend/requirements-runtime.txt`.
   - Verified in `backend/app/main.py` (line 60) that `1.1.0` is the **application OpenAPI metadata version** (`FastAPI(..., version="1.1.0")`).
   - Updated the Title Page, Figure 1 (System Architecture), Section 8 (Backend API Implementation), and Section 14 (Conclusion & References) to state `FastAPI 0.162.0 (API metadata v1.1.0)` consistently.
2. **Release Candidate Qualification (`D:\SIH_26057_Release_Candidate`):**
   - Clarified on the Title Page and in Section 14 that `D:\SIH_26057_Release_Candidate` is an *"isolated release candidate prepared for final integration and validation"* and is not yet a fully synchronized or live-browser-verified submission package.
3. **Mocked vs. Live Testing Distinction (Section 10):**
   - Explicitly summarized the `27/27 PASS` automated unit tests (`12/12` Backend API + `7/7` Inference Manager + `8/8` Frontend Node) in a dedicated total row and labeled each as **Mocked**, separating them from **Live browser end-to-end testing (`NOT TESTED`)**.
4. **Pending Work Callout (Section 12):**
   - Added an explicit callout listing all 5 items that remain pending before final submission: (1) `G:` / `D:` source synchronization, (2) SHA-256-bound held-out test evaluations, (3) `SonarAnalysis.jsx` async model-switch race-condition fix, (4) live browser acceptance testing, and (5) dataset leakage and licensing remediation.

---

## 2. Formatting & Organizational Improvements

- **Added Report Structure / Table of Contents:** Added a 2-column 14-section roadmap on Page 2 for quick faculty navigation.
- **Improved Table Readability & Wrapping:** Applied `overflow-wrap: anywhere`, explicit column widths on key tables, and `white-space: nowrap` on numeric cells so long SHA-256 digests and file paths wrap cleanly without compressing metric columns.
- **Consistent Headers, Footers, and Page Breaks:** Standardized `@page` headers/footers (`Technical Progress Report (Revised)` and `Page X of 13`), figure heights, and `page-break-inside: avoid` rules across all 14 figures and tables.

---

## 3. Items Intentionally Retained or Marked Unverified

- **Held-out Test Metrics (`NOT EVALUATED`):** Retained explicit `NOT EVALUATED` status for both `crab_pot` (`3af90d00...`) and `pipeline` (`410d3ab6...`) because no SHA-256-bound test-split evaluation exists in the repository.
- **Historical / Phase 5 Metrics (`UNVERIFIED`):** Retained the Phase 5 validation sweeps and `subpipe_test_results.txt` strictly labeled as `UNVERIFIED` historical records.
- **Live Frontend & Browser Detection Screenshots (`NOT AVAILABLE / NOT TESTED`):** Retained the explicit absence notice rather than generating synthetic UI screenshots; genuine Ultralytics `val_batch0_pred.jpg` images remain clearly labeled as training-run validation batch outputs.
- **Dataset Limitations:** Preserved all 6 dataset limitations (SubPipe `12/12` timestamp-bucket overlap leakage, GhostVision `CC-BY-SA-4.0` vs `GPL` license conflict, unspecified SubPipe license, hardcoded `G:` `data.yaml` paths, empty-label counts `1,548` and `696`, and session-isolation limits).
- **PDF Text Extraction Note:** `pypdf` and `fitz` (PyMuPDF) are not installed in `.venv`, so PDF structural integrity was verified via `%PDF-1.4` header, byte size (`2,135,973` bytes), `/Page` count (`13`), and `/Subtype /Image` count (`14`), alongside direct inspection of the compiled source HTML.
