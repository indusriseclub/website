# I.N.D.U.S RISE — Standalone Backend

Independent FastAPI + SQLAlchemy backend and `/admin` dashboard for **I.N.D.U.S RISE**.

> **Frontend Independence:** This backend lives exclusively in `backend/` and does not modify or depend on `indusriseclub.html`.

## Backend Stack

- **FastAPI** + **Uvicorn**
- **SQLite for local development** and optional **PostgreSQL** + **SQLAlchemy 2.x**
- **Pydantic v2** + **pydantic-settings**
- **PyJWT** + **argon2-cffi** (Argon2id password hashing)
- Optional Cloudinary event-image storage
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
│   ├── database.py         # SQLite/PostgreSQL engine, FK pragma, session management
│   ├── image_storage.py    # Local and optional Cloudinary event-image storage
│   ├── models.py           # ORM models (applications, history, events, team, admins)
│   ├── schemas.py          # Pydantic request/response schemas
│   ├── security.py         # Argon2id hashing, JWT tokens, auth dependencies
│   ├── rate_limit.py       # In-memory sliding-window rate limiter
│   └── routers/
│       ├── health.py       # GET /api/health
│       ├── auth.py         # POST /api/auth/login, GET /api/auth/me
│       ├── membership.py   # Membership submission, search/filter, status history
│       ├── events.py       # Events CRUD & publishing
│       ├── team.py          # Team CRUD and deactivation
│       ├── contact.py       # Contact submissions
│       ├── event_photos.py  # Event photo gallery management
│       └── analytics.py     # Database-backed analytics overview
├── data/
│   └── export.example.json # Schema template for separate website data export
├── scripts/
│   ├── init_db.py          # Initialize SQLite tables
│   ├── create_admin.py     # Secure interactive/CLI admin account creator
│   ├── import_data.py      # Idempotent JSON data importer
│   └── migrate_sqlite_to_postgres.py # Explicit, verified full-database migration
├── tests/                  # Automated Pytest suite
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

## Windows PowerShell Setup

Run all commands from inside the `backend` directory:

```powershell
cd "C:\Users\rishi\OneDrive\Desktop\website\backend"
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

### Render + Neon + Cloudinary preparation

The backend can run on Render with Neon PostgreSQL and optional Cloudinary image storage. Free-tier availability, quotas, and limits are controlled by those providers and can change; confirm current account limits before relying on them.

Render Web Service settings:

- **Root directory:** `backend`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health check path:** `/api/health`

Set the environment variable names listed in `.env.example` in Render. For production, set `APP_ENV=production`, use a newly generated `SECRET_KEY`, set `DATABASE_URL` to the Neon connection URL, and set `CORS_ORIGINS` to the exact deployed frontend origin(s). `/api/docs` and `/api/redoc` remain intentionally disabled in production, matching the existing application behavior.

Create a Neon PostgreSQL database and use its connection URL as `DATABASE_URL`. The application converts PostgreSQL URL schemes to the installed psycopg driver and adds `sslmode=require` for Neon hosts unless already specified. No database URL or credentials belong in source control.

To migrate an existing SQLite database, first create a Neon database and configure `DATABASE_URL` in the environment where the command will run. From `backend/`, inspect the proposed counts without writing:

```powershell
python scripts/migrate_sqlite_to_postgres.py --source .\indusrise.pre-deploy-backup.db --dry-run
```

Only after reviewing those counts and confirming that the target is correct, run:

```powershell
python scripts/migrate_sqlite_to_postgres.py --source .\indusrise.pre-deploy-backup.db --confirm
```

The migration opens the source SQLite file read-only, transfers every modeled table in one target transaction, preserves primary keys and foreign-key relationships, avoids duplicate IDs, verifies values and record counts, and prints counts only. Re-running it is safe for identical records; conflicting values for an existing primary key stop and roll back the migration. It does not create credentials or run automatically at application startup.

For event photos, create a Cloudinary account and set `EVENT_IMAGE_STORAGE=cloudinary` plus the Cloudinary environment variables. New uploads, replacements, and deletions use Cloudinary; the backend continues to start without Cloudinary credentials while local storage is selected. Existing local image files are not uploaded automatically. If existing photo rows point to local `/uploads/` files, arrange and verify their transfer separately before switching production traffic.

Render's local filesystem is ephemeral on its free web service. Keep `DATABASE_URL` on Neon and use Cloudinary for newly uploaded event images; do not rely on local SQLite or local upload persistence in production. No production data is migrated or existing photo is uploaded by this preparation.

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
