import io
import os
from PIL import Image
from dataclasses import dataclass
from unittest.mock import MagicMock, patch
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from django.core.files.uploadedfile import SimpleUploadedFile

from .models import SonarScan, DetectionItem
from .serializers import SonarUploadSerializer
from .services.acoustic_physics import calculate_physical_dimensions, get_physics_assumptions
from .services.aiml_integration import (
    configure_aiml_paths,
    is_aiml_module_available,
    load_aiml_detector_class,
    get_aiml_integration_status,
)
from .services.ml_service import ml_service, MLService


@dataclass
class MockDetection:
    """Mock detection dataclass matching aiml.src.inference.predict:Detection."""
    class_id: int
    class_name: str
    confidence: float
    x1: float
    y1: float
    x2: float
    y2: float



class MarineAPITests(APITestCase):
    def setUp(self):
        # Save real detector state to keep baseline simulation tests hermetic
        self._orig_subpipe_detector = ml_service.subpipe_detector
        self._orig_ghostvision_detector = ml_service.ghostvision_detector
        self._orig_subpipe_path = ml_service.subpipe_model_path
        self._orig_ghostvision_path = ml_service.ghostvision_model_path

        # Unset live detectors so baseline Phase 1-5 tests test calibrated fallback
        ml_service.subpipe_detector = None
        ml_service.ghostvision_detector = None
        ml_service.subpipe_model_path = None
        ml_service.ghostvision_model_path = None

        # Create a sample synthetic sonar image in memory
        img = Image.new("RGB", (1024, 768), color=(15, 23, 42))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format="PNG")
        img_bytes.seek(0)
        self.test_image = SimpleUploadedFile(
            name="sonar_test_scan.png",
            content=img_bytes.read(),
            content_type="image/png"
        )

    def tearDown(self):
        # Restore real detector state
        ml_service.subpipe_detector = self._orig_subpipe_detector
        ml_service.ghostvision_detector = self._orig_ghostvision_detector
        ml_service.subpipe_model_path = self._orig_subpipe_path
        ml_service.ghostvision_model_path = self._orig_ghostvision_path

    def test_health_check_endpoint(self):
        """Verify GET /health and GET /api/health."""
        url = reverse("health")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn(response.data.get("status"), ["ok", "online"])
        self.assertIn("model_loaded", response.data)
        self.assertIn("sih_problem_id", response.data)

    def test_predict_endpoint(self):
        """Verify POST /predict generates detections and persists records."""
        url = reverse("predict")
        payload = {
            "file": self.test_image,
            "confidence_threshold": 0.50,
            "iou_threshold": 0.45,
            "apply_clahe": True,
        }
        response = self.client.post(url, payload, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.data
        self.assertEqual(data["filename"], "sonar_test_scan.png")
        self.assertEqual(data["image_size"]["width"], 1024)
        self.assertEqual(data["image_size"]["height"], 768)
        self.assertEqual(data["model_status"], "simulated-calibrated")
        self.assertIn("detections", data)
        self.assertGreater(len(data["detections"]), 0)
        self.assertIn("telemetry", data)

        # Check detection structure conforming to frontend
        det0 = data["detections"][0]
        self.assertIn("id", det0)
        self.assertIn("class_name", det0)
        self.assertIn("bbox", det0)
        self.assertEqual(len(det0["bbox"]), 4)
        self.assertIn("dimensions", det0)
        self.assertIn("shadow", det0)
        self.assertIn("risk_level", det0)
        self.assertIn("is_simulated", det0)
        self.assertTrue(det0["is_simulated"])

        # Check database persistence and is_simulated flag
        self.assertEqual(SonarScan.objects.count(), 1)
        scan = SonarScan.objects.first()
        self.assertEqual(scan.model_status, "simulated-calibrated")
        self.assertGreater(DetectionItem.objects.count(), 0)
        for item in DetectionItem.objects.filter(scan=scan):
            self.assertTrue(item.is_simulated)

    def test_records_list_endpoint(self):
        """Verify GET /records/ returns persisted scans with is_simulated flag."""
        # First trigger a prediction
        predict_url = reverse("predict")
        self.client.post(predict_url, {"file": self.test_image}, format="multipart")

        # Now retrieve records
        records_url = reverse("scan-list")
        response = self.client.get(records_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["filename"], "sonar_test_scan.png")
        self.assertEqual(response.data[0]["model_status"], "simulated-calibrated")
        det0 = response.data[0]["detections"][0]
        self.assertIn("is_simulated", det0)
        self.assertTrue(det0["is_simulated"])

    def test_simulated_inference_explicit_marking(self):
        """Verify simulated detections are explicitly marked on all returned items."""
        predict_url = reverse("predict")
        response = self.client.post(predict_url, {"file": self.test_image}, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.data
        self.assertEqual(data["model_status"], "simulated-calibrated")
        for det in data["detections"]:
            self.assertTrue(det.get("is_simulated"), "Each simulated detection must have is_simulated=True")

    # -------------------------------------------------------------------------
    # Phase 2: Upload File Validation Tests
    # -------------------------------------------------------------------------
    def test_valid_jpeg_upload(self):
        """Phase 2.1: Verify valid JPEG image upload succeeds with HTTP 200."""
        jpg_buf = io.BytesIO()
        img = Image.new("RGB", (640, 480), color=(10, 20, 30))
        img.save(jpg_buf, format="JPEG")
        jpg_buf.seek(0)

        jpeg_file = SimpleUploadedFile(
            name="sonar_swath.jpg",
            content=jpg_buf.read(),
            content_type="image/jpeg"
        )
        url = reverse("predict")
        response = self.client.post(url, {"file": jpeg_file}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["filename"], "sonar_swath.jpg")
        self.assertEqual(response.data["image_size"], {"width": 640, "height": 480})

    def test_valid_png_upload(self):
        """Phase 2.2: Verify valid PNG image upload succeeds with HTTP 200."""
        png_buf = io.BytesIO()
        img = Image.new("RGB", (800, 600), color=(20, 40, 60))
        img.save(png_buf, format="PNG")
        png_buf.seek(0)

        png_file = SimpleUploadedFile(
            name="sonar_channel_01.png",
            content=png_buf.read(),
            content_type="image/png"
        )
        url = reverse("predict")
        response = self.client.post(url, {"file": png_file}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["filename"], "sonar_channel_01.png")
        self.assertEqual(response.data["image_size"], {"width": 800, "height": 600})

    def test_unsupported_file_type(self):
        """Phase 2.3: Verify unsupported file extensions/types return HTTP 400."""
        unsupported_file = SimpleUploadedFile(
            name="sonar_log.txt",
            content=b"Side-scan sonar hydrographic telemetry log text",
            content_type="text/plain"
        )
        url = reverse("predict")
        response = self.client.post(url, {"file": unsupported_file}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("file", response.data.get("errors", {}))
        error_msg = str(response.data["errors"]["file"])
        self.assertIn("Unsupported file format", error_msg)

    def test_corrupt_image(self):
        """Phase 2.4: Verify corrupt image payload returns HTTP 400 without crashing."""
        corrupt_file = SimpleUploadedFile(
            name="corrupted_scan.png",
            content=b"CORRUPT_NON_IMAGE_BINARY_PAYLOAD_GARBAGE_1234567890",
            content_type="image/png"
        )
        url = reverse("predict")
        response = self.client.post(url, {"file": corrupt_file}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("file", response.data.get("errors", {}))
        error_msg = str(response.data["errors"]["file"]).lower()
        self.assertTrue("corrupt" in error_msg or "not a valid image" in error_msg)

    def test_file_larger_than_20mb(self):
        """Phase 2.5: Verify upload larger than 20 MB is rejected with HTTP 400."""
        # 20 MB + 1 KB payload
        oversized_bytes = b"0" * (20 * 1024 * 1024 + 1024)
        oversized_file = SimpleUploadedFile(
            name="oversized_sonar.jpg",
            content=oversized_bytes,
            content_type="image/jpeg"
        )
        url = reverse("predict")
        response = self.client.post(url, {"file": oversized_file}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("file", response.data.get("errors", {}))
        error_msg = str(response.data["errors"]["file"])
        self.assertIn("exceeds maximum allowed limit of 20 MB", error_msg)

    def test_excessive_image_dimensions(self):
        """Phase 2.6: Verify images with excessive dimensions (>10000px) return HTTP 400."""
        huge_dim_buf = io.BytesIO()
        # 10500 width exceeds 10000px limit
        img = Image.new("L", (10500, 100), color=0)
        img.save(huge_dim_buf, format="PNG")
        huge_dim_buf.seek(0)

        huge_file = SimpleUploadedFile(
            name="wide_waterfall.png",
            content=huge_dim_buf.read(),
            content_type="image/png"
        )
        url = reverse("predict")
        response = self.client.post(url, {"file": huge_file}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("file", response.data.get("errors", {}))
        error_msg = str(response.data["errors"]["file"])
        self.assertIn("exceeds maximum allowed limit", error_msg)

    def test_successful_validation_leaves_file_pointer_ready(self):
        """Phase 2.7: Verify file pointer is reset to 0 after validation so downstream inference can read it."""
        png_buf = io.BytesIO()
        img = Image.new("RGB", (320, 240), color=(50, 100, 150))
        img.save(png_buf, format="PNG")
        png_buf.seek(0)
        raw_bytes = png_buf.read()
        png_buf.seek(0)

        uploaded = SimpleUploadedFile(
            name="pointer_test.png",
            content=raw_bytes,
            content_type="image/png"
        )

        serializer = SonarUploadSerializer(data={"file": uploaded})
        self.assertTrue(serializer.is_valid(), f"Validation errors: {serializer.errors}")

        validated_file = serializer.validated_data["file"]
        # File pointer must be at 0
        self.assertEqual(validated_file.tell(), 0)

        # Reading from file must yield the exact original bytes
        read_content = validated_file.read()
        self.assertEqual(read_content, raw_bytes)
        self.assertGreater(len(read_content), 0)

    # -------------------------------------------------------------------------
    # Phase 3: Explicit Acoustic Physics Assumptions & Metadata Tests
    # -------------------------------------------------------------------------
    def test_assumptions_used_in_prediction_response(self):
        """Phase 3.1: Verify assumption metadata is present in prediction response and detections."""
        predict_url = reverse("predict")
        response = self.client.post(predict_url, {"file": self.test_image}, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.data
        # Top-level assumptions_used
        self.assertIn("assumptions_used", data)
        assumptions = data["assumptions_used"]
        self.assertTrue(assumptions["is_assumed"])
        self.assertEqual(assumptions["swath_resolution_m_px"], 0.08)
        self.assertEqual(assumptions["towfish_altitude_m"], 12.5)
        self.assertEqual(assumptions["slant_range_m"], 42.0)
        self.assertEqual(assumptions["shadow_length_multiplier"], 1.45)
        self.assertEqual(assumptions["shadow_angle"], "042° True")
        self.assertEqual(assumptions["source"], "hydrographic-defaults")

        # Per-detection assumptions_used
        for det in data["detections"]:
            self.assertIn("assumptions_used", det)
            self.assertTrue(det["assumptions_used"]["is_assumed"])
            self.assertEqual(det["assumptions_used"]["towfish_altitude_m"], 12.5)

    def test_assumptions_used_in_records_list_endpoint(self):
        """Phase 3.2: Verify GET /records/ exposes assumption metadata on scan and detection items."""
        predict_url = reverse("predict")
        self.client.post(predict_url, {"file": self.test_image}, format="multipart")

        records_url = reverse("scan-list")
        response = self.client.get(records_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        record = response.data[0]
        self.assertIn("assumptions_used", record)
        self.assertTrue(record["assumptions_used"]["is_assumed"])
        self.assertEqual(record["assumptions_used"]["swath_resolution_m_px"], 0.08)

        det = record["detections"][0]
        self.assertIn("assumptions_used", det)
        self.assertTrue(det["assumptions_used"]["is_assumed"])

    def test_physics_calculations_remain_unchanged(self):
        """Phase 3.3: Verify formulas and numerical values remain exact and unchanged."""
        # bbox: [x1=100.0, y1=50.0, x2=300.0, y2=200.0]
        # pixel_w = 200, pixel_h = 150
        # width = 200 * 0.08 = 16.0
        # length = 150 * 0.08 = 12.0
        # shadow_length = 12.0 * 1.45 = 17.4
        # height = round((17.4 * 12.5) / (42.0 + 17.4), 2) = round(217.5 / 59.4, 2) = 3.66
        # volume = round(16.0 * 12.0 * 3.66, 2) = 702.72
        result = calculate_physical_dimensions(
            bbox=[100.0, 50.0, 300.0, 200.0],
            image_width=1024,
            image_height=768,
            class_name="Sunken Shipping Container"
        )

        self.assertEqual(result["dimensions"]["width"], 16.0)
        self.assertEqual(result["dimensions"]["length"], 12.0)
        self.assertEqual(result["dimensions"]["height"], 3.66)
        self.assertEqual(result["dimensions"]["volume"], 702.72)
        self.assertEqual(result["shadow"]["length"], 17.4)
        self.assertEqual(result["shadow"]["angle"], "042° True")
        self.assertEqual(result["category"], "Metal Anomaly / Heavy Cargo")
        self.assertIn("assumptions_used", result)
        self.assertTrue(result["assumptions_used"]["is_assumed"])
        self.assertEqual(result["assumptions_used"]["slant_range_m"], 42.0)

    # -------------------------------------------------------------------------
    # Phase 4: AIML Module Path Setup & Integration Preparation Tests
    # -------------------------------------------------------------------------
    def test_aiml_module_paths_resolve_correctly(self):
        """Phase 4.1: Verify AIML module path resolves dynamically to aiml/src/inference/predict.py."""
        aiml_dir, aiml_src = configure_aiml_paths()
        self.assertTrue(aiml_src.exists(), f"aiml/src must exist at {aiml_src}")

        found, err = is_aiml_module_available()
        self.assertTrue(found, f"inference.predict must be discoverable: {err}")

    def test_relevant_modules_can_be_imported_safely(self):
        """Phase 4.2: Verify inference package imports and detector loader handles missing dependencies gracefully."""
        configure_aiml_paths()
        # The inference package itself has no missing external dependencies
        import inference
        self.assertIsNotNone(inference)

        # SonarPipelineDetector loader should gracefully report missing optional deps instead of crashing
        detector_cls, reason = load_aiml_detector_class()
        # Since ultralytics is not installed yet, it must report missing optional dependency
        if detector_cls is None:
            self.assertIn("Missing optional ML dependency", reason)
        else:
            self.assertIsNotNone(detector_cls)

    def test_django_starts_when_ml_dependencies_unavailable(self):
        """Phase 4.3: Verify Django health check reports online and module discovered without crashing."""
        url = reverse("health")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data.get("status"), "online")
        self.assertFalse(response.data.get("model_loaded"))
        self.assertTrue(response.data.get("aiml_module_discovered"))

    def test_aiml_integration_status_diagnostics(self):
        """Phase 4.4: Verify diagnostic helper returns correct path and status structure."""
        status_info = get_aiml_integration_status()
        self.assertIn("aiml_src", status_info)
        self.assertIn("module_discovered", status_info)
        self.assertTrue(status_info["module_discovered"])
        self.assertIn("status_reason", status_info)

    # -------------------------------------------------------------------------
    # Phase 5: ML Service Adapter Refactoring Tests
    # -------------------------------------------------------------------------
    def test_adapter_convert_real_detection_objects(self):
        """Phase 5.1: Verify adapter converts raw Detection dataclasses accurately."""
        mock_raw = [
            MockDetection(
                class_id=0,
                class_name="Subsea Pipeline",
                confidence=0.9234,
                x1=150.0,
                y1=100.0,
                x2=350.0,
                y2=250.0
            ),
            MockDetection(
                class_id=1,
                class_name="Sunken Shipping Container",
                confidence=0.8456,
                x1=400.0,
                y1=200.0,
                x2=550.0,
                y2=320.0
            ),
        ]

        converted = ml_service.convert_detections(mock_raw, img_width=1024, img_height=768)

        self.assertEqual(len(converted), 2)

        # First detection checks
        det0 = converted[0]
        self.assertEqual(det0["id"], "DET-01")
        self.assertEqual(det0["class_id"], 0)
        self.assertEqual(det0["class_name"], "Subsea Pipeline")
        self.assertEqual(det0["confidence"], 0.923)
        self.assertEqual(det0["bbox"], [150.0, 100.0, 350.0, 250.0])
        self.assertFalse(det0["is_simulated"])
        self.assertIn("dimensions", det0)
        self.assertIn("shadow", det0)
        self.assertIn("assumptions_used", det0)
        self.assertTrue(det0["assumptions_used"]["is_assumed"])

        # Second detection checks
        det1 = converted[1]
        self.assertEqual(det1["id"], "DET-02")
        self.assertEqual(det1["class_id"], 1)
        self.assertEqual(det1["class_name"], "Sunken Shipping Container")
        self.assertEqual(det1["confidence"], 0.846)
        self.assertFalse(det1["is_simulated"])

    def test_adapter_empty_predictions_handling(self):
        """Phase 5.2: Verify adapter handles empty detection lists without errors."""
        # Directly test convert_detections with empty list
        converted = ml_service.convert_detections([], img_width=1024, img_height=768)
        self.assertEqual(converted, [])

        # Test predict flow with a mock detector that finds zero anomalies
        mock_detector = MagicMock()
        mock_detector.predict.return_value = []
        mock_detector.device = "cpu"

        # Temporary save test image to test predict() file read
        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (640, 480))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            original_detector = ml_service.detector
            ml_service.detector = mock_detector

            result = ml_service.predict(tmp_path)
            self.assertEqual(result["model_status"], "live-yolo-marine")
            self.assertEqual(result["detections"], [])
            self.assertEqual(result["image_size"], {"width": 640, "height": 480})
            self.assertIsInstance(result["inference_time_ms"], float)
        finally:
            ml_service.detector = original_detector
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_adapter_missing_ultralytics_fallback_active(self):
        """Phase 5.3 & 6B.1: Verify fallback is active when ultralytics is not installed."""
        import tempfile
        with patch("api.services.aiml_integration.load_aiml_detector_class", return_value=(None, "No module named 'ultralytics'")):
            service = MLService()
            self.assertFalse(service.ultralytics_available)
            self.assertIsNone(service.detector)
            self.assertFalse(service.is_model_loaded())

            status_info = service.get_status()
            self.assertFalse(status_info["model_loaded"])
            self.assertFalse(status_info["ultralytics_available"])

            # Verify that when detector dependency is unavailable, predict() safely uses simulated fallback
            with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
                img = Image.new("RGB", (640, 480))
                img.save(tmp.name, format="PNG")
                tmp_path = tmp.name

            try:
                result = service.predict(tmp_path)
                self.assertEqual(result["model_status"], "simulated-calibrated")
                self.assertGreater(len(result["detections"]), 0)
                for det in result["detections"]:
                    self.assertTrue(det["is_simulated"], "Fallback detections must be marked is_simulated=True")
                self.assertTrue(result["assumptions_used"]["is_assumed"])
            finally:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)

    def test_adapter_handles_initialization_failure_gracefully(self):
        """Phase 5.4: Verify model initialization errors are handled without crashing."""
        mock_detector_cls = MagicMock(side_effect=RuntimeError("Weights checkpoint corrupted"))

        with patch("api.services.aiml_integration.load_aiml_detector_class", return_value=(mock_detector_cls, None)):
            with patch("pathlib.Path.is_file", return_value=True):
                service = MLService()
                self.assertIsNone(service.detector)
                self.assertFalse(service.is_model_loaded())

    def test_adapter_live_inference_marking(self):
        """Phase 5.5: Verify live predictions are marked is_simulated=False."""
        mock_detector = MagicMock()
        mock_detector.predict.return_value = [
            MockDetection(
                class_id=0,
                class_name="Subsea Pipeline",
                confidence=0.91,
                x1=50.0,
                y1=50.0,
                x2=200.0,
                y2=150.0
            )
        ]
        mock_detector.device = "cuda:0"

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (800, 600))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            original_detector = ml_service.detector
            ml_service.detector = mock_detector

            result = ml_service.predict(tmp_path, confidence_threshold=0.70, iou_threshold=0.50)
            self.assertEqual(result["model_status"], "live-yolo-marine")
            self.assertEqual(len(result["detections"]), 1)
            det = result["detections"][0]
            self.assertFalse(det["is_simulated"], "Live detections must have is_simulated=False")
            self.assertEqual(det["class_name"], "Pipeline")

            # Check that per-request thresholds were forwarded to detector instance
            self.assertEqual(mock_detector.confidence_threshold, 0.70)
            self.assertEqual(mock_detector.iou_threshold, 0.50)
        finally:
            ml_service.detector = original_detector
            if os.path.exists(tmp_path):
                os.remove(tmp_path)


class DualModelYOLOIntegrationTests(APITestCase):
    """
    Phase 7B: Dual-Model YOLO Backend Integration Tests.
    Verifies orchestration of SubPipe (640px) and GhostVision (512px) models,
    global class taxonomy, model provenance, granular failure handling,
    thread-safe locks, model selection parameter, and database persistence.
    """
    def setUp(self):
        # Save original live detector state
        self._orig_subpipe_detector = ml_service.subpipe_detector
        self._orig_ghostvision_detector = ml_service.ghostvision_detector
        self._orig_subpipe_path = ml_service.subpipe_model_path
        self._orig_ghostvision_path = ml_service.ghostvision_model_path

        # Create temporary sonar test image
        img = Image.new("RGB", (1024, 768), color=(10, 20, 30))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format="PNG")
        img_bytes.seek(0)
        self.test_image = SimpleUploadedFile(
            name="dual_model_scan.png",
            content=img_bytes.read(),
            content_type="image/png"
        )

    def tearDown(self):
        # Restore original live detector state
        ml_service.subpipe_detector = self._orig_subpipe_detector
        ml_service.ghostvision_detector = self._orig_ghostvision_detector
        ml_service.subpipe_model_path = self._orig_subpipe_path
        ml_service.ghostvision_model_path = self._orig_ghostvision_path

    def test_dual_model_detector_initialization(self):
        """Phase 7B.1: Verify both detectors initialize with expected image sizes (640 vs 512) and weights."""
        mock_cls = MagicMock()
        with patch("api.services.aiml_integration.load_aiml_detector_class", return_value=(mock_cls, None)):
            with patch("pathlib.Path.is_file", return_value=True):
                service = MLService()
                self.assertTrue(service.ultralytics_available)
                self.assertTrue(service.is_model_loaded())
                self.assertIsNotNone(service.subpipe_detector)
                self.assertIsNotNone(service.ghostvision_detector)

                # Check that SubPipe was initialized with image_size=640 and GhostVision with image_size=512
                subpipe_call = mock_cls.call_args_list[0]
                ghostvision_call = mock_cls.call_args_list[1]
                self.assertEqual(subpipe_call.kwargs.get("image_size"), 640)
                self.assertEqual(ghostvision_call.kwargs.get("image_size"), 512)

    def test_dual_model_prediction_aggregation_and_taxonomy(self):
        """Phase 7B.2: Verify prediction aggregation maps global taxonomy, sorts by confidence, and retains provenance."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = [
            MockDetection(class_id=0, class_name="Pipeline", confidence=0.82, x1=100.0, y1=100.0, x2=250.0, y2=200.0)
        ]
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = [
            MockDetection(class_id=0, class_name="Crab-Pot", confidence=0.94, x1=300.0, y1=300.0, x2=450.0, y2=400.0)
        ]

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (1024, 768))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            result = ml_service.predict(tmp_path, model="all")
            self.assertEqual(result["model_status"], "live-dual-yolo-marine")
            self.assertEqual(len(result["detections"]), 2)

            # Verification: sorted by confidence descending -> Crab-Pot (0.94) first, Pipeline (0.82) second
            det0 = result["detections"][0]
            self.assertEqual(det0["id"], "DET-01")
            self.assertEqual(det0["confidence"], 0.94)
            self.assertEqual(det0["class_id"], 1)  # Global class ID 1 for Crab-Pot
            self.assertEqual(det0["class_name"], "Crab-Pot")
            self.assertEqual(det0["model_source"], "ghostvision")
            self.assertEqual(det0["model_local_class_id"], 0)
            self.assertFalse(det0["is_simulated"])

            det1 = result["detections"][1]
            self.assertEqual(det1["id"], "DET-02")
            self.assertEqual(det1["confidence"], 0.82)
            self.assertEqual(det1["class_id"], 0)  # Global class ID 0 for Pipeline
            self.assertEqual(det1["class_name"], "Pipeline")
            self.assertEqual(det1["model_source"], "subpipe")
            self.assertEqual(det1["model_local_class_id"], 0)
            self.assertFalse(det1["is_simulated"])

            # Verify models_executed metadata
            self.assertEqual(result["models_executed"], {
                "requested": "all",
                "successful": ["subpipe", "ghostvision"],
                "failed": []
            })
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_both_models_empty_predictions(self):
        """Phase 7B.3: Verify both models returning empty predictions yields empty list and live status, not fallback."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = []
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = []

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (640, 480))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            result = ml_service.predict(tmp_path, model="all")
            self.assertEqual(result["model_status"], "live-dual-yolo-marine")
            self.assertEqual(result["detections"], [])
            self.assertEqual(result["models_executed"]["successful"], ["subpipe", "ghostvision"])
            self.assertEqual(result["models_executed"]["failed"], [])
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_partial_failure_subpipe_fails(self):
        """Phase 7B.4: SubPipe fails during predict() but GhostVision succeeds; preserve detections and mark partial status."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.side_effect = RuntimeError("SubPipe execution failure")
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = [
            MockDetection(class_id=0, class_name="Crab-Pot", confidence=0.89, x1=50.0, y1=50.0, x2=150.0, y2=150.0)
        ]

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (640, 480))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            result = ml_service.predict(tmp_path, model="all")
            self.assertEqual(result["model_status"], "live-yolo-ghostvision (subpipe-failed)")
            self.assertEqual(len(result["detections"]), 1)
            det = result["detections"][0]
            self.assertEqual(det["model_source"], "ghostvision")
            self.assertEqual(det["class_id"], 1)
            self.assertFalse(det["is_simulated"])
            self.assertEqual(result["models_executed"], {
                "requested": "all",
                "successful": ["ghostvision"],
                "failed": ["subpipe"]
            })
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_partial_failure_ghostvision_fails(self):
        """Phase 7B.5: GhostVision fails during predict() but SubPipe succeeds; preserve detections and mark partial status."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = [
            MockDetection(class_id=0, class_name="Pipeline", confidence=0.87, x1=50.0, y1=50.0, x2=150.0, y2=150.0)
        ]
        mock_ghost = MagicMock()
        mock_ghost.predict.side_effect = RuntimeError("GhostVision execution failure")

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (640, 480))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            result = ml_service.predict(tmp_path, model="all")
            self.assertEqual(result["model_status"], "live-yolo-subpipe (ghostvision-failed)")
            self.assertEqual(len(result["detections"]), 1)
            det = result["detections"][0]
            self.assertEqual(det["model_source"], "subpipe")
            self.assertEqual(det["class_id"], 0)
            self.assertFalse(det["is_simulated"])
            self.assertEqual(result["models_executed"], {
                "requested": "all",
                "successful": ["subpipe"],
                "failed": ["ghostvision"]
            })
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_total_failure_both_fail_fallback(self):
        """Phase 7B.6: Total failure (both fail) safely falls back to calibrated simulation marked is_simulated=True."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.side_effect = RuntimeError("SubPipe hardware crash")
        mock_ghost = MagicMock()
        mock_ghost.predict.side_effect = RuntimeError("GhostVision hardware crash")

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (640, 480))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            result = ml_service.predict(tmp_path, model="all")
            self.assertEqual(result["model_status"], "simulated-calibrated")
            self.assertGreater(len(result["detections"]), 0)
            for det in result["detections"]:
                self.assertTrue(det["is_simulated"])
            self.assertEqual(result["models_executed"], {
                "requested": "all",
                "successful": [],
                "failed": ["subpipe", "ghostvision"]
            })
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_model_selection_subpipe_only(self):
        """Phase 7B.7a: model='subpipe' runs only SubPipe and ignores GhostVision."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = [
            MockDetection(class_id=0, class_name="Pipeline", confidence=0.85, x1=10, y1=10, x2=60, y2=60)
        ]
        mock_ghost = MagicMock()

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (640, 480))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            result = ml_service.predict(tmp_path, model="subpipe")
            self.assertEqual(result["model_status"], "live-yolo-subpipe")
            self.assertEqual(len(result["detections"]), 1)
            self.assertEqual(result["detections"][0]["model_source"], "subpipe")
            mock_subpipe.predict.assert_called_once()
            mock_ghost.predict.assert_not_called()
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_model_selection_ghostvision_only(self):
        """Phase 7B.7b: model='ghostvision' runs only GhostVision and ignores SubPipe."""
        mock_subpipe = MagicMock()
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = [
            MockDetection(class_id=0, class_name="Crab-Pot", confidence=0.91, x1=20, y1=20, x2=80, y2=80)
        ]

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (640, 480))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            result = ml_service.predict(tmp_path, model="ghostvision")
            self.assertEqual(result["model_status"], "live-yolo-ghostvision")
            self.assertEqual(len(result["detections"]), 1)
            self.assertEqual(result["detections"][0]["model_source"], "ghostvision")
            mock_ghost.predict.assert_called_once()
            mock_subpipe.predict.assert_not_called()
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_model_selection_via_api_and_precedence(self):
        """Phase 7B.7c: Verify API query param, body param, and precedence over query param."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = [
            MockDetection(class_id=0, class_name="Pipeline", confidence=0.85, x1=10, y1=10, x2=60, y2=60)
        ]
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = [
            MockDetection(class_id=0, class_name="Crab-Pot", confidence=0.91, x1=20, y1=20, x2=80, y2=80)
        ]
        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        # 1. Query parameter ?model=subpipe
        url = reverse("predict") + "?model=subpipe"
        resp = self.client.post(url, {"file": self.test_image}, format="multipart")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["model_status"], "live-yolo-subpipe")

        # 2. Body parameter precedence: query has ?model=subpipe but body specifies ghostvision
        img_buf = io.BytesIO(self.test_image.file.getvalue())
        img_file = SimpleUploadedFile("precedence.png", img_buf.read(), "image/png")
        url = reverse("predict") + "?model=subpipe"
        resp = self.client.post(url, {"file": img_file, "model": "ghostvision"}, format="multipart")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["model_status"], "live-yolo-ghostvision")

        # 3. Invalid model in body returns HTTP 400
        img_buf2 = io.BytesIO(self.test_image.file.getvalue())
        img_file2 = SimpleUploadedFile("invalid.png", img_buf2.read(), "image/png")
        url = reverse("predict")
        resp = self.client.post(url, {"file": img_file2, "model": "sonar_net"}, format="multipart")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("model", resp.data.get("errors", {}))

        # 4. Invalid model in query parameter returns HTTP 400
        img_buf3 = io.BytesIO(self.test_image.file.getvalue())
        img_file3 = SimpleUploadedFile("invalid_q.png", img_buf3.read(), "image/png")
        url = reverse("predict") + "?model=invalid_detector"
        resp = self.client.post(url, {"file": img_file3}, format="multipart")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Invalid model", resp.data.get("detail", ""))

    def test_threshold_forwarding_and_thread_safety(self):
        """Phase 7B.8: Verify per-request thresholds are forwarded to both models under _inference_lock."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = []
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = []

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img = Image.new("RGB", (640, 480))
            img.save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            self.assertIsNotNone(ml_service._inference_lock)
            ml_service.predict(tmp_path, confidence_threshold=0.68, iou_threshold=0.52)
            self.assertEqual(mock_subpipe.confidence_threshold, 0.68)
            self.assertEqual(mock_subpipe.iou_threshold, 0.52)
            self.assertEqual(mock_ghost.confidence_threshold, 0.68)
            self.assertEqual(mock_ghost.iou_threshold, 0.52)
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_database_persistence_with_dual_classes(self):
        """Phase 7B.9: Verify database persistence for both classes (Pipeline class_id 0 and Crab-Pot class_id 1)."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = [
            MockDetection(class_id=0, class_name="Pipeline", confidence=0.88, x1=100.0, y1=100.0, x2=250.0, y2=200.0)
        ]
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = [
            MockDetection(class_id=0, class_name="Crab-Pot", confidence=0.93, x1=300.0, y1=300.0, x2=450.0, y2=400.0)
        ]
        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        url = reverse("predict")
        resp = self.client.post(url, {"file": self.test_image}, format="multipart")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

        self.assertEqual(SonarScan.objects.count(), 1)
        scan = SonarScan.objects.first()
        self.assertEqual(scan.model_status, "live-dual-yolo-marine")

        items = DetectionItem.objects.filter(scan=scan).order_by("class_id")
        self.assertEqual(items.count(), 2)

        # Pipeline item (class 0)
        pipeline_item = items[0]
        self.assertEqual(pipeline_item.class_id, 0)
        self.assertEqual(pipeline_item.class_name, "Pipeline")
        self.assertFalse(pipeline_item.is_simulated)
        self.assertGreater(pipeline_item.length_m, 0.0)
        self.assertGreater(pipeline_item.height_m, 0.0)

        # Crab-Pot item (class 1)
        crabpot_item = items[1]
        self.assertEqual(crabpot_item.class_id, 1)
        self.assertEqual(crabpot_item.class_name, "Crab-Pot")
        self.assertFalse(crabpot_item.is_simulated)
        self.assertGreater(crabpot_item.length_m, 0.0)
        self.assertGreater(crabpot_item.height_m, 0.0)

    def test_real_weights_loaded_on_startup(self):
        """Phase 7B.10: Verify the real trained checkpoints load successfully in the environment."""
        service = MLService()
        self.assertTrue(service.is_model_loaded())
        self.assertIsNotNone(service.subpipe_detector)
        self.assertIsNotNone(service.ghostvision_detector)
        self.assertEqual(service.subpipe_detector.image_size, 640)
        self.assertEqual(service.ghostvision_detector.image_size, 512)
        status_info = service.get_status()
        self.assertTrue(status_info["model_statuses"]["subpipe"])
        self.assertTrue(status_info["model_statuses"]["ghostvision"])
        self.assertEqual(len(status_info["models"]), 2)


class Phase8BSettingsAndCLAHEIntegrationTests(APITestCase):
    """
    Phase 8B: Threshold validation, CLAHE preprocessing, temp file cleanup,
    original image preservation, and dual-model parameter propagation tests.
    """
    def setUp(self):
        self._orig_subpipe_detector = ml_service.subpipe_detector
        self._orig_ghostvision_detector = ml_service.ghostvision_detector
        self._orig_subpipe_path = ml_service.subpipe_model_path
        self._orig_ghostvision_path = ml_service.ghostvision_model_path

        # Create a low-contrast non-uniform sonar-like image so CLAHE measurably changes pixels
        img = Image.new("RGB", (128, 96), color=(100, 100, 100))
        for x in range(32, 96):
            for y in range(24, 72):
                val = 110 + ((x + y) % 15)
                img.putpixel((x, y), (val, val, val))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        self.raw_png_bytes = buf.getvalue()
        self.test_image = SimpleUploadedFile(
            name="phase8b_sonar.png",
            content=self.raw_png_bytes,
            content_type="image/png",
        )

    def tearDown(self):
        ml_service.subpipe_detector = self._orig_subpipe_detector
        ml_service.ghostvision_detector = self._orig_ghostvision_detector
        ml_service.subpipe_model_path = self._orig_subpipe_path
        ml_service.ghostvision_model_path = self._orig_ghostvision_path

    def _fresh_upload(self, name="phase8b_sonar.png"):
        return SimpleUploadedFile(name=name, content=self.raw_png_bytes, content_type="image/png")

    def test_threshold_range_and_invalid_numeric_validation(self):
        """Phase 8B.1: Accept [0.0, 1.0] boundaries and reject out-of-range, NaN, inf, and non-numeric values."""
        url = reverse("predict")

        # Boundary valid values (0.0 and 1.0) should succeed
        ml_service.subpipe_detector = None
        ml_service.ghostvision_detector = None
        for conf, iou in [(0.0, 0.0), (1.0, 1.0)]:
            resp = self.client.post(
                url,
                {
                    "file": self._fresh_upload(),
                    "confidence_threshold": conf,
                    "iou_threshold": iou,
                    "apply_clahe": False,
                },
                format="multipart",
            )
            self.assertEqual(resp.status_code, status.HTTP_200_OK)

        # Out-of-range, NaN, infinity, and invalid string values should return HTTP 400
        invalid_cases = [
            ("confidence_threshold", "-0.01"),
            ("confidence_threshold", "1.01"),
            ("confidence_threshold", "nan"),
            ("confidence_threshold", "inf"),
            ("confidence_threshold", "-inf"),
            ("confidence_threshold", "abc"),
            ("iou_threshold", "-0.1"),
            ("iou_threshold", "1.5"),
            ("iou_threshold", "NaN"),
            ("iou_threshold", "Infinity"),
            ("iou_threshold", "invalid"),
            ("apply_clahe", "not-a-bool"),
        ]
        for field, bad_value in invalid_cases:
            resp = self.client.post(
                url,
                {"file": self._fresh_upload(), field: bad_value},
                format="multipart",
            )
            self.assertEqual(
                resp.status_code,
                status.HTTP_400_BAD_REQUEST,
                f"Expected HTTP 400 for {field}={bad_value!r}, got {resp.status_code}",
            )
            self.assertIn(field, resp.data.get("errors", {}))

    def test_api_forwards_zero_thresholds_and_clahe_to_both_detectors(self):
        """Phase 8B.2: Verify POST /predict forwards confidence, iou (including 0.0), and CLAHE to both detectors."""
        captured_paths = []
        captured_shapes = []

        def record_predict(detector_name):
            def _predict(path):
                captured_paths.append((detector_name, str(path)))
                with Image.open(path) as im:
                    captured_shapes.append((detector_name, im.size))
                return []
            return _predict

        mock_subpipe = MagicMock()
        mock_subpipe.predict.side_effect = record_predict("subpipe")
        mock_ghost = MagicMock()
        mock_ghost.predict.side_effect = record_predict("ghostvision")

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        url = reverse("predict")
        resp = self.client.post(
            url,
            {
                "file": self._fresh_upload(),
                "confidence_threshold": 0.0,
                "iou_threshold": 0.72,
                "apply_clahe": True,
            },
            format="multipart",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["model_status"], "live-dual-yolo-marine")

        # Both detectors received exact thresholds (including 0.0)
        self.assertEqual(mock_subpipe.confidence_threshold, 0.0)
        self.assertEqual(mock_subpipe.iou_threshold, 0.72)
        self.assertEqual(mock_ghost.confidence_threshold, 0.0)
        self.assertEqual(mock_ghost.iou_threshold, 0.72)

        # Both detectors received the same temporary CLAHE image with preserved dimensions
        self.assertEqual(len(captured_paths), 2)
        subpipe_path, ghost_path = captured_paths[0][1], captured_paths[1][1]
        self.assertEqual(subpipe_path, ghost_path)
        self.assertEqual(captured_shapes, [("subpipe", (128, 96)), ("ghostvision", (128, 96))])

        # Scan persisted exact uploaded file untouched and recorded settings
        scan = SonarScan.objects.first()
        self.assertEqual(scan.confidence_threshold, 0.0)
        self.assertEqual(scan.iou_threshold, 0.72)
        self.assertTrue(scan.apply_clahe)
        self.assertNotEqual(subpipe_path, scan.image.path)
        with open(scan.image.path, "rb") as f:
            self.assertEqual(f.read(), self.raw_png_bytes)

        # Temporary CLAHE image was cleaned up
        self.assertFalse(os.path.exists(subpipe_path))

    def test_clahe_disabled_passes_original_path_and_skips_preprocessing(self):
        """Phase 8B.3: Verify apply_clahe=False skips CLAHE and passes original uploaded path."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = []
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = []

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        with patch.object(ml_service, "_prepare_clahe_image") as mock_clahe:
            url = reverse("predict")
            resp = self.client.post(
                url,
                {
                    "file": self._fresh_upload(),
                    "confidence_threshold": 0.65,
                    "iou_threshold": 0.50,
                    "apply_clahe": False,
                },
                format="multipart",
            )
            self.assertEqual(resp.status_code, status.HTTP_200_OK)
            mock_clahe.assert_not_called()

        scan = SonarScan.objects.first()
        self.assertFalse(scan.apply_clahe)
        mock_subpipe.predict.assert_called_once()
        mock_ghost.predict.assert_called_once()
        self.assertEqual(str(mock_subpipe.predict.call_args.args[0]), scan.image.path)
        self.assertEqual(str(mock_ghost.predict.call_args.args[0]), scan.image.path)

    def test_clahe_modifies_contrast_preserves_dimensions_and_original_file(self):
        """Phase 8B.4: Verify _prepare_clahe_image changes contrast, preserves (W, H), and keeps original untouched."""
        import hashlib
        import tempfile
        from pathlib import Path
        import numpy as np

        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp.write(self.raw_png_bytes)
            orig_path = tmp.name

        clahe_path = None
        try:
            orig_hash = hashlib.sha256(self.raw_png_bytes).hexdigest()
            clahe_path = ml_service._prepare_clahe_image(Path(orig_path), 128, 96)
            self.assertTrue(clahe_path.exists())
            self.assertNotEqual(str(clahe_path), orig_path)

            with Image.open(orig_path) as orig_im, Image.open(clahe_path) as enh_im:
                self.assertEqual(enh_im.size, orig_im.size)
                orig_arr = np.asarray(orig_im.convert("RGB"))
                enh_arr = np.asarray(enh_im.convert("RGB"))
                self.assertFalse(np.array_equal(orig_arr, enh_arr), "CLAHE output must differ from low-contrast input")

            with open(orig_path, "rb") as f:
                self.assertEqual(hashlib.sha256(f.read()).hexdigest(), orig_hash)
        finally:
            if os.path.exists(orig_path):
                os.remove(orig_path)
            if clahe_path is not None and os.path.exists(clahe_path):
                os.remove(clahe_path)

    def test_clahe_temp_file_cleaned_up_on_inference_failure_and_partial_failure(self):
        """Phase 8B.5: Temp CLAHE file is deleted even when detectors fail or partially fail."""
        import tempfile

        observed_paths = []

        def failing_predict(path):
            observed_paths.append(str(path))
            raise RuntimeError("Detector runtime failure")

        mock_subpipe = MagicMock()
        mock_subpipe.predict.side_effect = failing_predict
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = [
            MockDetection(class_id=0, class_name="Crab-Pot", confidence=0.87, x1=10, y1=10, x2=50, y2=50)
        ]

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp.write(self.raw_png_bytes)
            orig_path = tmp.name

        try:
            # 1. Partial failure (SubPipe raises, GhostVision succeeds)
            res_partial = ml_service.predict(orig_path, apply_clahe=True, model="all")
            self.assertEqual(res_partial["model_status"], "live-yolo-ghostvision (subpipe-failed)")
            self.assertFalse(res_partial["detections"][0]["is_simulated"])
            self.assertEqual(len(observed_paths), 1)
            self.assertFalse(os.path.exists(observed_paths[0]))

            # 2. Total failure (both fail -> calibrated simulation fallback)
            mock_ghost.predict.side_effect = failing_predict
            res_total = ml_service.predict(orig_path, apply_clahe=True, model="all")
            self.assertEqual(res_total["model_status"], "simulated-calibrated")
            self.assertTrue(res_total["detections"][0]["is_simulated"])
            self.assertEqual(len(observed_paths), 3)
            for p in observed_paths:
                self.assertFalse(os.path.exists(p))
        finally:
            if os.path.exists(orig_path):
                os.remove(orig_path)

    def test_clahe_preprocessing_error_handled_explicitly(self):
        """Phase 8B.6: Explicit error raised if CLAHE preprocessing fails during live inference."""
        import tempfile

        mock_subpipe = MagicMock()
        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = None

        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp.write(self.raw_png_bytes)
            orig_path = tmp.name

        try:
            with patch("cv2.imread", return_value=None):
                with self.assertRaises(ValueError) as ctx:
                    ml_service.predict(orig_path, apply_clahe=True, model="subpipe")
                self.assertIn("Unable to decode image for CLAHE preprocessing", str(ctx.exception))
            mock_subpipe.predict.assert_not_called()
        finally:
            if os.path.exists(orig_path):
                os.remove(orig_path)

    def test_predict_returns_record_uuid_and_review_persists_across_reload(self):
        """Phase 10B.1: Live POST /predict includes record_uuid and PATCH review persists across GET /records/<scan_id>/."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = [
            MockDetection(class_id=0, class_name="Pipeline", confidence=0.91, x1=10.0, y1=20.0, x2=60.0, y2=80.0)
        ]
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = []

        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        predict_resp = self.client.post(
            reverse("predict"),
            {"file": self._fresh_upload()},
            format="multipart",
        )
        self.assertEqual(predict_resp.status_code, status.HTTP_200_OK)
        det = predict_resp.data["detections"][0]
        self.assertIn("record_uuid", det)
        record_uuid = det["record_uuid"]
        scan_id = predict_resp.data["scan_id"]

        review_url = reverse("detection-review", kwargs={"pk": record_uuid})
        patch_resp = self.client.patch(
            review_url,
            {"review_status": "Approved by Hydrographer"},
            format="json",
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data["review_status"], "Approved by Hydrographer")

        detail_resp = self.client.get(reverse("scan-detail", kwargs={"pk": scan_id}))
        self.assertEqual(detail_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_resp.data["detections"][0]["review_status"], "Approved by Hydrographer")

    def test_review_patch_rejects_simulated_detection(self):
        """Phase 10B.2: Simulated fallback detections cannot be approved or persisted as verified records."""
        ml_service.subpipe_detector = None
        ml_service.ghostvision_detector = None

        predict_resp = self.client.post(
            reverse("predict"),
            {"file": self._fresh_upload()},
            format="multipart",
        )
        self.assertEqual(predict_resp.status_code, status.HTTP_200_OK)
        sim_det = predict_resp.data["detections"][0]
        self.assertTrue(sim_det["is_simulated"])
        sim_uuid = sim_det["record_uuid"]

        review_url = reverse("detection-review", kwargs={"pk": sim_uuid})
        patch_resp = self.client.patch(
            review_url,
            {"review_status": "Approved by Hydrographer"},
            format="json",
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Simulated detections", patch_resp.data.get("detail", ""))
        item = DetectionItem.objects.get(id=sim_uuid)
        self.assertNotEqual(item.review_status, "Approved by Hydrographer")

    def test_root_and_models_endpoints_expose_registry_metadata(self):
        """Combined backend endpoints: GET / and GET /models report SubPipe (640px) and GhostVision (512px)."""
        root_resp = self.client.get(reverse("api-root"))
        self.assertEqual(root_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(root_resp.data.get("problem_statement"), "26057")
        self.assertIn("models", root_resp.data.get("endpoints", {}))

        models_resp = self.client.get(reverse("models-list"))
        self.assertEqual(models_resp.status_code, status.HTTP_200_OK)
        catalog = models_resp.data.get("models", [])
        self.assertEqual(len(catalog), 2)
        by_id = {m["model_id"]: m for m in catalog}
        self.assertEqual(by_id["pipeline"]["image_size"], 640)
        self.assertEqual(by_id["pipeline"]["class_names"], ["Pipeline"])
        self.assertEqual(by_id["crab_pot"]["image_size"], 512)
        self.assertEqual(by_id["crab_pot"]["class_names"], ["Crab-Pot"])

    def test_model_id_aliases_and_bmp_upload_support(self):
        """Support model_id aliases (pipeline/crab_pot) and BMP image uploads."""
        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = [
            MockDetection(class_id=0, class_name="Pipeline", confidence=0.88, x1=10.0, y1=20.0, x2=60.0, y2=80.0)
        ]
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = []
        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        bmp_buf = io.BytesIO()
        Image.new("RGB", (64, 64), color=(15, 30, 45)).save(bmp_buf, format="BMP")
        bmp_file = SimpleUploadedFile("sonar_bmp.bmp", bmp_buf.getvalue(), content_type="image/bmp")

        resp_pipe = self.client.post(
            reverse("predict"),
            {"file": bmp_file, "model_id": "pipeline"},
            format="multipart",
        )
        self.assertEqual(resp_pipe.status_code, status.HTTP_200_OK)
        self.assertTrue(resp_pipe.data["success"])
        self.assertEqual(resp_pipe.data["model_id"], "pipeline")
        self.assertEqual(resp_pipe.data["model_status"], "live-yolo-subpipe")
        self.assertEqual(resp_pipe.data["detections"][0]["bbox"], {"x1": 10.0, "y1": 20.0, "x2": 60.0, "y2": 80.0})
        mock_subpipe.predict.assert_called_once()
        mock_ghost.predict.assert_not_called()

        resp_crab = self.client.post(
            reverse("predict") + "?model_id=crab_pot",
            {"file": self._fresh_upload()},
            format="multipart",
        )
        self.assertEqual(resp_crab.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_crab.data["model_status"], "live-yolo-ghostvision")
        mock_ghost.predict.assert_called_once()

    def test_empty_upload_rejected_and_failed_inference_cleans_up_orphan_scan(self):
        """Reject 0-byte upload HTTP 400 and delete orphaned SonarScan when predict() raises."""
        empty_file = SimpleUploadedFile("empty.png", b"", content_type="image/png")
        empty_resp = self.client.post(reverse("predict"), {"file": empty_file}, format="multipart")
        self.assertEqual(empty_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("empty", str(empty_resp.data.get("errors", {})).lower())

        with patch.object(ml_service, "predict", side_effect=RuntimeError("Forced inference failure")):
            err_resp = self.client.post(
                reverse("predict"),
                {"file": self._fresh_upload()},
                format="multipart",
            )
        self.assertEqual(err_resp.status_code, status.HTTP_500_INTERNAL_SERVER_ERROR)
        self.assertEqual(SonarScan.objects.count(), 0)

    def test_none_thresholds_reset_to_defaults(self):
        """Passing None thresholds resets detectors to 0.25 / 0.45 instead of leaking prior request values."""
        import tempfile

        mock_subpipe = MagicMock()
        mock_subpipe.predict.return_value = []
        mock_ghost = MagicMock()
        mock_ghost.predict.return_value = []
        ml_service.subpipe_detector = mock_subpipe
        ml_service.ghostvision_detector = mock_ghost

        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            Image.new("RGB", (64, 64)).save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            ml_service.predict(tmp_path, confidence_threshold=0.88, iou_threshold=0.22)
            self.assertEqual(mock_subpipe.confidence_threshold, 0.88)
            ml_service.predict(tmp_path, confidence_threshold=None, iou_threshold=None)
            self.assertEqual(mock_subpipe.confidence_threshold, 0.25)
            self.assertEqual(mock_subpipe.iou_threshold, 0.45)
            self.assertEqual(mock_ghost.confidence_threshold, 0.25)
            self.assertEqual(mock_ghost.iou_threshold, 0.45)
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)




