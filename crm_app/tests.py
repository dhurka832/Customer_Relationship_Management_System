"""Tests for the LangGraph CRM Agent, RBAC (Admin vs Sales), and REST/JWT API."""

import json
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import mail
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from langchain_core.messages import AIMessage, ToolMessage
from rest_framework.test import APIClient

from .crm_agent import build_crm_tools, extract_message_text, run_crm_agent
from .models import Customer, FollowUp, Lead


class FakeToolCallingLLM:
    """Deterministic LLM stub supporting bind_tools() for testing LangGraph execution."""

    def __init__(self, tool_call_factory):
        self._tool_call_factory = tool_call_factory

    def bind_tools(self, tools):
        return self

    def invoke(self, messages):
        last_msg = messages[-1]
        if isinstance(last_msg, ToolMessage):
            return AIMessage(
                content=[
                    {
                        "type": "text",
                        "text": f"Completed tool step: {last_msg.content}",
                    }
                ]
            )
        tool_call = self._tool_call_factory(messages)
        if tool_call is None:
            return AIMessage(content="No tool needed.")
        return AIMessage(content="", tool_calls=[tool_call])


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class CRMAgentToolAndRBACTests(TestCase):
    """Verify every CRM agent tool and strict Admin vs Sales permissions."""

    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username="admin_tester",
            email="admin@pulse.local",
            password="Password@123",
        )
        self.sales_user = User.objects.create_user(
            username="sales_radhi",
            email="radhi@pulse.local",
            password="Password@123",
        )
        self.other_sales = User.objects.create_user(
            username="sales_other",
            email="other@pulse.local",
            password="Password@123",
        )

        self.customer_divya = Customer.objects.create(
            name="Divya Nair",
            email="divya@dnhealth.com",
            phone="9876500001",
            company="DN Healthcare",
            city="Chennai",
            status="Active",
        )
        self.customer_rahul = Customer.objects.create(
            name="Rahul Kumar",
            email="rahul@rktraders.com",
            phone="9876500002",
            company="RK Traders",
            city="Bengaluru",
            status="Active",
        )

        self.admin_lead = Lead.objects.create(
            customer=self.customer_divya,
            assigned_to=self.admin_user,
            status="Proposal",
            expected_value=Decimal("130000.00"),
        )
        self.sales_lead = Lead.objects.create(
            customer=self.customer_divya,
            assigned_to=self.sales_user,
            status="New",
            expected_value=Decimal("25000.00"),
        )
        self.other_lead = Lead.objects.create(
            customer=self.customer_rahul,
            assigned_to=self.other_sales,
            status="Qualified",
            expected_value=Decimal("70000.00"),
        )

        FollowUp.objects.create(
            lead=self.admin_lead,
            Followup_date=timezone.now().date(),
            notes="Admin executive review",
            completed=False,
        )
        FollowUp.objects.create(
            lead=self.sales_lead,
            Followup_date=timezone.now().date(),
            notes="Sales discovery call",
            completed=False,
        )

    def _tool_map(self, user):
        return {t.name: t for t in build_crm_tools(user)}

    def test_fetch_customer_and_leads_role_scoping(self):
        admin_tools = self._tool_map(self.admin_user)
        sales_tools = self._tool_map(self.sales_user)

        admin_res = json.loads(admin_tools["fetch_customer_and_leads"].invoke({"query": "Divya"}))
        self.assertTrue(admin_res["ok"])
        self.assertEqual(admin_res["role"], "admin")
        self.assertEqual(len(admin_res["customers"]), 1)
        self.assertEqual(len(admin_res["customers"][0]["leads"]), 2)

        sales_res = json.loads(sales_tools["fetch_customer_and_leads"].invoke({"query": "Divya"}))
        self.assertTrue(sales_res["ok"])
        self.assertEqual(sales_res["role"], "sales")
        self.assertEqual(len(sales_res["customers"]), 1)
        sales_leads = sales_res["customers"][0]["leads"]
        self.assertEqual(len(sales_leads), 1)
        self.assertEqual(sales_leads[0]["lead_id"], self.sales_lead.id)
        self.assertEqual(sales_leads[0]["assigned_to"], "sales_radhi")

        rahul_res = json.loads(sales_tools["fetch_customer_and_leads"].invoke({"query": "Rahul"}))
        self.assertEqual(rahul_res["customers"][0]["leads"], [])

    def test_get_crm_summary_role_scoping(self):
        admin_summary = json.loads(self._tool_map(self.admin_user)["get_crm_summary"].invoke({}))
        sales_summary = json.loads(self._tool_map(self.sales_user)["get_crm_summary"].invoke({}))

        self.assertEqual(admin_summary["total_leads"], 3)
        self.assertEqual(admin_summary["potential_revenue"], 225000.0)

        self.assertEqual(sales_summary["total_leads"], 1)
        self.assertEqual(sales_summary["potential_revenue"], 25000.0)
        self.assertEqual(sales_summary["active_followups"], 1)

    def test_add_customer_admin_allowed_sales_denied(self):
        sales_tools = self._tool_map(self.sales_user)
        denied = json.loads(
            sales_tools["add_customer"].invoke({
                "name": "Unauthorized Client",
                "email": "unauth@example.com",
                "phone": "1234567890",
                "company": "Test Co",
                "city": "Delhi",
            })
        )
        self.assertFalse(denied["ok"])
        self.assertIn("Permission denied", denied["error"])
        self.assertFalse(Customer.objects.filter(email="unauth@example.com").exists())

        admin_tools = self._tool_map(self.admin_user)
        created = json.loads(
            admin_tools["add_customer"].invoke({
                "name": "Ananya Verma",
                "email": "ananya@verma.io",
                "phone": "9988776655",
                "company": "Verma Labs",
                "city": "Pune",
            })
        )
        self.assertTrue(created["ok"])
        self.assertTrue(Customer.objects.filter(email="ananya@verma.io").exists())

    def test_add_and_update_lead_permissions(self):
        sales_tools = self._tool_map(self.sales_user)
        admin_tools = self._tool_map(self.admin_user)

        denied = json.loads(
            sales_tools["add_lead"].invoke({
                "customer_query": "Rahul Kumar",
                "expected_value": 40000,
                "status": "New",
                "assigned_to_username": "admin_tester",
            })
        )
        self.assertFalse(denied["ok"])
        self.assertIn("Permission denied", denied["error"])

        sales_created = json.loads(
            sales_tools["add_lead"].invoke({
                "customer_query": "Rahul Kumar",
                "expected_value": 35000,
                "status": "Contacted",
            })
        )
        self.assertTrue(sales_created["ok"])
        self.assertEqual(sales_created["lead"]["assigned_to"], "sales_radhi")

        update_denied = json.loads(
            sales_tools["update_lead"].invoke({
                "lead_id": self.other_lead.id,
                "status": "Won",
            })
        )
        self.assertFalse(update_denied["ok"])

        update_ok = json.loads(
            sales_tools["update_lead"].invoke({
                "lead_id": self.sales_lead.id,
                "status": "Qualified",
            })
        )
        self.assertTrue(update_ok["ok"])
        self.sales_lead.refresh_from_db()
        self.assertEqual(self.sales_lead.status, "Qualified")

        admin_created = json.loads(
            admin_tools["add_lead"].invoke({
                "customer_query": "Rahul Kumar",
                "expected_value": 90000,
                "status": "Proposal Sent",
                "assigned_to_username": "sales_radhi",
            })
        )
        self.assertTrue(admin_created["ok"])
        self.assertEqual(admin_created["lead"]["status"], "Proposal")
        self.assertEqual(admin_created["lead"]["assigned_to"], "sales_radhi")

    def test_add_followup_permissions_and_dates(self):
        sales_tools = self._tool_map(self.sales_user)
        admin_tools = self._tool_map(self.admin_user)

        denied = json.loads(
            sales_tools["add_followup"].invoke({
                "customer_or_lead": "Rahul Kumar",
                "notes": "Follow up on quote",
                "followup_date": "tomorrow",
            })
        )
        self.assertFalse(denied["ok"])

        ok_sales = json.loads(
            sales_tools["add_followup"].invoke({
                "customer_or_lead": "Divya Nair",
                "notes": "Send contract draft",
                "followup_date": "tomorrow",
            })
        )
        self.assertTrue(ok_sales["ok"])
        expected_date = (timezone.now().date() + timedelta(days=1)).isoformat()
        self.assertEqual(ok_sales["followup"]["date"], expected_date)
        self.assertEqual(ok_sales["followup"]["lead_id"], self.sales_lead.id)

        ok_admin = json.loads(
            admin_tools["add_followup"].invoke({
                "customer_or_lead": str(self.other_lead.id),
                "notes": "Executive check-in",
                "followup_date": "2026-12-20",
            })
        )
        self.assertTrue(ok_admin["ok"])
        self.assertEqual(ok_admin["followup"]["lead_id"], self.other_lead.id)

    def test_send_customer_email_and_followup_logging(self):
        sales_tools = self._tool_map(self.sales_user)
        res = json.loads(
            sales_tools["send_customer_email"].invoke({
                "customer_query": "Divya Nair",
                "subject": "Demo Confirmation",
                "message": "Hi Divya, confirming our product demo tomorrow at 11 AM.",
                "log_followup": True,
            })
        )
        self.assertTrue(res["ok"])
        self.assertEqual(res["recipient_email"], "divya@dnhealth.com")
        self.assertTrue(res["followup_logged"])
        self.assertEqual(res["logged_lead_id"], self.sales_lead.id)

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["divya@dnhealth.com"])
        self.assertEqual(mail.outbox[0].subject, "Demo Confirmation")


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class LangGraphExecutionTests(TestCase):
    """Verify full LangGraph StateGraph execution (agent -> tools -> agent -> END)."""

    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username="lg_admin", email="lg_admin@pulse.local", password="Password@123"
        )
        self.sales_user = User.objects.create_user(
            username="lg_sales", email="lg_sales@pulse.local", password="Password@123"
        )
        self.customer = Customer.objects.create(
            name="Priya Sharma",
            email="priya@psfashion.com",
            phone="9000011111",
            company="PS Fashion",
            city="Mumbai",
            status="Active",
        )
        Lead.objects.create(
            customer=self.customer,
            assigned_to=self.sales_user,
            status="Contacted",
            expected_value=Decimal("75000.00"),
        )

    def test_extract_message_text_handles_str_and_blocks(self):
        self.assertEqual(extract_message_text("Hello"), "Hello")
        self.assertEqual(
            extract_message_text([{"type": "text", "text": "Line 1"}, {"type": "text", "text": "Line 2"}]),
            "Line 1\nLine 2",
        )

    def test_langgraph_fetch_and_email_flow(self):
        fetch_llm = FakeToolCallingLLM(
            lambda msgs: {
                "name": "fetch_customer_and_leads",
                "args": {"query": "Priya"},
                "id": "call_fetch_1",
            }
        )
        res = run_crm_agent(
            self.sales_user,
            "Fetch Priya Sharma and her leads",
            thread_id="t-fetch",
            llm=fetch_llm,
        )
        self.assertTrue(res["ok"])
        self.assertEqual(res["role"], "sales")
        self.assertIn("fetch_customer_and_leads", res["tools_used"])
        self.assertIn("Priya Sharma", res["reply"])
        self.assertIn("75000.0", res["reply"])

        email_llm = FakeToolCallingLLM(
            lambda msgs: {
                "name": "send_customer_email",
                "args": {
                    "customer_query": "Priya Sharma",
                    "subject": "PS Fashion Proposal",
                    "message": "Hello Priya, please find our updated proposal.",
                    "log_followup": True,
                },
                "id": "call_email_1",
            }
        )
        email_res = run_crm_agent(
            self.admin_user,
            "Send proposal email to Priya",
            thread_id="t-email",
            llm=email_llm,
        )
        self.assertTrue(email_res["ok"])
        self.assertIn("send_customer_email", email_res["tools_used"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["priya@psfashion.com"])

    def test_langgraph_sales_denied_add_customer_and_thread_memory(self):
        sales_deny_llm = FakeToolCallingLLM(
            lambda msgs: {
                "name": "add_customer",
                "args": {
                    "name": "Blocked Corp",
                    "email": "blocked@corp.com",
                    "phone": "1112223333",
                    "company": "Blocked",
                    "city": "Pune",
                },
                "id": "call_add_cust_1",
            }
        )
        res = run_crm_agent(
            self.sales_user,
            "Add customer Blocked Corp",
            thread_id="t-rbac",
            llm=sales_deny_llm,
        )
        self.assertTrue(res["ok"])
        self.assertIn("Permission denied", res["reply"])
        self.assertFalse(Customer.objects.filter(email="blocked@corp.com").exists())

        seen_counts = []

        def count_messages_factory(msgs):
            seen_counts.append(len(msgs))
            return None

        memory_llm = FakeToolCallingLLM(count_messages_factory)
        run_crm_agent(self.sales_user, "First turn", thread_id="t-mem", llm=memory_llm)
        run_crm_agent(self.sales_user, "Second turn", thread_id="t-mem", llm=memory_llm)
        self.assertGreater(seen_counts[1], seen_counts[0])


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class CRMRestAPITests(TestCase):
    """Verify JWT authentication, strict agent auth guard, and REST endpoints."""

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

    def test_unauthenticated_cannot_access_agent_or_crm_apis(self):
        resp_agent = self.client.post(
            reverse("crm-agent-chat"),
            data={"message": "Fetch Arjun"},
            format="json",
        )
        self.assertEqual(resp_agent.status_code, 401)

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

    @patch("crm_app.views.run_crm_agent")
    def test_authenticated_agent_chat_and_reset_api(self, mock_run):
        mock_run.return_value = {
            "ok": True,
            "role": "admin",
            "username": "api_admin",
            "thread_id": "t-123",
            "reply": "Found Arjun Patel.",
            "tools_used": ["fetch_customer_and_leads"],
        }

        login_resp = self.client.post(
            reverse("api-login"),
            data={"username": "api_admin", "password": "Password@123"},
            format="json",
        )
        token = login_resp.json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

        chat_resp = self.client.post(
            reverse("crm-agent-chat"),
            data={"message": "Find Arjun Patel", "thread_id": "t-123"},
            format="json",
        )
        self.assertEqual(chat_resp.status_code, 200)
        self.assertEqual(chat_resp.json()["reply"], "Found Arjun Patel.")

        reset_resp = self.client.post(reverse("crm-agent-reset"), format="json")
        self.assertEqual(reset_resp.status_code, 200)
        self.assertTrue(reset_resp.json()["ok"])

    def test_send_email_api(self):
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
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["arjun@patel.com"])
