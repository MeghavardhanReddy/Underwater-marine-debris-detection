from django.contrib import admin
from .models import SonarScan, DetectionItem


class DetectionItemInline(admin.TabularInline):
    model = DetectionItem
    extra = 0
    readonly_fields = ("det_id", "class_name", "category", "confidence", "length_m", "width_m", "height_m", "risk_level", "is_simulated")


@admin.register(SonarScan)
class SonarScanAdmin(admin.ModelAdmin):
    list_display = ("filename", "created_at", "model_status", "inference_time_ms", "swath_resolution")
    list_filter = ("model_status", "created_at")
    search_fields = ("filename", "id")
    inlines = [DetectionItemInline]


@admin.register(DetectionItem)
class DetectionItemAdmin(admin.ModelAdmin):
    list_display = ("det_id", "class_name", "category", "confidence", "risk_level", "review_status", "is_simulated")
    list_filter = ("category", "risk_level", "review_status", "is_simulated")
    search_fields = ("det_id", "class_name", "risk_details")
