# CRM — Enterprise Customer Relationship Management System

A full-stack, card-centric Customer Relationship Management (CRM) application built with **Django**, **PostgreSQL**, and a **custom pure CSS/JS frontend**. Manage client accounts, track pipeline opportunities, dispatch emails, and log customer interactions in one unified workspace.

---

## ⚡ Key Features

* **📊 Executive Dashboard**: Real-time KPI cards (Customers, Leads, Won/Lost Deals, Revenue Potential) with dynamic counter animations and conversion win-rate progress meters.
* **👥 Customer Directory & Dossiers**: Multi-view presentation (Card Grid & Elegant Table toggle), instant multi-field search/filter, and full client history dossiers with one-click copy actions.
* **🎯 Deal Pipeline Management**: Track sales stages (*New, Contacted, Qualified, Proposal, Won, Lost*), expected deal values, and sales rep assignments.
* **✉️ Direct Email Dispatch**: Built-in Django email composer (`django.core.mail`) with instant recipient pre-fill, quick subject templates, and automatic follow-up timeline logging.
* **📅 Follow-Up Tracking**: Schedule client touchpoints, record agendas, and monitor completion statuses.
* **🔐 Role-Based Access Control (RBAC)**: Distinct permissions and views for Administrators (full portfolio management) and Sales Representatives (assigned accounts).
* **⚡ RESTful API**: Django REST Framework endpoints for Customers and Leads with search, ordering, and pagination.

---

## 🛠️ Technology Stack

| Component | Technology |
| :--- | :--- |
| **Backend** | Python, Django 5.2 |
| **API** | Django REST Framework (DRF) |
| **Database** | PostgreSQL / SQLite |
| **Frontend** | Pure HTML5, Modern CSS3 (Custom Design System, Flexbox, Grid), Vanilla JavaScript (ES6+) |
| **Email Backend** | Django Core Mail (`send_mail`) |
| **Asset Delivery** | WhiteNoise |

---

## Screenshots

<img src="screenshots/crm-admin.jpg" width="300" height="200">
<img src="screenshots/crm-sales.jpg" width="300" height="200">
<img src="screenshots/customers-list.jpg" width="300" height="200">
<img src="screenshots/leads-list.jpg" width="300" height="200">
<img src="screenshots/add-customer.jpg" width="300" height="200">
<img src="screenshots/add-lead.jpg" width="300" height="200">
<img src="screenshots/add-followup.jpg" width="300" height="200">
<img src="screenshots/crm-register.jpg" width="300" height="200">
<img src="screenshots/crm-login.jpg" width="300" height="200">
<img src="screenshots/send-email.jpg" width="300" height="200">

---

## 🚀 Quick Start

### 1. Clone & Setup Virtual Environment
```bash
git clone https://github.com/yourusername/crm_project.git
cd crm_project
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory:
```env
SECRET_KEY=your_secret_key_here
DEBUG=True
DATABASE_URL=postgres://user:password@localhost:5432/crm_db
EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
DEFAULT_FROM_EMAIL=noreply@pulse-crm.local
```

### 4. Run Migrations & Start Server
```bash
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```
Visit `http://127.0.0.1:8000/` in your browser.

---

## 🔌 API Endpoints

All API routes require standard Django session or basic authentication:

* `GET /crm/api/customers/` — List & search customers
* `POST /crm/api/customers/` — Create customer
* `GET|PUT|DELETE /crm/api/customers/{id}/` — Customer detail operations
* `GET /crm/api/leads/` — List & filter pipeline leads
* `POST /crm/api/leads/` — Create new lead
* `GET|PUT|DELETE /crm/api/leads/{id}/` — Lead detail operations
