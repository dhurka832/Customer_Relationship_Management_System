from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include


def api_root(request):
    return JsonResponse({
        "service": "PulseCRM API",
        "status": "running",
        "api_base": "/api/",
        "frontend_dev_url": "http://localhost:5173",
    })


urlpatterns = [
    path('', api_root, name='api-root'),
    path('admin/', admin.site.urls),
    path('api/', include("crm_app.api_urls")),
]
