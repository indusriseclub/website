"""Tests for real-data analytics overview and admin/import scripts."""

from datetime import datetime, timezone

import pytest

from app.models import Event, MembershipApplication, TeamMember
from scripts.create_admin import create_admin_user
from scripts.import_data import import_export_payload


def test_analytics_overview_uses_actual_database_records(client, admin_headers, db_session, admin_account):
    # Create applications across two months and statuses
    app1 = MembershipApplication(
        full_name="Student One",
        email="s1@indus.edu",
        status="Pending",
        created_at=datetime(2026, 1, 15, tzinfo=timezone.utc),
    )
    app2 = MembershipApplication(
        full_name="Student Two",
        email="s2@indus.edu",
        status="Approved",
        created_at=datetime(2026, 1, 20, tzinfo=timezone.utc),
    )
    app3 = MembershipApplication(
        full_name="Student Three",
        email="s3@indus.edu",
        status="Rejected",
        created_at=datetime(2026, 2, 5, tzinfo=timezone.utc),
    )
    ev1 = Event(title="Published Event", is_published=True)
    ev2 = Event(title="Draft Event", is_published=False)
    tm1 = TeamMember(full_name="Member A", role="Lead", team_year=2026, is_active=True)
    tm2 = TeamMember(full_name="Member B", role="Co-Lead", team_year=2025, is_active=False)

    db_session.add_all([app1, app2, app3, ev1, ev2, tm1, tm2])
    db_session.commit()

    res = client.get("/api/analytics/overview", headers=admin_headers)
    assert res.status_code == 200
    data = res.json()

    assert data["total_applications"] == 3
    assert data["pending_applications"] == 1
    assert data["approved_applications"] == 1
    assert data["rejected_applications"] == 1

    assert data["total_events"] == 2
    assert data["published_events"] == 1
    assert data["draft_events"] == 1

    assert data["total_team_members"] == 2
    assert data["active_team_members"] == 1
    assert data["inactive_team_members"] == 1

    assert data["monthly_trends"] == [
        {"month": "2026-01", "total": 2, "pending": 1, "approved": 1, "rejected": 0},
        {"month": "2026-02", "total": 1, "pending": 0, "approved": 0, "rejected": 1},
    ]
    assert data["team_by_year"] == [
        {"team_year": 2026, "total": 1, "active": 1},
        {"team_year": 2025, "total": 1, "active": 0},
    ]


def test_import_script_preserves_nulls_freetext_dates_and_is_idempotent(db_session):
    export_payload = {
        "events": [
            {
                "title": "Orientation Summit",
                "event_date_text": "TBD — Fall Semester",
                "location": None,
                "description": None,
                "is_published": True,
            },
            {
                "title": "Undated Workshop",
                "event_date_text": None,
                "location": "Lab 2",
                "is_published": True,
            },
        ],
        "team_members": [
            {
                "full_name": "Ananya Iyer",
                "role": "President",
                "team_year": 2026,
                "email": "ananya@indusrise.org",
                "phone": "+91-9000011111",
                "bio": None,
            },
            {
                "full_name": "Vikram Das",
                "role": "Vice President",
                "team_year": 2025,
                "email": None,
                "phone": None,
            },
        ],
    }

    first = import_export_payload(db=db_session, payload=export_payload)
    assert first["events_inserted"] == 2
    assert first["events_skipped"] == 0
    assert first["team_inserted"] == 2
    assert first["team_skipped"] == 0

    # Re-running import must skip all records without duplicating (even with NULL event_date_text)
    second = import_export_payload(db=db_session, payload=export_payload)
    assert second["events_inserted"] == 0
    assert second["events_skipped"] == 2
    assert second["team_inserted"] == 0
    assert second["team_skipped"] == 2

    ev = db_session.query(Event).filter_by(title="Orientation Summit").first()
    assert ev.event_date_text == "TBD — Fall Semester"
    assert ev.location is None


def test_create_admin_script_helper_validation(db_session):
    admin = create_admin_user(
        db=db_session,
        username="leadadmin",
        email="lead@indusrise.org",
        full_name="Lead Admin",
        password="VeryStrongPassword!123",
    )
    assert admin.id is not None
    assert admin.password_hash.startswith("$argon2")

    with pytest.raises(ValueError):
        create_admin_user(
            db=db_session,
            username="leadadmin",
            email="other@indusrise.org",
            full_name="Duplicate",
            password="VeryStrongPassword!123",
        )

    with pytest.raises(ValueError):
        create_admin_user(
            db=db_session,
            username="shortpw",
            email="short@indusrise.org",
            full_name="Short PW",
            password="123",
        )
