import uuid
from django.db import models


class SonarScan(models.Model):
    """Stores metadata and results for an uploaded Side-Scan Sonar (SSS) image."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    image = models.ImageField(upload_to="sonar_scans/%Y/%m/")
    filename = models.CharField(max_length=255)
    width = models.PositiveIntegerField(default=1024)
    height = models.PositiveIntegerField(default=768)
    confidence_threshold = models.FloatField(default=0.25)
    iou_threshold = models.FloatField(default=0.45)
    apply_clahe = models.BooleanField(default=False)
    inference_time_ms = models.FloatField(default=0.0)
    postprocess_time_ms = models.FloatField(default=0.0)
    model_status = models.CharField(max_length=64, default="simulated-calibrated")
    swath_resolution = models.CharField(max_length=32, default="0.08 m/px")
    acoustic_frequency = models.CharField(max_length=32, default="360 kHz")
    swath_width = models.CharField(max_length=32, default="120 m")
    telemetry = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Scan {self.filename} ({self.created_at.strftime('%Y-%m-%d %H:%M')})"


class DetectionItem(models.Model):
    """Individual debris/anomaly detection record belonging to a SonarScan."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    scan = models.ForeignKey(SonarScan, related_name="detections", on_delete=models.CASCADE)
    det_id = models.CharField(max_length=32)  # e.g. "DET-01"
    class_id = models.IntegerField(default=0)
    class_name = models.CharField(max_length=128)
    category = models.CharField(max_length=128)
    confidence = models.FloatField()
    bbox_x1 = models.FloatField()
    bbox_y1 = models.FloatField()
    bbox_x2 = models.FloatField()
    bbox_y2 = models.FloatField()
    length_m = models.FloatField(default=0.0)
    width_m = models.FloatField(default=0.0)
    height_m = models.FloatField(default=0.0)
    volume_m3 = models.FloatField(default=0.0)
    shadow_length_m = models.FloatField(default=0.0)
    shadow_angle = models.CharField(max_length=32, default="042° True")
    acoustic_signature = models.TextField(blank=True)
    risk_level = models.CharField(max_length=64, default="LOW HAZARD")
    risk_details = models.TextField(blank=True)
    review_status = models.CharField(max_length=64, default="Pending Marine Hydrographer Sign-off")
    backscatter_db = models.CharField(max_length=32, default="+14.2 dB")
    is_simulated = models.BooleanField(default=True)

    class Meta:
        ordering = ["-confidence"]

    def __str__(self):
        return f"{self.det_id}: {self.class_name} ({self.confidence:.2f})"
