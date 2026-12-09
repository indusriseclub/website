"""Shared pytest fixtures using an isolated SQLite database per test."""

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("APP_ENV", "testing")
os.environ.setdefault("SECRET_KEY", "test-only-secret-key-with-sufficient-length-123456")

from app.config import get_settings  # noqa: E402
from app.database import Base, create_db_engine, get_db  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models import AdminUser  # noqa: E402
from app.rate_limit import rate_limiter  # noqa: E402
from app.security import hash_password  # noqa: E402


@pytest.fixture()
def db_session_factory(tmp_path):
    """Create a fresh SQLite database file and sessionmaker for each test."""
    db_file = tmp_path / "test_indusrise.db"
    engine = create_db_engine(f"sqlite:///{db_file.as_posix()}")
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    try:
        yield TestingSessionLocal
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def db_session(db_session_factory):
    """Provide a direct SQLAlchemy session for database/script tests."""
    session = db_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db_session_factory, monkeypatch):
    """Provide a FastAPI TestClient wired to the isolated SQLite database."""
    get_settings.cache_clear()
    rate_limiter.reset()
    monkeypatch.setattr("app.main.init_db", lambda: None)
    app = create_app()

    def override_get_db():
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    rate_limiter.reset()


@pytest.fixture()
def admin_account(db_session):
    """Create a standard active administrator in the test database."""
    admin = AdminUser(
        username="clubadmin",
        email="admin@indusrise.org",
        full_name="Club Administrator",
        password_hash=hash_password("StrongAdminPass!2026"),
        is_active=True,
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin


@pytest.fixture()
def admin_headers(client, admin_account):
    """Log in as the test administrator and return Authorization headers."""
    resp = client.post(
        "/api/auth/login",
        json={"username": admin_account.username, "password": "StrongAdminPass!2026"},
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
