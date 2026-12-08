"""Integration tests for frontend serving, CORS policy, audited export, and API flows."""

import json
import re
from pathlib import Path

from app.config import Settings
from scripts.import_data import import_export_payload

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
FRONTEND_HTML = PROJECT_ROOT / "indusriseclub.html"
EXPORT_JSON = PROJECT_ROOT / "backend" / "data" / "export.json"


def test_frontend_routes_and_security_invariants(client):
    res_root = client.get("/")
    assert res_root.status_code == 200
    assert "I.N.D.U.S RISE CLUB" in res_root.text

    res_html = client.get("/indusriseclub.html")
    assert res_html.status_code == 200
    assert 'http://127.0.0.1:8000' in res_html.text

    # Ensure no secrets or admin credentials leak in frontend HTML
    html_text = FRONTEND_HTML.read_text(encoding="utf-8")
    assert "dev-only-insecure-key" not in html_text
    assert "StrongAdminPass" not in html_text
    assert not re.search(r"password_hash|JWT_SECRET|SECRET_KEY", html_text)


def test_cors_allows_configured_frontend_origins_and_blocks_unknown(client):
    allowed_origins = [
        "http://127.0.0.1:8000",
        "http://localhost:8000",
        "http://127.0.0.1:5500",
        "http://localhost:3000",
        "null",
    ]
    for origin in allowed_origins:
        preflight = client.options(
            "/api/membership",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == origin

    blocked = client.options(
        "/api/membership",
        headers={
            "Origin": "https://untrusted.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert blocked.headers.get("access-control-allow-origin") is None

    prod_settings = Settings(
        APP_ENV="production",
        SECRET_KEY="a-very-strong-production-secret-key-with-more-than-32-chars",
        CORS_ORIGINS="https://indusrise.org,null",
    )
    assert prod_settings.cors_origins_list == ["https://indusrise.org"]


def test_audited_export_end_to_end_flows(client, admin_headers, db_session):
    payload = json.loads(EXPORT_JSON.read_text(encoding="utf-8"))
    summary = import_export_payload(db=db_session, payload=payload)
    assert summary["events_inserted"] == 8
    assert summary["team_inserted"] == 27

    # Events endpoint returns 8 published events in order
    ev_res = client.get("/api/events?limit=100")
    assert ev_res.status_code == 200
    ev_data = ev_res.json()
    assert ev_data["total"] == 8
    assert ev_data["items"][0]["title"] == "PROMPT & PROFIT"
    assert ev_data["items"][0]["event_date_text"] == "26 September 2026"

    # Team endpoint returns 27 members; private contact fields are masked for all public users
    tm_res = client.get("/api/team?limit=200")
    assert tm_res.status_code == 200
    tm_data = tm_res.json()
    assert tm_data["total"] == 27
    team_2026 = [m for m in tm_data["items"] if m["team_year"] == 2026]
    team_2025 = [m for m in tm_data["items"] if m["team_year"] == 2025]
    assert len(team_2026) == 19
    assert len(team_2025) == 8
    assert team_2026[0]["full_name"] == "Akshit Panwar"
    assert team_2026[0]["email"] is None
    assert team_2026[0]["phone"] is None
    assert all(m["email"] is None and m["phone"] is None for m in team_2025)

    # Homepage quick form payload + Dedicated Join Us form payload
    home_submit = client.post(
        "/api/membership",
        json={
            "full_name": "Karan Verma",
            "email": "karan.verma@dtc.edu",
            "branch_year": None,
            "interest_area": None,
            "message": None,
        },
    )
    assert home_submit.status_code == 201
    assert home_submit.json()["status"] == "Pending"

    join_submit = client.post(
        "/api/membership",
        json={
            "full_name": "Meera Joshi",
            "email": "meera.joshi@dtc.edu",
            "branch_year": "CSE / AI&ML · 2nd Year",
            "interest_area": "Artificial Intelligence in Business & Management",
            "message": "Building campus AI study tools.",
        },
    )
    assert join_submit.status_code == 201
    join_id = join_submit.json()["id"]

    # Admin approves one application and checks analytics overview reflects real DB stats
    approve_res = client.patch(
        f"/api/membership/{join_id}/status",
        headers=admin_headers,
        json={"status": "Approved", "note": "Verified via integration test"},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "Approved"

    analytics_res = client.get("/api/analytics/overview", headers=admin_headers)
    assert analytics_res.status_code == 200
    stats = analytics_res.json()
    assert stats["total_applications"] == 2
    assert stats["pending_applications"] == 1
    assert stats["approved_applications"] == 1
    assert stats["rejected_applications"] == 0
    assert stats["total_events"] == 8
    assert stats["published_events"] == 8
    assert stats["total_team_members"] == 27
    assert stats["active_team_members"] == 27
