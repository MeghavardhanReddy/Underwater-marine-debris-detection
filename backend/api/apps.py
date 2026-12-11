from django.apps import AppConfig


class ApiConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'api'

    def ready(self):
        # Configure safe AIML module import paths on startup
        try:
            from .services.aiml_integration import configure_aiml_paths
            configure_aiml_paths()
        except Exception:
            pass
