# PulseCRM — AI-Powered Enterprise Customer Relationship Management

A full-stack Customer Relationship Management (CRM) platform built with **React.js (Vite + Tailwind CSS)**, **Django 5.2 + Django REST Framework (JWT)**, **PostgreSQL**, and an authenticated **LangGraph + LangChain AI CRM Agent** powered by Google Gemini.

---

## ⚡ Key Features

* **🤖 LangGraph CRM AI Agent**: Natural-language assistant (`StateGraph` + `MemorySaver` + tool-calling) capable of:
  * Fetching customer dossiers, deals/leads, and follow-up histories by customer name or natural-language question.
  * Summarizing pipeline KPIs, potential revenue, and pending follow-ups.
  * Adding customers (**Admin only**), creating & updating leads, and scheduling follow-ups.
  * Sending emails directly to customers via `django.core.mail` with optional follow-up recording.
* **🔐 Role-Based Access Control (Admin & Sales)**:
  * **Admin (`is_superuser=True`)**: Full access to all customers, all leads, rep assignment, follow-ups, email dispatch, and unrestricted AI Agent tools.
  * **Sales (`is_superuser=False`)**: Can view the customer directory, create self-assigned leads, view/update only their own assigned leads and follow-ups, send customer emails, and query their scoped pipeline via the AI Agent.
  * Unauthenticated users cannot access `/agent` or any `/api/` CRM endpoints (`401 Unauthorized`).
* **⚛️ Modern React.js SPA Frontend**: Built with Vite, React Router, Tailwind CSS, and Lucide icons, featuring protected routes and one-click Admin & Sales demo login on the Sign-In screen.
* **📊 Executive Dashboard & Pipeline**: Role-scoped KPI cards, conversion win-rate progress bar, customer dossiers, lead stage management, follow-up tracking, and direct email composer.

---

## 🛠️ Technology Stack

| Component | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS, React Router, Lucide Icons |
| **Backend API** | Python, Django 5.2, Django REST Framework, SimpleJWT, django-cors-headers |
| **AI Agent** | LangGraph (`StateGraph`, `MemorySaver`), LangChain (`@tool`), `langchain-google-genai` |
| **Database** | PostgreSQL |
| **Email Backend** | Django Core Mail (`send_mail`) |

---

## 🔑 Demo Credentials

Sign in on the React Sign-In page (`http://localhost:5173/login`) using the one-click demo cards or enter credentials manually:

| Role | Username | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `Admin` | `Dhurka@345` | Full CRM & AI Agent access |
| **Sales** | `Radhi` | `Radhi@345` | Assigned leads, follow-ups, email & scoped AI Agent |

---

## 🚀 Quick Start

### 1. Backend Setup (Django API on Port `8000`)

```powershell
# Activate virtual environment
.\venv\Scripts\activate

# Install Python dependencies
pip install -r requirements.txt
```

Ensure `.env` exists in the project root:
```env
SECRET_KEY=your_secret_key_here
DEBUG=True
DATABASE_URL=postgres://user:password@localhost:5432/crm_db
GEMINI_API_KEY=your_gemini_api_key
EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
DEFAULT_FROM_EMAIL=noreply@pulse-crm.local
```

Run migrations and start the Django API server:
```powershell
python manage.py migrate
python manage.py runserver 8000
```

### 2. Frontend Setup (React + Vite on Port `5173`)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. All `/api/*` requests are proxied automatically to `http://127.0.0.1:8000`.

---

## 🧪 Running Tests

```powershell
.\venv\Scripts\python.exe manage.py test crm_app --noinput -v 2
```

To verify the React production bundle:
```powershell
cd frontend
npm run build
```

---

## 🔌 REST & Agent API Endpoints

All routes except `/api/auth/login/`, `/api/auth/register/`, and `/api/auth/refresh/` require a valid JWT `Authorization: Bearer <token>` header:

* `POST /api/auth/login/` — Sign in and obtain JWT access/refresh tokens + user role
* `POST /api/auth/register/` — Register a new Sales account
* `GET /api/auth/me/` — Get authenticated user & role (`admin` / `sales`)
* `GET /api/dashboard/` — Role-scoped KPI metrics & upcoming follow-ups
* `GET|POST /api/customers/` & `GET|PATCH|DELETE /api/customers/{id}/` — Customer directory (writes restricted to Admin)
* `GET /api/customers/{id}/dossier/` — Customer profile with role-filtered leads & follow-ups
* `GET|POST /api/leads/` & `GET|PATCH|DELETE /api/leads/{id}/` — Role-scoped lead pipeline
* `GET|POST /api/followups/` & `GET|PATCH|DELETE /api/followups/{id}/` — Role-scoped follow-ups
* `POST /api/email/send/` — Send email to a customer
* `POST /api/agent/chat/` — Send a prompt to the LangGraph CRM AI Agent
* `POST /api/agent/reset/` — Start a fresh conversation thread
