
from django.contrib import admin
from django.urls import path, include, re_path
from django.http import FileResponse, Http404
from pathlib import Path
from django.conf import settings


FRONTEND_DIST = Path(settings.BASE_DIR) / "frontend" / "dist"


def serve_react(request, path=""):
    index_file = FRONTEND_DIST / "index.html"

    if not index_file.exists():
        raise Http404("React frontend build not found. Run npm run build.")

    return FileResponse(open(index_file, "rb"), content_type="text/html")


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("crm_app.api_urls")),

    re_path(r"^(?!api/|admin/).*", serve_react),
]
