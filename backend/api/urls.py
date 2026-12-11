from django.urls import path
from .views import (
    RootAPIView,
    HealthCheckView,
    ModelsListView,
    SonarPredictView,
    SonarScanListView,
    SonarScanDetailView,
    DetectionReviewUpdateView,
)

urlpatterns = [
    path("", RootAPIView.as_view(), name="api-root"),
    # Core Front-facing Endpoints (matches frontend/src/services/api.js & registry metadata)
    path("health", HealthCheckView.as_view(), name="health"),
    path("models", ModelsListView.as_view(), name="models-list"),
    path("predict", SonarPredictView.as_view(), name="predict"),

    # RESTful Management & Records Endpoints
    path("records/", SonarScanListView.as_view(), name="scan-list"),
    path("records/<uuid:pk>/", SonarScanDetailView.as_view(), name="scan-detail"),
    path("detections/<uuid:pk>/review/", DetectionReviewUpdateView.as_view(), name="detection-review"),
]
