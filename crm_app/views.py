import re
import smtplib
from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db.models import Sum
from django.utils import timezone
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Customer, FollowUp, Lead
from .serializers import (
    CustomerSerializer,
    FollowUpSerializer,
    LeadSerializer,
    UserSummarySerializer,
)


class IsAdminOrReadOnly(BasePermission):
    """Allow authenticated users to read; restrict writes to Admin (superuser)."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return bool(request.user.is_superuser)


def get_user_role(user: User) -> str:
    """Return 'admin' for superusers and 'sales' for standard sales reps."""
    return "admin" if user.is_superuser else "sales"


def _auth_payload(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSummarySerializer(user).data,
    }


@api_view(["POST"])
@permission_classes([AllowAny])
def login_api(request):
    username = (request.data.get("username") or "").strip()
    password = request.data.get("password") or ""
    if not username or not password:
        return Response(
            {"detail": "Username and password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    matched_user = User.objects.filter(username__iexact=username).first()
    auth_username = matched_user.username if matched_user else username
    user = authenticate(request, username=auth_username, password=password)
    if user is None:
        return Response(
            {"detail": "Invalid username or password."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    return Response(_auth_payload(user))


@api_view(["POST"])
@permission_classes([AllowAny])
def register_api(request):
    username = (request.data.get("username") or "").strip()
    password = request.data.get("password") or ""
    password2 = request.data.get("password2") or ""

    if not username or not password:
        return Response(
            {"detail": "Username and password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if User.objects.filter(username__iexact=username).exists():
        return Response({"detail": "Username already exists."}, status=status.HTTP_400_BAD_REQUEST)
    if password != password2:
        return Response({"detail": "Passwords do not match."}, status=status.HTTP_400_BAD_REQUEST)
    if len(password) < 6:
        return Response(
            {"detail": "Password must be at least 6 characters long."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not re.search(r"[A-Z]", password):
        return Response(
            {"detail": "Password must contain at least one uppercase letter."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not re.search(r"[0-9]", password):
        return Response(
            {"detail": "Password must contain at least one number."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not re.search(r"[!@#$%^&*]", password):
        return Response(
            {"detail": "Password must contain at least one special character (!@#$%^&*)."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = User.objects.create_user(username=username, password=password)
    return Response(_auth_payload(user), status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me_api(request):
    return Response(UserSummarySerializer(request.user).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def users_list_api(request):
    if request.user.is_superuser:
        users = User.objects.all().order_by("username")
    else:
        users = User.objects.filter(id=request.user.id)
    return Response(UserSummarySerializer(users, many=True).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard_api(request):
    is_admin = request.user.is_superuser
    role = get_user_role(request.user)

    total_customers = Customer.objects.count()
    leads_qs = Lead.objects.select_related("customer", "assigned_to").all()
    followups_qs = FollowUp.objects.select_related("lead__customer").filter(completed=False)
    if not is_admin:
        leads_qs = leads_qs.filter(assigned_to=request.user)
        followups_qs = followups_qs.filter(lead__assigned_to=request.user)

    total_leads = leads_qs.count()
    won_leads = leads_qs.filter(status="Won").count()
    lost_leads = leads_qs.filter(status="Lost").count()
    active_followups = followups_qs.count()
    potential_revenue = leads_qs.aggregate(total=Sum("expected_value"))["total"] or 0

    return Response(
        {
            "is_admin": is_admin,
            "role": role,
            "username": request.user.username,
            "total_customers": total_customers,
            "total_leads": total_leads,
            "won_leads": won_leads,
            "lost_leads": lost_leads,
            "active_followups": active_followups,
            "potential_revenue": float(potential_revenue),
            "recent_leads": LeadSerializer(leads_qs.order_by("-created_at")[:5], many=True).data,
            "pending_followups": FollowUpSerializer(
                followups_qs.order_by("Followup_date")[:5], many=True
            ).data,
        }
    )


class CustomerViewSet(viewsets.ModelViewSet):
    queryset = Customer.objects.all().order_by("-created_at")
    serializer_class = CustomerSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "email", "phone", "company", "city"]
    ordering_fields = ["name", "created_at"]

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    @action(detail=True, methods=["get"])
    def dossier(self, request, pk=None):
        customer = self.get_object()
        leads_qs = Lead.objects.filter(customer=customer).select_related("customer", "assigned_to")
        if not request.user.is_superuser:
            leads_qs = leads_qs.filter(assigned_to=request.user)
        followups_qs = FollowUp.objects.filter(lead__in=leads_qs).select_related(
            "lead__customer", "lead__assigned_to"
        )
        return Response(
            {
                "customer": CustomerSerializer(customer).data,
                "leads": LeadSerializer(leads_qs.order_by("-created_at"), many=True).data,
                "followups": FollowUpSerializer(
                    followups_qs.order_by("-Followup_date", "-created_at"), many=True
                ).data,
            }
        )


class LeadViewSet(viewsets.ModelViewSet):
    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["customer__name", "assigned_to__username", "status"]
    ordering_fields = ["expected_value", "created_at"]

    def get_queryset(self):
        qs = Lead.objects.select_related("customer", "assigned_to").order_by("-created_at")
        if not self.request.user.is_superuser:
            qs = qs.filter(assigned_to=self.request.user)
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def perform_create(self, serializer):
        if self.request.user.is_superuser:
            serializer.save()
        else:
            requested_assignee = serializer.validated_data.get("assigned_to")
            if requested_assignee and requested_assignee != self.request.user:
                raise PermissionDenied("Sales users can only assign leads to themselves.")
            serializer.save(assigned_to=self.request.user)

    def perform_update(self, serializer):
        lead = self.get_object()
        if not self.request.user.is_superuser:
            if lead.assigned_to != self.request.user:
                raise PermissionDenied("You can only update leads assigned to you.")
            serializer.save(assigned_to=self.request.user)
        else:
            serializer.save()

    def perform_destroy(self, instance):
        if not self.request.user.is_superuser:
            raise PermissionDenied("Only Admin users can delete leads.")
        instance.delete()


class FollowUpViewSet(viewsets.ModelViewSet):
    serializer_class = FollowUpSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["lead__customer__name", "notes"]
    ordering_fields = ["Followup_date", "created_at"]

    def get_queryset(self):
        qs = FollowUp.objects.select_related("lead__customer", "lead__assigned_to").order_by(
            "completed", "Followup_date", "-created_at"
        )
        if not self.request.user.is_superuser:
            qs = qs.filter(lead__assigned_to=self.request.user)
        return qs

    def perform_create(self, serializer):
        lead = serializer.validated_data["lead"]
        if not self.request.user.is_superuser and lead.assigned_to != self.request.user:
            raise PermissionDenied("You can only add follow-ups to leads assigned to you.")
        serializer.save()

    def perform_update(self, serializer):
        followup = self.get_object()
        if not self.request.user.is_superuser and followup.lead.assigned_to != self.request.user:
            raise PermissionDenied("You can only update follow-ups on your assigned leads.")
        serializer.save()

    def perform_destroy(self, instance):
        if not self.request.user.is_superuser and instance.lead.assigned_to != self.request.user:
            raise PermissionDenied("You can only delete follow-ups on your assigned leads.")
        instance.delete()


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def send_email_api(request):
    customer_id = request.data.get("customer_id")
    recipient_email = (request.data.get("recipient_email") or "").strip()
    subject = (request.data.get("subject") or "").strip()
    message = (request.data.get("message") or "").strip()
    log_followup = bool(request.data.get("log_followup", False))

    customer = None
    if customer_id:
        customer = Customer.objects.filter(id=customer_id).first()
        if not customer:
            return Response({"detail": "Selected customer not found."}, status=status.HTTP_404_NOT_FOUND)
        if not recipient_email:
            recipient_email = customer.email

    if not recipient_email or not subject or not message:
        return Response(
            {"detail": "recipient_email, subject, and message are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        validate_email(recipient_email)
    except ValidationError:
        return Response(
            {"detail": "Please provide a valid recipient email address."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    email_backend = getattr(settings, "EMAIL_BACKEND", "")
    host_user = (getattr(settings, "EMAIL_HOST_USER", "") or "").strip()
    host_password = (getattr(settings, "EMAIL_HOST_PASSWORD", "") or "").strip()

    if "smtp" in email_backend.lower() and (not host_user or not host_password):
        return Response(
            {
                "detail": (
                    "SMTP credentials are missing. Set EMAIL_HOST_USER and a 16-character "
                    "Gmail App Password in EMAIL_HOST_PASSWORD inside your .env file, then restart Django."
                )
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    from_email = host_user or getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@pulse-crm.local")
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[recipient_email],
            fail_silently=False,
        )
    except smtplib.SMTPAuthenticationError:
        return Response(
            {
                "detail": (
                    "SMTP authentication failed (535). For Gmail, enable 2-Step Verification and "
                    "use a 16-character App Password in EMAIL_HOST_PASSWORD."
                )
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
    except smtplib.SMTPServerDisconnected:
        return Response(
            {
                "detail": (
                    "SMTP connection unexpectedly closed. Verify EMAIL_HOST_USER and your 16-character "
                    "Gmail App Password in .env. If port 587 is blocked, try EMAIL_PORT=465 with "
                    "EMAIL_USE_TLS=False and EMAIL_USE_SSL=True."
                )
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )
    except Exception as exc:
        return Response(
            {"detail": f"Failed to send email: {str(exc)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    followup_created = False
    if log_followup and customer:
        lead_qs = Lead.objects.filter(customer=customer).order_by("-created_at")
        if not request.user.is_superuser:
            lead_qs = lead_qs.filter(assigned_to=request.user)
        lead = lead_qs.first()
        if lead:
            FollowUp.objects.create(
                lead=lead,
                Followup_date=timezone.now().date(),
                notes=f"Sent email: '{subject}'",
                completed=True,
            )
            followup_created = True

    return Response(
        {
            "ok": True,
            "message": f"Email sent successfully to {recipient_email}.",
            "recipient_email": recipient_email,
            "followup_created": followup_created,
        }
    )
