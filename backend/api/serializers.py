import math
import warnings
from pathlib import Path
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers
from .models import SonarScan, DetectionItem
from .services.acoustic_physics import get_physics_assumptions
from .services.ml_service import normalize_model_selection

# Upload constraints for marine sonar images
MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024  # 20 MB
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP", "BMP"}
MAX_DIMENSION = 10000
MAX_TOTAL_PIXELS = 50_000_000  # 50 Megapixels


class DetectionItemSerializer(serializers.ModelSerializer):
    bbox = serializers.SerializerMethodField()
    dimensions = serializers.SerializerMethodField()
    shadow = serializers.SerializerMethodField()
    assumptions_used = serializers.SerializerMethodField()

    class Meta:
        model = DetectionItem
        fields = [
            "id",
            "det_id",
            "class_id",
            "class_name",
            "category",
            "confidence",
            "bbox",
            "dimensions",
            "shadow",
            "acoustic_signature",
            "risk_level",
            "risk_details",
            "review_status",
            "backscatter_db",
            "is_simulated",
            "assumptions_used",
        ]

    def get_bbox(self, obj):
        return [obj.bbox_x1, obj.bbox_y1, obj.bbox_x2, obj.bbox_y2]

    def get_dimensions(self, obj):
        return {
            "length": obj.length_m,
            "width": obj.width_m,
            "height": obj.height_m,
            "volume": obj.volume_m3,
        }

    def get_shadow(self, obj):
        return {
            "length": obj.shadow_length_m,
            "angle": obj.shadow_angle,
        }

    def get_assumptions_used(self, obj):
        return get_physics_assumptions()


class SonarScanSerializer(serializers.ModelSerializer):
    image_size = serializers.SerializerMethodField()
    assumptions_used = serializers.SerializerMethodField()
    detections = DetectionItemSerializer(many=True, read_only=True)

    class Meta:
        model = SonarScan
        fields = [
            "id",
            "filename",
            "image",
            "image_size",
            "inference_time_ms",
            "postprocess_time_ms",
            "model_status",
            "swath_resolution",
            "acoustic_frequency",
            "swath_width",
            "detections",
            "telemetry",
            "assumptions_used",
            "created_at",
        ]

    def get_image_size(self, obj):
        return {"width": obj.width, "height": obj.height}

    def get_assumptions_used(self, obj):
        return get_physics_assumptions()


class SonarUploadSerializer(serializers.Serializer):
    file = serializers.FileField(required=True)
    confidence_threshold = serializers.FloatField(required=False, default=0.25, min_value=0.0, max_value=1.0)
    iou_threshold = serializers.FloatField(required=False, default=0.45, min_value=0.0, max_value=1.0)
    apply_clahe = serializers.BooleanField(required=False, default=False)
    model = serializers.CharField(required=False, default="all")
    model_id = serializers.CharField(required=False, allow_blank=False)

    def _validate_unit_threshold(self, value, field_name):
        if not math.isfinite(value) or value < 0.0 or value > 1.0:
            raise serializers.ValidationError(
                f"{field_name} must be a finite number between 0.0 and 1.0."
            )
        return float(value)

    def validate_confidence_threshold(self, value):
        return self._validate_unit_threshold(value, "confidence_threshold")

    def validate_iou_threshold(self, value):
        return self._validate_unit_threshold(value, "iou_threshold")

    def validate_model(self, value):
        try:
            return normalize_model_selection(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc))

    def validate_model_id(self, value):
        try:
            return normalize_model_selection(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc))

    def validate_file(self, file):
        """
        Validates uploaded sonar image:
        1. Rejects empty 0-byte uploads and enforces maximum size of 20 MB.
        2. Enforces allowed extensions (.jpg, .jpeg, .png, .webp, .bmp).
        3. Verifies actual image integrity, decompression safety, and format via Pillow.
        4. Enforces dimension limits (<= 10000px, <= 50MP).
        5. Resets file pointer so downstream inference can read it.
        """
        if file.size == 0:
            raise serializers.ValidationError("Uploaded file is empty.")

        # 1. Enforce size limit
        if file.size > MAX_UPLOAD_SIZE_BYTES:
            max_mb = MAX_UPLOAD_SIZE_BYTES // (1024 * 1024)
            raise serializers.ValidationError(
                f"File size exceeds maximum allowed limit of {max_mb} MB."
            )

        # 2. Check extension
        ext = Path(file.name).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise serializers.ValidationError(
                f"Unsupported file format '{ext}'. Only JPEG, PNG, BMP, and WebP images are supported."
            )

        # 3. Verify actual image contents via Pillow
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                img = Image.open(file)
                img_format = img.format

                if img_format not in ALLOWED_PIL_FORMATS:
                    raise serializers.ValidationError(
                        f"Unsupported image format '{img_format}'. Only JPEG, PNG, BMP, and WebP are accepted."
                    )

                # Check dimensions
                width, height = img.size
                if width > MAX_DIMENSION or height > MAX_DIMENSION:
                    raise serializers.ValidationError(
                        f"Image dimension ({width}x{height}) exceeds maximum allowed limit of {MAX_DIMENSION}px."
                    )
                if width * height > MAX_TOTAL_PIXELS:
                    raise serializers.ValidationError(
                        f"Total image pixels ({width * height}) exceed maximum allowed limit of {MAX_TOTAL_PIXELS} pixels."
                    )

                # Verify structural integrity
                img.verify()
        except serializers.ValidationError:
            raise
        except (
            UnidentifiedImageError,
            IOError,
            SyntaxError,
            ValueError,
            Image.DecompressionBombError,
            Image.DecompressionBombWarning,
        ):
            raise serializers.ValidationError("Uploaded file is corrupt or not a valid image.")
        except Exception as e:
            raise serializers.ValidationError(f"Invalid image file: {str(e)}")
        finally:
            # Crucial: reset file pointer so downstream operations can read from byte 0
            file.seek(0)

        return file
