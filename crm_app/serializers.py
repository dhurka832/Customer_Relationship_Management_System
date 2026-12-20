from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Customer, FollowUp, Lead


class UserSummarySerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "email", "is_superuser", "role"]

    def get_role(self, obj):
        return "admin" if obj.is_superuser else "sales"


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ["id", "name", "email", "phone", "company", "city", "status", "created_at"]


class LeadSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    customer_company = serializers.CharField(source="customer.company", read_only=True)
    customer_email = serializers.EmailField(source="customer.email", read_only=True)
    assigned_to_username = serializers.CharField(
        source="assigned_to.username", read_only=True, default="Unassigned"
    )

    class Meta:
        model = Lead
        fields = [
            "id",
            "customer",
            "customer_name",
            "customer_company",
            "customer_email",
            "assigned_to",
            "assigned_to_username",
            "status",
            "expected_value",
            "created_at",
        ]


class FollowUpSerializer(serializers.ModelSerializer):
    lead_customer_name = serializers.CharField(source="lead.customer.name", read_only=True)
    lead_status = serializers.CharField(source="lead.status", read_only=True)
    assigned_to_username = serializers.CharField(
        source="lead.assigned_to.username", read_only=True, default="Unassigned"
    )

    class Meta:
        model = FollowUp
        fields = [
            "id",
            "lead",
            "lead_customer_name",
            "lead_status",
            "assigned_to_username",
            "Followup_date",
            "notes",
            "completed",
            "created_at",
        ]
