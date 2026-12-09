"""Tests for production database unavailability, CORS on errors, and PostgreSQL safety."""

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError, ProgrammingError

from app.config import Settings, get_settings
from app.database import create_db_engine, get_db
from app.main import create_app
from scripts.verify_postgres_schema import inspect_postgres_schema


def test_create_db_engine_strips_accidental_quotes_and_whitespace():
    engine = create_db_engine('  "postgresql://user:secret@ep-demo.neon.tech/indusrise"  ')
    try:
        assert engine.url.drivername == "postgresql+psycopg"
        assert engine.url.query["sslmode"] == "require"
    finally:
        engine.dispose()


def test_verify_postgres_schema_refuses_non_postgres_safely(tmp_path):
    res = inspect_postgres_schema(f"sqlite:///{(tmp_path / 'local.db').as_posix()}")
    assert res["status"] == "NON_POSTGRES_TARGET"


def test_database_errors_return_503_with_cors_and_no_internal_sql_leak(monkeypatch):
    prod_settings = Settings(
        APP_ENV="development",
        SECRET_KEY="test-only-secret-key-with-sufficient-length-123456",
        CORS_ORIGINS="https://website-theta-nine-37.vercel.app",
    )
    monkeypatch.setattr("app.config.get_settings", lambda: prod_settings)
    monkeypatch.setattr("app.main.get_settings", lambda: prod_settings)

    app = create_app()

    class BrokenSession:
        def query(self, *args, **kwargs):
            raise ProgrammingError(
                'SELECT * FROM team_members',
                {},
                Exception('relation "team_members" does not exist'),
            )

        def commit(self):
            raise OperationalError("COMMIT", {}, Exception("connection refused"))

        def rollback(self):
            pass

        def close(self):
            pass

    def override_broken_db():
        yield BrokenSession()

    app.dependency_overrides[get_db] = override_broken_db

    with TestClient(app, raise_server_exceptions=False) as client:
        vercel_origin = {"Origin": "https://website-theta-nine-37.vercel.app"}
        unknown_origin = {"Origin": "https://evil.example.invalid"}

        # 1. /api/team failing DB preserves CORS for Vercel and leaks zero SQL/table names
        team_res = client.get("/api/team", headers=vercel_origin)
        assert team_res.status_code == 503
        assert team_res.headers.get("access-control-allow-origin") == "https://website-theta-nine-37.vercel.app"
        assert "team_members" not in team_res.text
        assert "relation" not in team_res.text

        # 2. POST /api/membership failing DB returns 503 with CORS for Vercel
        mem_res = client.post(
            "/api/membership",
            headers=vercel_origin,
            json={"full_name": "Test Student", "email": "student@dtc.edu"},
        )
        assert mem_res.status_code == 503
        assert mem_res.headers.get("access-control-allow-origin") == "https://website-theta-nine-37.vercel.app"
        assert "membership_applications" not in mem_res.text

        # 3. POST /api/auth/login failing DB returns 503 safely
        auth_res = client.post(
            "/api/auth/login",
            headers=vercel_origin,
            json={"username": "IndusRise", "password": "testpassword"},
        )
        assert auth_res.status_code == 503
        assert "admin_users" not in auth_res.text

        # 4. Unknown origin must NOT receive Access-Control-Allow-Origin on error
        bad_origin_res = client.get("/api/team", headers=unknown_origin)
        assert bad_origin_res.status_code == 503
        assert "access-control-allow-origin" not in bad_origin_res.headers

    get_settings.cache_clear()
