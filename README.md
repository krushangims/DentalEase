# DentalEase — Smart Dental Clinic Platform

AI-powered web application for dentists and orthodontists to manage patients, appointments, dental records, billing, and secure communication.

## Tech Stack

- **Backend:** FastAPI, SQLAlchemy, PostgreSQL
- **Frontend:** React, Vite
- **Database:** PostgreSQL

## Getting Started

Extract the ZIP and follow these steps:

### Step 1: Environment Variables

Set the following variables in a `.env` file (backend root):

- `APP_NAME` — Application name (e.g., DentalEase)
- `APP_ENV` — Environment (e.g., production)
- `DEBUG` — Debug mode (`true` or `false`)
- `SECRET_KEY` — Secret for app security
- `DATABASE_URL` — PostgreSQL connection string
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` — DB connection details
- `JWT_SECRET_KEY` — JWT signing key
- `JWT_ALGORITHM` — JWT algorithm (e.g., HS256)
- `ACCESS_TOKEN_EXPIRE_MINUTES` — Access token expiry (minutes)
- `REFRESH_TOKEN_EXPIRE_DAYS` — Refresh token expiry (days)
- `CORS_ORIGINS` — Allowed frontend origins (e.g., http://localhost:3000)

### Step 2: Install & Run Backend

1. Navigate to the backend directory.
2. Install dependencies:
   ```
   pip install -r requirements.txt
   ```
3. Start the API server:
   ```
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
4. API docs available at: `http://localhost:8000/docs`

### Step 3: Install & Run Frontend

1. Navigate to the frontend directory.
2. Install dependencies:
   ```
   npm install
   ```
3. Start the development server:
   ```
   npm run dev
   ```
4. Access the app at: `http://localhost:3000`

## Deployment

To deploy with Docker:

1. Build and start all services:
   ```
   docker compose up --build
   ```
2. The backend will be available at `http://localhost:8000`, frontend at `http://localhost:3000`.

## Compliance

- HIPAA: Patient data and communications are handled securely to meet US healthcare privacy standards.
- UK GDPR: Data processing and storage comply with UK data protection regulations.
- GDPR: Platform aligns with EU data privacy and user consent requirements.
## Demo logins

Created when the app starts with `SEED_DEMO_DATA=true`, one per seeded patients record, each seeing only their own demo data.

| Email | Role |
|---|---|
| `sofia.ramirez@dentalease.example.com` | patient |
| `ethan.nguyen@dentalease.example.com` | patient |
| `maya.patel@dentalease.example.com` | patient |
| `lucas.johnson@dentalease.example.com` | patient |
| `ava.chen@dentalease.example.com` | patient |

Password for every demo login: `SEED_USER_PASSWORD` in `.env` (default `DemoUser123!`). Change it before sharing the app.
