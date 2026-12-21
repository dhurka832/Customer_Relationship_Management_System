"""Tests for CRM core functionality, RBAC (Admin vs Sales), and SMTP email REST API."""

import json
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.core import mail
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Customer, FollowUp, Lead


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class CRMRestAPITests(TestCase):
    """Verify JWT authentication, RBAC, REST endpoints, and SMTP email feature."""

    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username="api_admin", email="api_admin@pulse.local", password="Password@123"
        )
        self.sales_user = User.objects.create_user(
            username="api_sales", email="api_sales@pulse.local", password="Password@123"
        )
        self.customer = Customer.objects.create(
            name="Arjun Patel",
            email="arjun@patel.com",
            phone="9998887776",
            company="Patel Electronics",
            city="Ahmedabad",
            status="Active",
        )
        self.admin_lead = Lead.objects.create(
            customer=self.customer,
            assigned_to=self.admin_user,
            status="Proposal",
            expected_value=Decimal("120000.00"),
        )
        self.sales_lead = Lead.objects.create(
            customer=self.customer,
            assigned_to=self.sales_user,
            status="New",
            expected_value=Decimal("30000.00"),
        )
        self.client = APIClient()

    def test_unauthenticated_cannot_access_crm_apis(self):
        resp_dash = self.client.get(reverse("api-dashboard"))
        self.assertEqual(resp_dash.status_code, 401)

        resp_cust = self.client.get("/api/customers/")
        self.assertEqual(resp_cust.status_code, 401)

    def test_jwt_login_and_role_scoped_endpoints(self):
        login_resp = self.client.post(
            reverse("api-login"),
            data={"username": "api_sales", "password": "Password@123"},
            format="json",
        )
        self.assertEqual(login_resp.status_code, 200)
        body = login_resp.json()
        self.assertEqual(body["user"]["role"], "sales")
        token = body["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

        # Sales dashboard sees only sales_lead
        dash_resp = self.client.get(reverse("api-dashboard"))
        self.assertEqual(dash_resp.status_code, 200)
        self.assertEqual(dash_resp.json()["total_leads"], 1)

        # Sales cannot create customer via REST API
        cust_create = self.client.post(
            "/api/customers/",
            data={
                "name": "Forbidden Client",
                "email": "forbidden@example.com",
                "phone": "1231231234",
                "company": "Test",
                "city": "Delhi",
            },
            format="json",
        )
        self.assertEqual(cust_create.status_code, 403)

        # Sales sees only own lead in /api/leads/
        leads_resp = self.client.get("/api/leads/")
        self.assertEqual(leads_resp.status_code, 200)
        self.assertEqual(len(leads_resp.json()), 1)
        self.assertEqual(leads_resp.json()[0]["id"], self.sales_lead.id)

    def test_send_email_api_and_followup_logging(self):
        login_resp = self.client.post(
            reverse("api-login"),
            data={"username": "api_sales", "password": "Password@123"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_resp.json()['access']}")

        resp = self.client.post(
            reverse("api-send-email"),
            data={
                "customer_id": self.customer.id,
                "subject": "Quarterly Check-in",
                "message": "Hi Arjun, checking in on your electronics order.",
                "log_followup": True,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()["followup_created"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["arjun@patel.com"])
        self.assertEqual(mail.outbox[0].subject, "Quarterly Check-in")
