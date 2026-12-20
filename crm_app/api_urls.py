from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    CustomerViewSet,
    FollowUpViewSet,
    LeadViewSet,
    crm_agent_chat_api,
    crm_agent_reset_api,
    dashboard_api,
    login_api,
    me_api,
    register_api,
    send_email_api,
    users_list_api,
)

router = DefaultRouter()
router.register(r"customers", CustomerViewSet, basename="customer")
router.register(r"leads", LeadViewSet, basename="lead")
router.register(r"followups", FollowUpViewSet, basename="followup")

urlpatterns = [
    path("auth/login/", login_api, name="api-login"),
    path("auth/register/", register_api, name="api-register"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="api-token-refresh"),
    path("auth/me/", me_api, name="api-me"),
    path("auth/users/", users_list_api, name="api-users"),
    path("dashboard/", dashboard_api, name="api-dashboard"),
    path("email/send/", send_email_api, name="api-send-email"),
    path("agent/chat/", crm_agent_chat_api, name="crm-agent-chat"),
    path("agent/reset/", crm_agent_reset_api, name="crm-agent-reset"),
    path("", include(router.urls)),
]
