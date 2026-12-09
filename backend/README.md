# I.N.D.U.S RISE — Standalone Backend

Independent FastAPI + SQLite + SQLAlchemy backend and `/admin` dashboard for **I.N.D.U.S RISE**.

> **Frontend Independence:** This backend lives exclusively in `backend/` and does not modify or depend on `indusriseclub.html`.

## Stack (100% Free & Open-Source)

- **FastAPI** + **Uvicorn**
- **SQLite** + **SQLAlchemy 2.x**
- **Pydantic v2** + **pydantic-settings**
- **PyJWT** + **argon2-cffi** (Argon2id password hashing)
- **python-dotenv**
- **Pytest** + **HTTPX**

## Project Structure

```text
backend/
├── admin/                  # Standalone Admin Dashboard (/admin)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── app/
│   ├── main.py             # FastAPI app, CORS, security headers, error handlers
│   ├── config.py           # Environment & production secret validation
│   ├── database.py         # SQLite engine, FK pragma, session management
│   ├── models.py           # ORM models (applications, history, events, team, admins)
│   ├── schemas.py          # Pydantic request/response schemas
│   ├── security.py         # Argon2id hashing, JWT tokens, auth dependencies
│   ├── rate_limit.py       # In-memory sliding-window rate limiter
│   └── routers/
│       ├── health.py       # GET /api/health
│       ├── auth.py         # POST /api/auth/login, GET /api/auth/me
│       ├── membership.py   # Membership submission, search/filter, status history
│       ├── events.py       # Events CRUD & publishing
│       ├── team.py         # Team CRUD, deactivation, 2026 public contact policy
│       └── analytics.py    # Real SQLite analytics overview
├── data/
│   └── export.example.json # Schema template for separate website data export
├── scripts/
│   ├── init_db.py          # Initialize SQLite tables
│   ├── create_admin.py     # Secure interactive/CLI admin account creator
│   └── import_data.py      # Idempotent JSON data importer (preserves nulls & free-text dates)
├── tests/                  # Automated Pytest suite
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

## Windows PowerShell Setup

Run all commands from inside the `backend` directory:

```powershell
cd "c:\Users\rishi\OneDrive\Desktop\indus website\backend"
```

### 1. Create and Activate Virtual Environment

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

*(If PowerShell blocks script execution, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` first, or call `.\.venv\Scripts\python.exe` directly.)*

### 2. Install Dependencies

```powershell
pip install -r requirements.txt
```

### 3. Configure Environment Variables

```powershell
Copy-Item .env.example .env
```

Generate a strong `SECRET_KEY` and update `SECRET_KEY` inside `.env`:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### 4. Initialize the SQLite Database

```powershell
python scripts/init_db.py
```

### 5. Create the First Administrator Account

Interactive prompt (recommended so password is not saved in shell history):

```powershell
python scripts/create_admin.py
```

Or pass flags directly:

```powershell
python scripts/create_admin.py --username admin --email admin@indusrise.org --full-name "Club Admin"
```

### 6. Import Existing Website Data (Separate Export)

Because frontend files are never accessed or parsed by the backend, export your audited records (**8 events**, **19 team members from 2026**, **8 team members from 2025**) into `backend/data/export.json` matching [export.example.json](data/export.example.json).

Validate first with dry-run, then import:

```powershell
python scripts/import_data.py --input data/export.json --dry-run
python scripts/import_data.py --input data/export.json
```

The importer preserves `null` values and free-text `event_date_text` strings verbatim and skips existing records without duplicating them.

### 7. Start the Server

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- API Health Check: `http://127.0.0.1:8000/api/health`
- Independent Admin Dashboard: `http://127.0.0.1:8000/admin`
- Interactive OpenAPI Docs (non-production): `http://127.0.0.1:8000/api/docs`

### 8. Run Automated Tests

```powershell
pytest -v
```

## API Endpoints Summary

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & SQLite health check |
| `POST` | `/api/auth/login` | Public (rate-limited) | Admin login returning JWT bearer token |
| `GET` | `/api/auth/me` | Admin | Current admin profile |
| `POST` | `/api/membership` | Public (rate-limited) | Submit membership application (`Pending`) |
| `GET` | `/api/membership` | Admin | Search/filter membership applications |
| `GET` | `/api/membership/{id}` | Admin | Application details + status history |
| `PATCH` | `/api/membership/{id}/status` | Admin | Approve/reject/update status + audit trail |
| `GET` | `/api/events` | Public / Admin | Published events (or all with `include_unpublished=true` for admin) |
| `GET` | `/api/events/{id}` | Public / Admin | Event detail |
| `POST` | `/api/events` | Admin | Create event |
| `PUT` | `/api/events/{id}` | Admin | Edit or publish/unpublish event |
| `DELETE` | `/api/events/{id}` | Admin | Delete event |
| `GET` | `/api/team` | Public / Admin | Active team members (publicly exposes email/phone for `2026` only) |
| `GET` | `/api/team/{id}` | Public / Admin | Team member detail |
| `POST` | `/api/team` | Admin | Add team member |
| `PUT` | `/api/team/{id}` | Admin | Edit role, year, contact details, active status |
| `DELETE` | `/api/team/{id}` | Admin | Soft-deactivate member (`?permanent=true` to delete) |
| `GET` | `/api/analytics/overview` | Admin | Real DB counts, status totals, monthly trends, team by year |

## Free Deployment Options & Honest Limitations

### Option A: Self-Hosted Windows PC / Campus Server + Cloudflare Tunnel (Free)
- Run Uvicorn locally with SQLite on disk (`indusrise.db`), and optionally expose HTTPS via a free Cloudflare Tunnel (`cloudflared`).
- **Storage Persistence:** Full local disk persistence; SQLite stays intact across restarts.
- **Restrictions:** Machine must stay powered on and online.

### Option B: Render / Koyeb / Railway / Fly.io Free Tiers
- **Important Ephemeral Storage Warning:** Most free cloud container tiers (e.g., Render Web Service free tier, Koyeb free tier) use **ephemeral filesystems**. Whenever the container restarts, redeploys, or spins down due to inactivity, **a local `indusrise.db` SQLite file inside the container will be wiped**.
- **Free-tier Restrictions:** Cold starts (15–60s spin-up after ~15 minutes of inactivity on Render free tier), limited monthly compute hours/RAM (512 MB typical), and no free managed persistent disk on Render's free web service tier.
- **How to handle persistence for free:**
  1. Use a host/VPS that includes a free persistent volume (e.g., Oracle Cloud Always Free VM, or a small persistent disk if supported), **or**
  2. Point `DATABASE_URL` to a free hosted PostgreSQL database (e.g., Neon or Supabase free tier — note those have free-tier row/compute/pause limits) since SQLAlchemy is already configured cleanly.

### SQLite Backups (Windows PowerShell)

Use SQLite's online backup or a clean copy while stopped to avoid corrupted snapshots:

```powershell
New-Item -ItemType Directory -Force -Path .\backups | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
python -c "import sqlite3; src=sqlite3.connect('indusrise.db'); dst=sqlite3.connect('backups/indusrise-' + '$stamp' + '.db'); src.backup(dst); dst.close(); src.close()"
```
