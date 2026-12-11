import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.generics import ListAPIView, RetrieveAPIView, UpdateAPIView

from .models import SonarScan, DetectionItem
from .serializers import SonarScanSerializer, DetectionItemSerializer, SonarUploadSerializer
from .services.ml_service import ml_service, normalize_model_selection

logger = logging.getLogger(__name__)


class RootAPIView(APIView):
    """
    Root API index.
    GET / or GET /api/
    """
    def get(self, request, *args, **kwargs):
        status_info = ml_service.get_status()
        return Response({
            "message": "Underwater Marine Detection API",
            "problem_statement": status_info.get("sih_problem_id", "26057"),
            "backend": "Django REST Framework",
            "model_loaded": ml_service.is_model_loaded(),
            "endpoints": {
                "health": "/health",
                "models": "/models",
                "predict": "/predict",
                "records": "/records/",
                "review": "/detections/<uuid>/review/",
            },
        }, status=status.HTTP_200_OK)


class HealthCheckView(APIView):
    """
    Health probe endpoint.
    Used by frontend to check service availability and model loading status.
    GET /health or GET /api/health
    """
    def get(self, request, *args, **kwargs):
        status_info = ml_service.get_status()
        return Response({
            **status_info,
            "status": "online",
            "model_loaded": ml_service.is_model_loaded(),
        }, status=status.HTTP_200_OK)


class ModelsListView(APIView):
    """
    Lists registered sonar detection models, supported aliases, input sizes, and load status.
    GET /models or GET /api/models
    """
    def get(self, request, *args, **kwargs):
        status_info = ml_service.get_status()
        return Response({
            "models": ml_service.get_models_catalog(),
            "device": status_info.get("device", "cpu"),
        }, status=status.HTTP_200_OK)


class SonarPredictView(APIView):
    """
    Inference endpoint for underwater marine debris and anomaly detection.
    Accepts multipart image uploads, executes YOLOv8 / calibrated acoustic physics,
    persists scan records, and returns structured SIH-26057 detection JSON.
    POST /predict or POST /api/predict
    """
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, *args, **kwargs):
        serializer = SonarUploadSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": "Invalid upload payload", "errors": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST
            )

        uploaded_file = serializer.validated_data["file"]
        conf_thresh = serializer.validated_data.get("confidence_threshold", 0.25)
        iou_thresh = serializer.validated_data.get("iou_threshold", 0.45)
        apply_clahe = serializer.validated_data.get("apply_clahe", False)

        # Body parameter ('model' or 'model_id' alias) takes precedence over query parameter
        if "model" in request.data:
            model_selection = serializer.validated_data.get("model", "all")
        elif "model_id" in request.data:
            model_selection = serializer.validated_data.get("model_id", "all")
        elif "model" in request.query_params or "model_id" in request.query_params:
            query_model = (
                request.query_params.get("model")
                if "model" in request.query_params
                else request.query_params.get("model_id", "")
            )
            if not query_model:
                return Response(
                    {"detail": "Invalid model ''. Allowed options are: 'all', 'subpipe', 'ghostvision'."},
                    status=status.HTTP_400_BAD_REQUEST
                )
            try:
                model_selection = normalize_model_selection(query_model)
            except ValueError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        else:
            model_selection = serializer.validated_data.get("model", "all")

        scan = None
        try:
            # 1. Save scan record to database and disk
            scan = SonarScan.objects.create(
                image=uploaded_file,
                filename=uploaded_file.name,
                confidence_threshold=conf_thresh,
                iou_threshold=iou_thresh,
                apply_clahe=apply_clahe,
            )

            # 2. Run inference
            result = ml_service.predict(
                image_path=scan.image.path,
                confidence_threshold=conf_thresh,
                iou_threshold=iou_thresh,
                apply_clahe=apply_clahe,
                model=model_selection
            )
            # Ensure the response uses the original user-provided filename
            result["filename"] = scan.filename

            # 3. Update scan record with inferred metrics
            scan.width = result["image_size"]["width"]
            scan.height = result["image_size"]["height"]
            scan.inference_time_ms = result["inference_time_ms"]
            scan.postprocess_time_ms = result["postprocess_time_ms"]
            scan.model_status = result["model_status"]
            scan.swath_resolution = result["swath_resolution"]
            scan.acoustic_frequency = result["acoustic_frequency"]
            scan.swath_width = result["swath_width"]
            scan.telemetry = result["telemetry"]
            scan.save()

            # 4. Persist individual detection items
            for det in result.get("detections", []):
                bbox = det.get("bbox", [0, 0, 0, 0])
                dims = det.get("dimensions", {})
                shadow = det.get("shadow", {})
                created_item = DetectionItem.objects.create(
                    scan=scan,
                    det_id=det.get("id", "DET-01"),
                    class_id=det.get("class_id", 0),
                    class_name=det.get("class_name", "Anomaly"),
                    category=det.get("category", "General Anomaly"),
                    confidence=det.get("confidence", 0.0),
                    bbox_x1=bbox[0],
                    bbox_y1=bbox[1],
                    bbox_x2=bbox[2],
                    bbox_y2=bbox[3],
                    length_m=dims.get("length", 0.0),
                    width_m=dims.get("width", 0.0),
                    height_m=dims.get("height", 0.0),
                    volume_m3=dims.get("volume", 0.0),
                    shadow_length_m=shadow.get("length", 0.0),
                    shadow_angle=shadow.get("angle", "042° True"),
                    acoustic_signature=det.get("acoustic_signature", ""),
                    risk_level=det.get("risk_level", "LOW HAZARD"),
                    risk_details=det.get("risk_details", ""),
                    review_status=det.get("review_status", "Pending Sign-off"),
                    backscatter_db=det.get("backscatter_db", "+14.0 dB"),
                    is_simulated=det.get("is_simulated", True),
                )
                det["record_uuid"] = str(created_item.id)

            # Return response matching frontend contract directly
            result["scan_id"] = str(scan.id)

            # Compatibility contract for origin/main frontend (when model_id is explicitly requested)
            requested_model_id = (
                request.data.get("model_id")
                or request.query_params.get("model_id")
            )
            if requested_model_id:
                catalog_by_alias = {}
                for entry in ml_service.get_models_catalog():
                    catalog_by_alias[entry["model_id"]] = entry
                    for alias in entry.get("aliases", []):
                        catalog_by_alias[alias] = entry
                model_meta = catalog_by_alias.get(str(requested_model_id).lower(), {})
                result["success"] = True
                result["model_id"] = model_meta.get("model_id", requested_model_id)
                result["model_name"] = model_meta.get("model_name", model_selection)
                result["device"] = ml_service.get_status().get("device", "cpu")
                for det in result.get("detections", []):
                    bbox = det.get("bbox")
                    if isinstance(bbox, (list, tuple)) and len(bbox) == 4:
                        det["bbox"] = {
                            "x1": bbox[0],
                            "y1": bbox[1],
                            "x2": bbox[2],
                            "y2": bbox[3],
                        }

            return Response(result, status=status.HTTP_200_OK)

        except Exception as e:
            if scan is not None:
                try:
                    if scan.image:
                        scan.image.delete(save=False)
                    scan.delete()
                except Exception:
                    logger.warning("Failed to clean up orphaned scan %s after error", scan.id)
            logger.exception("Inference error: %s", e)
            return Response(
                {"detail": f"Inference processing failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class SonarScanListView(ListAPIView):
    """Retrieve history of all side-scan sonar analyses."""
    queryset = SonarScan.objects.all()
    serializer_class = SonarScanSerializer


class SonarScanDetailView(RetrieveAPIView):
    """Retrieve full analysis report for a single sonar scan."""
    queryset = SonarScan.objects.all()
    serializer_class = SonarScanSerializer


class DetectionReviewUpdateView(UpdateAPIView):
    """Update review status (e.g. Lead Hydrographer Sign-off) on a detection item."""
    queryset = DetectionItem.objects.all()
    serializer_class = DetectionItemSerializer

    def patch(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.is_simulated:
            return Response(
                {"detail": "Simulated detections cannot be approved or persisted as verified records."},
                status=status.HTTP_400_BAD_REQUEST
            )
        new_status = request.data.get("review_status")
        if new_status:
            instance.review_status = new_status
            instance.save()
            return Response(DetectionItemSerializer(instance).data)
        return Response({"detail": "review_status field is required"}, status=status.HTTP_400_BAD_REQUEST)
