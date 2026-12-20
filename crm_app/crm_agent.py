"""LangGraph-powered CRM Agent with role-based access control (Admin & Sales)."""

from __future__ import annotations

import json
import re
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from typing import Annotated, Any, TypedDict

from django.conf import settings
from django.contrib.auth.models import User
from django.core.mail import send_mail
from django.db.models import Q, Sum
from django.utils import timezone
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.tools import tool
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.prebuilt import tools_condition

from .models import Customer, FollowUp, Lead

VALID_CUSTOMER_STATUSES = {"Active", "Inactive"}
VALID_LEAD_STATUSES = {"New", "Contacted", "Qualified", "Proposal", "Won", "Lost"}

_CHECKPOINTER = MemorySaver()


class AgentState(TypedDict):
    """State passed through the LangGraph CRM agent."""

    messages: Annotated[list[BaseMessage], add_messages]


def get_user_role(user: User) -> str:
    """Return 'admin' for superusers and 'sales' for standard sales reps."""
    return "admin" if user.is_superuser else "sales"


def extract_message_text(content: Any) -> str:
    """Normalize LangChain AIMessage content (string or block list) into plain text."""
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text", "")))
        return "\n".join(p for p in parts if p).strip()
    return str(content or "").strip()


def _normalize_lead_status(raw_status: str) -> str | None:
    """Normalize user-provided lead status labels into model choice values."""
    cleaned = (raw_status or "").strip()
    if not cleaned:
        return None
    mapping = {
        "new": "New",
        "contacted": "Contacted",
        "qualified": "Qualified",
        "proposal": "Proposal",
        "proposal sent": "Proposal",
        "won": "Won",
        "closed won": "Won",
        "lost": "Lost",
    }
    return mapping.get(cleaned.lower())


def _parse_followup_date(raw_date: str) -> date | None:
    """Parse YYYY-MM-DD, 'today', or 'tomorrow' into a date object."""
    cleaned = (raw_date or "").strip().lower()
    today = timezone.now().date()
    if cleaned in {"", "today"}:
        return today
    if cleaned == "tomorrow":
        return today + timedelta(days=1)
    try:
        return date.fromisoformat(cleaned)
    except ValueError:
        return None


def _resolve_customer(identifier: str) -> tuple[Customer | None, str | None]:
    """Resolve a single Customer by ID, exact email/name, or partial search."""
    cleaned = (identifier or "").strip()
    if not cleaned:
        return None, "Customer name, email, or ID is required."

    if cleaned.isdigit():
        customer = Customer.objects.filter(id=int(cleaned)).first()
        if customer:
            return customer, None
        return None, f"No customer found with ID {cleaned}."

    exact = Customer.objects.filter(
        Q(email__iexact=cleaned) | Q(name__iexact=cleaned)
    )
    if exact.count() == 1:
        return exact.first(), None
    if exact.count() > 1:
        options = ", ".join(f"{c.name} (#{c.id}, {c.email})" for c in exact[:5])
        return None, f"Multiple customers matched '{cleaned}': {options}. Please specify by ID or email."

    partial = Customer.objects.filter(
        Q(name__icontains=cleaned)
        | Q(email__icontains=cleaned)
        | Q(company__icontains=cleaned)
    )
    if partial.count() == 1:
        return partial.first(), None
    if partial.count() > 1:
        options = ", ".join(f"{c.name} (#{c.id}, {c.email})" for c in partial[:5])
        return None, f"Multiple customers matched '{cleaned}': {options}. Please clarify which customer."
    return None, f"No customer found matching '{cleaned}'."


def _serialize_lead(lead: Lead, include_followups: bool = True) -> dict[str, Any]:
    """Serialize a Lead (and optionally its FollowUps) to a JSON-safe dict."""
    data: dict[str, Any] = {
        "lead_id": lead.id,
        "customer_id": lead.customer_id,
        "customer_name": lead.customer.name,
        "customer_email": lead.customer.email,
        "status": lead.status,
        "expected_value": float(lead.expected_value),
        "assigned_to": lead.assigned_to.username if lead.assigned_to else "Unassigned",
        "created_at": lead.created_at.strftime("%Y-%m-%d"),
    }
    if include_followups:
        followups = lead.followup_set.all().order_by("-Followup_date", "-created_at")
        data["followups"] = [
            {
                "followup_id": f.id,
                "date": f.Followup_date.isoformat(),
                "notes": f.notes,
                "completed": f.completed,
            }
            for f in followups
        ]
    return data


def _serialize_customer(customer: Customer, user: User, role: str) -> dict[str, Any]:
    """Serialize a Customer with role-scoped leads and follow-ups."""
    leads_qs = Lead.objects.filter(customer=customer).select_related("assigned_to").order_by("-created_at")
    if role != "admin":
        leads_qs = leads_qs.filter(assigned_to=user)

    return {
        "customer_id": customer.id,
        "name": customer.name,
        "email": customer.email,
        "phone": customer.phone,
        "company": customer.company,
        "city": customer.city,
        "status": customer.status,
        "created_at": customer.created_at.strftime("%Y-%m-%d"),
        "leads": [_serialize_lead(lead) for lead in leads_qs],
    }


def build_crm_tools(user: User) -> list[Any]:
    """Create role-scoped LangChain tools bound to the authenticated Django user."""
    role = get_user_role(user)

    @tool
    def fetch_customer_and_leads(query: str = "", lead_status: str = "") -> str:
        """Fetch customer details, their leads, and follow-up history by name, email, company, city, or status.

        Args:
            query: Customer name, email, company, city, phone, or sales rep name (optional; leave blank to list records).
            lead_status: Optional lead stage filter: New, Contacted, Qualified, Proposal, Won, or Lost.
        """
        cleaned_query = (query or "").strip()
        normalized_status = _normalize_lead_status(lead_status) if lead_status else None
        if lead_status and not normalized_status:
            return json.dumps({
                "ok": False,
                "error": f"Invalid lead_status '{lead_status}'. Must be one of: New, Contacted, Qualified, Proposal, Won, Lost.",
            })

        customers_qs = Customer.objects.all().order_by("-created_at")
        if cleaned_query:
            if cleaned_query.isdigit():
                customers_qs = customers_qs.filter(id=int(cleaned_query))
            else:
                customers_qs = customers_qs.filter(
                    Q(name__icontains=cleaned_query)
                    | Q(email__icontains=cleaned_query)
                    | Q(company__icontains=cleaned_query)
                    | Q(city__icontains=cleaned_query)
                    | Q(phone__icontains=cleaned_query)
                )

        if normalized_status:
            lead_filter = Q(lead__status=normalized_status)
            if role != "admin":
                lead_filter &= Q(lead__assigned_to=user)
            customers_qs = customers_qs.filter(lead_filter).distinct()

        matched_customers = list(customers_qs[:20])
        serialized_customers = [_serialize_customer(c, user, role) for c in matched_customers]

        # Also support queries like "Radhi" (rep name) or broad lead queries when customer query has no direct hit
        extra_leads: list[dict[str, Any]] = []
        if not serialized_customers and cleaned_query:
            leads_qs = Lead.objects.select_related("customer", "assigned_to").order_by("-created_at")
            if role != "admin":
                leads_qs = leads_qs.filter(assigned_to=user)
            leads_qs = leads_qs.filter(
                Q(customer__name__icontains=cleaned_query)
                | Q(status__icontains=cleaned_query)
                | Q(assigned_to__username__icontains=cleaned_query)
            )
            if normalized_status:
                leads_qs = leads_qs.filter(status=normalized_status)
            extra_leads = [_serialize_lead(l) for l in leads_qs[:20]]

        payload: dict[str, Any] = {
            "ok": True,
            "role": role,
            "username": user.username,
            "customers": serialized_customers,
            "count": len(serialized_customers),
        }
        if extra_leads:
            payload["matching_leads"] = extra_leads
        if role != "admin":
            payload["scope_note"] = "Leads and follow-ups shown are scoped strictly to leads assigned to you."
        return json.dumps(payload)

    @tool
    def get_crm_summary() -> str:
        """Get CRM dashboard KPI summary (customer count, lead counts, won/lost deals, revenue, pending follow-ups)."""
        if role == "admin":
            leads_qs = Lead.objects.all()
            followups_qs = FollowUp.objects.filter(completed=False).select_related("lead__customer")
            total_customers = Customer.objects.count()
        else:
            leads_qs = Lead.objects.filter(assigned_to=user)
            followups_qs = FollowUp.objects.filter(lead__assigned_to=user, completed=False).select_related("lead__customer")
            total_customers = Customer.objects.count()

        potential_revenue = leads_qs.aggregate(total=Sum("expected_value"))["total"] or Decimal("0.00")
        pending_list = [
            {
                "followup_id": f.id,
                "lead_id": f.lead_id,
                "customer_name": f.lead.customer.name,
                "date": f.Followup_date.isoformat(),
                "notes": f.notes,
            }
            for f in followups_qs.order_by("Followup_date")[:15]
        ]

        return json.dumps({
            "ok": True,
            "role": role,
            "username": user.username,
            "total_customers_in_directory": total_customers,
            "total_leads": leads_qs.count(),
            "won_leads": leads_qs.filter(status="Won").count(),
            "lost_leads": leads_qs.filter(status="Lost").count(),
            "active_followups": followups_qs.count(),
            "potential_revenue": float(potential_revenue),
            "pending_followups": pending_list,
        })

    @tool
    def add_customer(
        name: str,
        email: str,
        phone: str = "",
        company: str = "",
        city: str = "",
        status: str = "Active",
    ) -> str:
        """Add a new customer to the CRM (Admin role only).

        Args:
            name: Full name of the customer.
            email: Unique email address of the customer.
            phone: Phone number (up to 15 chars).
            company: Company name (up to 30 chars).
            city: City name (up to 30 chars).
            status: 'Active' or 'Inactive' (default: 'Active').
        """
        if role != "admin":
            return json.dumps({
                "ok": False,
                "error": "Permission denied: Only Admin users can add new customers. Sales users can view customers, manage their assigned leads, add follow-ups, and send emails.",
            })

        cleaned_name = (name or "").strip()
        cleaned_email = (email or "").strip().lower()
        cleaned_status = (status or "Active").strip().capitalize()

        if not cleaned_name or not cleaned_email:
            return json.dumps({"ok": False, "error": "Both 'name' and 'email' are required."})
        if cleaned_status not in VALID_CUSTOMER_STATUSES:
            return json.dumps({"ok": False, "error": "Status must be 'Active' or 'Inactive'."})
        if Customer.objects.filter(email__iexact=cleaned_email).exists():
            return json.dumps({"ok": False, "error": f"A customer with email '{cleaned_email}' already exists."})

        customer = Customer.objects.create(
            name=cleaned_name[:100],
            email=cleaned_email,
            phone=(phone or "").strip()[:15],
            company=(company or "").strip()[:30],
            city=(city or "").strip()[:30],
            status=cleaned_status,
        )
        return json.dumps({
            "ok": True,
            "message": f"Customer '{customer.name}' created successfully.",
            "customer": _serialize_customer(customer, user, role),
        })

    @tool
    def add_lead(
        customer_query: str,
        expected_value: float,
        status: str = "New",
        assigned_to_username: str = "",
    ) -> str:
        """Create a new sales lead for an existing customer.

        Args:
            customer_query: Existing customer name, email, or ID.
            expected_value: Expected deal value in dollars (e.g., 50000).
            status: Lead status: New, Contacted, Qualified, Proposal, Won, or Lost (default: New).
            assigned_to_username: Sales rep username (Admin can assign to any user; Sales leads are assigned to self).
        """
        customer, err = _resolve_customer(customer_query)
        if err or customer is None:
            return json.dumps({"ok": False, "error": err})

        normalized_status = _normalize_lead_status(status)
        if not normalized_status:
            return json.dumps({
                "ok": False,
                "error": f"Invalid status '{status}'. Valid options: New, Contacted, Qualified, Proposal, Won, Lost.",
            })

        try:
            value_decimal = Decimal(str(expected_value))
        except (InvalidOperation, ValueError):
            return json.dumps({"ok": False, "error": "expected_value must be a valid number."})

        if value_decimal < 0:
            return json.dumps({"ok": False, "error": "expected_value cannot be negative."})

        assigned_user: User | None = None
        requested_rep = (assigned_to_username or "").strip()
        if role == "admin":
            if requested_rep:
                assigned_user = User.objects.filter(username__iexact=requested_rep).first()
                if not assigned_user:
                    available = ", ".join(User.objects.values_list("username", flat=True))
                    return json.dumps({
                        "ok": False,
                        "error": f"User '{requested_rep}' not found. Available users: {available}.",
                    })
        else:
            if requested_rep and requested_rep.lower() != user.username.lower():
                return json.dumps({
                    "ok": False,
                    "error": f"Permission denied: Sales users can only assign leads to themselves ({user.username}).",
                })
            assigned_user = user

        lead = Lead.objects.create(
            customer=customer,
            assigned_to=assigned_user,
            status=normalized_status,
            expected_value=value_decimal,
        )
        return json.dumps({
            "ok": True,
            "message": f"Lead #{lead.id} created for {customer.name}.",
            "lead": _serialize_lead(lead),
        })

    @tool
    def update_lead(
        lead_id: int,
        status: str = "",
        expected_value: float | None = None,
    ) -> str:
        """Update an existing lead's status or expected value.

        Args:
            lead_id: Numeric ID of the lead to update.
            status: Optional new status (New, Contacted, Qualified, Proposal, Won, Lost).
            expected_value: Optional new expected deal value.
        """
        lead = Lead.objects.select_related("customer", "assigned_to").filter(id=lead_id).first()
        if not lead:
            return json.dumps({"ok": False, "error": f"Lead #{lead_id} not found."})

        if role != "admin" and lead.assigned_to_id != user.id:
            return json.dumps({
                "ok": False,
                "error": f"Permission denied: Lead #{lead_id} is not assigned to you.",
            })

        if status:
            normalized = _normalize_lead_status(status)
            if not normalized:
                return json.dumps({
                    "ok": False,
                    "error": f"Invalid status '{status}'. Valid options: New, Contacted, Qualified, Proposal, Won, Lost.",
                })
            lead.status = normalized

        if expected_value is not None:
            try:
                value_decimal = Decimal(str(expected_value))
            except (InvalidOperation, ValueError):
                return json.dumps({"ok": False, "error": "expected_value must be a valid number."})
            if value_decimal < 0:
                return json.dumps({"ok": False, "error": "expected_value cannot be negative."})
            lead.expected_value = value_decimal

        lead.save()
        return json.dumps({
            "ok": True,
            "message": f"Lead #{lead.id} updated.",
            "lead": _serialize_lead(lead),
        })

    @tool
    def add_followup(
        customer_or_lead: str,
        notes: str,
        followup_date: str = "today",
        completed: bool = False,
        lead_id: int | None = None,
    ) -> str:
        """Schedule or log a follow-up for a lead (or customer's lead).

        Args:
            customer_or_lead: Customer name/email or Lead ID (e.g., 'Divya Nair' or '11').
            notes: Agenda or notes for the follow-up.
            followup_date: Date in YYYY-MM-DD format, 'today', or 'tomorrow' (default: 'today').
            completed: Whether the follow-up is already completed (default: False).
            lead_id: Optional explicit numeric Lead ID if the customer has multiple leads.
        """
        cleaned_notes = (notes or "").strip()
        if not cleaned_notes:
            return json.dumps({"ok": False, "error": "Follow-up notes cannot be empty."})

        parsed_date = _parse_followup_date(followup_date)
        if not parsed_date:
            return json.dumps({
                "ok": False,
                "error": f"Invalid followup_date '{followup_date}'. Use YYYY-MM-DD, 'today', or 'tomorrow'.",
            })

        target_lead: Lead | None = None
        if lead_id is not None:
            target_lead = Lead.objects.select_related("customer", "assigned_to").filter(id=lead_id).first()
            if not target_lead:
                return json.dumps({"ok": False, "error": f"Lead #{lead_id} not found."})
        else:
            ref = (customer_or_lead or "").strip()
            id_match = re.fullmatch(r"(?:lead\s*#?|#)?(\d+)", ref, flags=re.IGNORECASE)
            if id_match:
                target_lead = Lead.objects.select_related("customer", "assigned_to").filter(
                    id=int(id_match.group(1))
                ).first()
                if not target_lead:
                    return json.dumps({"ok": False, "error": f"Lead #{id_match.group(1)} not found."})
            else:
                customer, err = _resolve_customer(ref)
                if err or customer is None:
                    return json.dumps({"ok": False, "error": err})
                leads_qs = Lead.objects.filter(customer=customer).select_related("assigned_to").order_by("-created_at")
                if role != "admin":
                    leads_qs = leads_qs.filter(assigned_to=user)
                count = leads_qs.count()
                if count == 0:
                    scope_msg = " assigned to you" if role != "admin" else ""
                    return json.dumps({
                        "ok": False,
                        "error": f"No leads{scope_msg} found for customer '{customer.name}'. Create a lead first.",
                    })
                if count > 1:
                    options = ", ".join(
                        f"Lead #{l.id} ({l.status}, ${l.expected_value}, rep={l.assigned_to.username if l.assigned_to else 'Unassigned'})"
                        for l in leads_qs[:5]
                    )
                    return json.dumps({
                        "ok": False,
                        "error": f"Customer '{customer.name}' has multiple leads: {options}. Specify lead_id to pick one.",
                    })
                target_lead = leads_qs.first()

        if role != "admin" and target_lead.assigned_to_id != user.id:
            return json.dumps({
                "ok": False,
                "error": f"Permission denied: Lead #{target_lead.id} is not assigned to you.",
            })

        followup = FollowUp.objects.create(
            lead=target_lead,
            Followup_date=parsed_date,
            notes=cleaned_notes,
            completed=bool(completed),
        )
        return json.dumps({
            "ok": True,
            "message": f"Follow-up #{followup.id} added for {target_lead.customer.name} (Lead #{target_lead.id}) on {parsed_date.isoformat()}.",
            "followup": {
                "followup_id": followup.id,
                "lead_id": target_lead.id,
                "customer_name": target_lead.customer.name,
                "date": followup.Followup_date.isoformat(),
                "notes": followup.notes,
                "completed": followup.completed,
            },
        })

    @tool
    def send_customer_email(
        customer_query: str,
        subject: str,
        message: str,
        log_followup: bool = True,
    ) -> str:
        """Send an email to a customer and optionally log it as a completed follow-up.

        Args:
            customer_query: Customer name, email address, or ID.
            subject: Email subject line.
            message: Email body text.
            log_followup: If True, automatically logs a completed follow-up on the customer's lead (default: True).
        """
        cleaned_subject = (subject or "").strip()
        cleaned_message = (message or "").strip()
        if not cleaned_subject or not cleaned_message:
            return json.dumps({"ok": False, "error": "Both 'subject' and 'message' are required to send an email."})

        customer, err = _resolve_customer(customer_query)
        if err or customer is None:
            return json.dumps({"ok": False, "error": err})

        from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@pulse-crm.local")
        send_mail(
            subject=cleaned_subject,
            message=cleaned_message,
            from_email=from_email,
            recipient_list=[customer.email],
            fail_silently=False,
        )

        followup_logged = False
        logged_lead_id: int | None = None
        if log_followup:
            lead_qs = Lead.objects.filter(customer=customer).order_by("-created_at")
            if role != "admin":
                lead_qs = lead_qs.filter(assigned_to=user)
            lead = lead_qs.first()
            if lead:
                FollowUp.objects.create(
                    lead=lead,
                    Followup_date=timezone.now().date(),
                    notes=f"Sent email via CRM Agent ({user.username}): '{cleaned_subject}'",
                    completed=True,
                )
                followup_logged = True
                logged_lead_id = lead.id

        return json.dumps({
            "ok": True,
            "message": f"Email sent to {customer.name} ({customer.email}).",
            "customer_id": customer.id,
            "customer_name": customer.name,
            "recipient_email": customer.email,
            "subject": cleaned_subject,
            "followup_logged": followup_logged,
            "logged_lead_id": logged_lead_id,
        })

    return [
        fetch_customer_and_leads,
        get_crm_summary,
        add_customer,
        add_lead,
        update_lead,
        add_followup,
        send_customer_email,
    ]


def _build_system_prompt(user: User, role: str) -> str:
    """Create the system instruction describing capabilities and strict RBAC rules."""
    today_str = timezone.now().date().isoformat()
    if role == "admin":
        role_rules = (
            "You are acting for an ADMIN user. They have full access to view all customers, "
            "all leads, all follow-ups, add new customers, create/assign leads to any rep, "
            "update any lead, add follow-ups, and send emails to any customer."
        )
    else:
        role_rules = (
            f"You are acting for a SALES user ('{user.username}'). "
            "They can search/view customers, view and update ONLY leads assigned to them, "
            "create leads assigned to themselves, add follow-ups for their own assigned leads, "
            "and send emails to customers. They CANNOT add new customers or view/modify other reps' leads."
        )

    return (
        f"You are PulseCRM AI Agent, an enterprise CRM assistant built with LangGraph. "
        f"Today's date is {today_str}. Authenticated user: {user.username} (role: {role}).\n"
        f"{role_rules}\n\n"
        "Guidelines:\n"
        "- Always use the CRM tools to inspect or modify live database records; never invent customer emails, lead IDs, or values.\n"
        "- When the user asks about a customer by name or asks a question about customers/leads/follow-ups, call `fetch_customer_and_leads` or `get_crm_summary`.\n"
        "- When asked to add a customer, lead, follow-up, or send an email, call the appropriate tool with accurate parameters. "
        "If required fields are missing (e.g., customer email for adding a customer, or expected value for a lead), politely ask for the missing details.\n"
        "- Present answers clearly using clean bullet points or concise summaries with customer names, emails, lead IDs, stages, values, and follow-up dates."
    )


def build_crm_graph(user: User, llm: Any | None = None):
    """Compile a LangGraph StateGraph for the given user and optional LLM override."""
    role = get_user_role(user)
    tools = build_crm_tools(user)

    if llm is None:
        api_key = getattr(settings, "GEMINI_API_KEY", "")
        if not api_key:
            raise ValueError("GEMINI_API_KEY is not configured in environment settings.")
        llm = ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            google_api_key=api_key,
            temperature=0.2,
        )

    llm_with_tools = llm.bind_tools(tools)
    system_message = SystemMessage(content=_build_system_prompt(user, role))
    tool_map = {t.name: t for t in tools}

    def agent_node(state: AgentState) -> dict[str, list[BaseMessage]]:
        response = llm_with_tools.invoke([system_message, *state["messages"]])
        return {"messages": [response]}

    def tools_node(state: AgentState) -> dict[str, list[BaseMessage]]:
        last_message = state["messages"][-1]
        tool_messages: list[BaseMessage] = []
        for tc in getattr(last_message, "tool_calls", []) or []:
            tool_name = tc.get("name", "")
            tool_args = tc.get("args", {})
            tool_call_id = tc.get("id", "")
            selected_tool = tool_map.get(tool_name)
            if selected_tool is None:
                output = json.dumps({"ok": False, "error": f"Unknown tool: {tool_name}"})
            else:
                try:
                    output = selected_tool.invoke(tool_args)
                except Exception as exc:
                    output = json.dumps({"ok": False, "error": f"Tool '{tool_name}' failed: {str(exc)}"})
            tool_messages.append(
                ToolMessage(content=str(output), tool_call_id=tool_call_id, name=tool_name)
            )
        return {"messages": tool_messages}

    builder = StateGraph(AgentState)
    builder.add_node("agent", agent_node)
    builder.add_node("tools", tools_node)
    builder.add_edge(START, "agent")
    builder.add_conditional_edges("agent", tools_condition)
    builder.add_edge("tools", "agent")

    return builder.compile(checkpointer=_CHECKPOINTER)


def run_crm_agent(
    user: User,
    user_message: str,
    thread_id: str = "default",
    llm: Any | None = None,
) -> dict[str, Any]:
    """Execute one turn of the LangGraph CRM agent for the authenticated user."""
    if not getattr(user, "is_authenticated", False):
        return {"ok": False, "error": "Authentication required."}

    cleaned_msg = (user_message or "").strip()
    if not cleaned_msg:
        return {"ok": False, "error": "Message cannot be empty."}

    role = get_user_role(user)
    scoped_thread_id = f"crm-user-{user.id}-{thread_id}"

    try:
        graph = build_crm_graph(user, llm=llm)
        result = graph.invoke(
            {"messages": [HumanMessage(content=cleaned_msg)]},
            config={
                "configurable": {"thread_id": scoped_thread_id},
                "recursion_limit": 14,
            },
        )
    except Exception as exc:
        return {
            "ok": False,
            "role": role,
            "error": f"CRM Agent error: {str(exc)}",
        }

    messages = result.get("messages", [])
    reply_text = ""
    tools_used: list[str] = []

    # Collect tools invoked during the latest turn (after the latest HumanMessage)
    last_human_idx = -1
    for idx, msg in enumerate(messages):
        if isinstance(msg, HumanMessage):
            last_human_idx = idx

    for msg in messages[last_human_idx + 1 :]:
        if isinstance(msg, AIMessage):
            for tc in getattr(msg, "tool_calls", []) or []:
                name = tc.get("name")
                if name and name not in tools_used:
                    tools_used.append(name)
            text = extract_message_text(msg.content)
            if text:
                reply_text = text

    return {
        "ok": True,
        "role": role,
        "username": user.username,
        "thread_id": thread_id,
        "reply": reply_text or "Action completed.",
        "tools_used": tools_used,
    }
