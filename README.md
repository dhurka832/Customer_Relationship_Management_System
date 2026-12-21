# PulseCRM — Simplified Customer Relationship Management (CRM)

A clean, robust, and streamlined Customer Relationship Management (CRM) platform built with **React.js (Vite + Tailwind CSS)**, **Django 5.2 + Django REST Framework (JWT)**, **PostgreSQL**, and direct **SMTP Email Integration**.

---

## ⚡ Key Features

* **🔐 Role-Based Access Control (Admin & Sales)**:
  * **Admin (`is_superuser=True`)**: Full access to all customers, all leads, rep assignment, follow-ups, customer management, and SMTP email dispatch.
  * **Sales (`is_superuser=False`)**: Can view the customer directory, create self-assigned leads, view/update only their own assigned leads and follow-ups, and send customer emails via SMTP.
  * Unauthenticated users cannot access any `/api/` CRM endpoints (`401 Unauthorized`).
* **📧 Direct SMTP Email Feature**:
  * Send professional emails to customers directly from the Send Email page or customer dossiers.
  * Automatically log sent emails as completed follow-ups on the customer's active lead.
  * Supports console backend for offline testing or real SMTP servers (Gmail, SendGrid, Mailgun, etc.).
* **⚛️ Modern React.js SPA Frontend**: Built with Vite, React Router, Tailwind CSS, and Lucide icons, featuring protected routes and one-click Admin & Sales demo login on the Sign-In screen.
* **📊 Executive Dashboard & Pipeline**: Role-scoped KPI cards, conversion win-rate progress bar, customer dossiers, lead stage management, follow-up tracking, and direct SMTP email composer.

---

## 🛠️ Technology Stack

| Component | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS, React Router, Lucide Icons |
| **Backend API** | Python, Django 5.2, Django REST Framework, SimpleJWT, django-cors-headers |
| **Database** | PostgreSQL |
| **Email Backend** | Django Core Mail (`send_mail` via SMTP / Console) |

---

## 🔑 Demo Credentials

Sign in on the React Sign-In page (`http://localhost:5173/login`) using the one-click demo cards or enter credentials manually:

| Role | Username | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `Admin` | `Dhurka@345` | Full CRM & Customer management |
| **Sales** | `Radhi` | `Radhi@345` | Assigned leads, follow-ups, and SMTP email outreach |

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
DATABASE_URL=postgresql://postgres:user@127.0.0.1:5432/crm_db

# Gmail SMTP Email Configuration (loaded via python-decouple)
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_USE_SSL=False
EMAIL_HOST_USER=your_real_email@gmail.com
EMAIL_HOST_PASSWORD=your_16_char_app_password
DEFAULT_FROM_EMAIL=your_real_email@gmail.com
EMAIL_TIMEOUT=15
```

> **Setting up Gmail SMTP (Option 1)**:
> Standard Gmail passwords are rejected by Google SMTP. Always use an **App Password**:
> 1. Enable **2-Step Verification** on your Google Account.
> 2. Go to **Google Account → Security → App passwords**.
> 3. Generate a 16-character App Password and paste it (without spaces) into `EMAIL_HOST_PASSWORD`.
> 4. Set `EMAIL_HOST_USER` and `DEFAULT_FROM_EMAIL` to your real Gmail address.
> 5. Restart the Django server after updating `.env`.
>
> **Troubleshooting**:
> - **`Connection unexpectedly closed`**: Verify your Gmail address and 16-character App Password in `.env`. If your network/firewall blocks port `587`, switch to SSL on port `465`:
>   ```env
>   EMAIL_PORT=465
>   EMAIL_USE_TLS=False
>   EMAIL_USE_SSL=True
>   ```
> - **`535 Authentication Failed`**: Regenerate the 16-character App Password and ensure 2-Step Verification is enabled.
> - **Missing credentials**: `settings.py` loads `.env` values using `python-decouple` (`config(...)`). Ensure `.env` is in the project root next to `manage.py`.
>
> *For offline local testing without SMTP, set `EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend` in `.env`.*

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

## 🔌 REST API Endpoints

All routes except `/api/auth/login/`, `/api/auth/register/`, and `/api/auth/refresh/` require a valid JWT `Authorization: Bearer <token>` header:

* `POST /api/auth/login/` — Sign in and obtain JWT access/refresh tokens + user role
* `POST /api/auth/register/` — Register a new Sales account
* `GET /api/auth/me/` — Get authenticated user & role (`admin` / `sales`)
* `GET /api/auth/users/` — List assignable users (Admin sees all; Sales sees self)
* `GET /api/dashboard/` — Role-scoped KPI metrics & upcoming follow-ups
* `GET|POST /api/customers/` & `GET|PATCH|DELETE /api/customers/{id}/` — Customer directory (writes restricted to Admin)
* `GET /api/customers/{id}/dossier/` — Customer profile with role-filtered leads & follow-ups
* `GET|POST /api/leads/` & `GET|PATCH|DELETE /api/leads/{id}/` — Role-scoped lead pipeline
* `GET|POST /api/followups/` & `GET|PATCH|DELETE /api/followups/{id}/` — Role-scoped follow-ups
* `POST /api/email/send/` — Send email via SMTP to a customer with optional follow-up logging
