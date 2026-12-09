"""Tests for health check, Argon2/JWT authentication, authorization, and rate limiting."""

from datetime import timedelta

import pytest
from fastapi import HTTPException

import app.security as security
from app.config import get_settings
from app.models import AdminUser
from app.rate_limit import rate_limiter
from app.security import create_access_token, hash_password, verify_password


def test_health_and_admin_dashboard_routes(client):
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"

    docs = client.get("/api/docs")
    assert docs.status_code == 200
    assert client.get("/openapi.json").status_code == 200

    dashboard = client.get("/admin")
    assert dashboard.status_code == 200
    assert "I.N.D.U.S RISE" in dashboard.text

    css = client.get("/admin/static/styles.css")
    assert css.status_code == 200
    js = client.get("/admin/static/app.js")
    assert js.status_code == 200


def test_argon2_password_hashing():
    hashed = hash_password("MySecurePass#99")
    assert hashed.startswith("$argon2")
    assert verify_password("MySecurePass#99", hashed) is True
    assert verify_password("WrongPass", hashed) is False


def test_argon2_verification_is_bounded_for_low_memory_hosts():
    security._password_hash_slots.acquire()
    security._password_hash_slots.acquire()
    try:
        with pytest.raises(HTTPException) as result:
            verify_password("irrelevant", "not-a-hash")
        assert result.value.status_code == 503
        assert result.value.headers["Retry-After"] == "1"
    finally:
        security._password_hash_slots.release()
        security._password_hash_slots.release()


def test_admin_login_by_username_and_email(client, admin_account):
    r1 = client.post(
        "/api/auth/login",
        json={"username": "clubadmin", "password": "StrongAdminPass!2026"},
    )
    assert r1.status_code == 200
    payload = r1.json()
    assert payload["token_type"] == "bearer"
    assert payload["admin"]["username"] == "clubadmin"

    r2 = client.post(
        "/api/auth/login",
        json={"username": "ADMIN@INDUSRISE.ORG", "password": "StrongAdminPass!2026"},
    )
    assert r2.status_code == 200

    me = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {payload['access_token']}"},
    )
    assert me.status_code == 200
    assert me.json()["email"] == "admin@indusrise.org"


def test_login_rejects_bad_credentials_and_inactive_admin(client, db_session, admin_account):
    bad = client.post(
        "/api/auth/login",
        json={"username": "clubadmin", "password": "IncorrectPassword"},
    )
    assert bad.status_code == 401

    inactive = AdminUser(
        username="disabledadmin",
        email="disabled@indusrise.org",
        full_name="Disabled Admin",
        password_hash=hash_password("StrongAdminPass!2026"),
        is_active=False,
    )
    db_session.add(inactive)
    db_session.commit()

    resp = client.post(
        "/api/auth/login",
        json={"username": "disabledadmin", "password": "StrongAdminPass!2026"},
    )
    assert resp.status_code == 403


def test_expired_and_invalid_tokens_rejected(client, admin_account):
    expired_token, _ = create_access_token(
        admin_id=admin_account.id,
        username=admin_account.username,
        expires_delta=timedelta(seconds=-10),
    )
    r_exp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    assert r_exp.status_code == 401

    r_bad = client.get("/api/auth/me", headers={"Authorization": "Bearer not.a.jwt"})
    assert r_bad.status_code == 401


def test_protected_endpoints_require_admin_auth(client):
    protected_requests = [
        ("GET", "/api/auth/me"),
        ("GET", "/api/membership"),
        ("GET", "/api/membership/1"),
        ("PATCH", "/api/membership/1/status"),
        ("POST", "/api/events"),
        ("PUT", "/api/events/1"),
        ("DELETE", "/api/events/1"),
        ("POST", "/api/team"),
        ("PUT", "/api/team/1"),
        ("DELETE", "/api/team/1"),
        ("GET", "/api/analytics/overview"),
    ]
    for method, path in protected_requests:
        resp = client.request(method, path)
        assert resp.status_code == 401, f"Expected 401 for {method} {path}, got {resp.status_code}"


def test_login_rate_limiting(client, admin_account):
    settings = get_settings()
    rate_limiter.reset()
    for _ in range(settings.RATE_LIMIT_LOGIN_MAX):
        r = client.post(
            "/api/auth/login",
            json={"username": "clubadmin", "password": "wrong-password"},
        )
        assert r.status_code == 401

    blocked = client.post(
        "/api/auth/login",
        json={"username": "clubadmin", "password": "wrong-password"},
    )
    assert blocked.status_code == 429
