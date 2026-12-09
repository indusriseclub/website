"""Tests for contact/enquiry submissions, membership deletion, event gallery photos, and PyMySQL config."""

from io import BytesIO
from pathlib import Path

from app.database import create_db_engine


def test_mysql_engine_configuration_uses_pymysql_and_pre_ping():
    engine = create_db_engine("mysql+pymysql://demo:secret@127.0.0.1:3306/indusrise?charset=utf8mb4")
    try:
        assert engine.dialect.name == "mysql"
        assert engine.pool._pre_ping is True
    finally:
        engine.dispose()


def test_contact_submission_lifecycle_filters_and_admin_actions(client, admin_headers):
    bad = client.post(
        "/api/contact",
        json={"full_name": "X", "email": "bad-email", "message": "hi"},
    )
    assert bad.status_code == 422

    # Unauthorized cannot list or view stats
    assert client.get("/api/contact").status_code == 401
    assert client.get("/api/contact/stats").status_code == 401

    payload = {
        "submission_type": "General Enquiry",
        "full_name": "Kabir Verma",
        "email": "KABIR@DTC.EDU",
        "phone": "9876543210",
        "subject": "Workshop Collaboration",
        "message": "Interested in partnering for an AI workshop at Delhi Technical Campus.",
    }
    res1 = client.post("/api/contact", json=payload)
    assert res1.status_code == 201
    created = res1.json()
    assert created["status"] == "New"
    assert created["submission_type"] == "General Enquiry"
    assert "email" not in created

    # Duplicate check within 15s returns 409
    dup = client.post("/api/contact", json=payload)
    assert dup.status_code == 409

    # Submit a second different type
    res2 = client.post(
        "/api/contact",
        json={
            "submission_type": "Query",
            "full_name": "Meera Joshi",
            "email": "meera@dtc.edu",
            "subject": "Hackathon Date",
            "message": "When will registrations open for the hackathon cohort?",
        },
    )
    assert res2.status_code == 201
    q_id = res2.json()["id"]

    # Admin list + filters
    all_res = client.get("/api/contact", headers=admin_headers)
    assert all_res.status_code == 200
    assert all_res.json()["total"] == 2
    assert all_res.json()["unread_count"] == 2

    filtered = client.get("/api/contact?submission_type=Query&search=Hackathon", headers=admin_headers)
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["id"] == q_id

    # Admin updates status and admin_note
    patch = client.patch(
        f"/api/contact/{q_id}",
        headers=admin_headers,
        json={"status": "Resolved", "is_read": True, "admin_note": "Replied via email"},
    )
    assert patch.status_code == 200
    assert patch.json()["status"] == "Resolved"
    assert patch.json()["is_read"] is True
    assert patch.json()["admin_note"] == "Replied via email"

    stats = client.get("/api/contact/stats", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["total"] == 2
    assert stats.json()["resolved"] == 1
    assert stats.json()["unread"] == 1

    # Admin delete contact submission
    del_res = client.delete(f"/api/contact/{q_id}", headers=admin_headers)
    assert del_res.status_code == 200
    assert client.get(f"/api/contact/{q_id}", headers=admin_headers).status_code == 404


def test_membership_admin_delete(client, admin_headers):
    create_res = client.post(
        "/api/membership",
        json={"full_name": "Tanvi Sharma", "email": "tanvi@dtc.edu", "branch_year": "IT 2nd"},
    )
    assert create_res.status_code == 201
    app_id = create_res.json()["id"]

    assert client.delete(f"/api/membership/{app_id}").status_code == 401
    del_res = client.delete(f"/api/membership/{app_id}", headers=admin_headers)
    assert del_res.status_code == 200
    assert client.get(f"/api/membership/{app_id}", headers=admin_headers).status_code == 404


def test_event_gallery_photos_isolation_upload_and_delete(client, admin_headers):
    ev1 = client.post(
        "/api/events",
        headers=admin_headers,
        json={"title": "Photo Test Event A", "is_published": True},
    ).json()["id"]
    ev2 = client.post(
        "/api/events",
        headers=admin_headers,
        json={"title": "Photo Test Event B", "is_published": False},
    ).json()["id"]

    # File upload to ev1
    fake_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    up_res = client.post(
        f"/api/events/{ev1}/photos",
        headers=admin_headers,
        files={"file": ("stage.png", BytesIO(fake_png), "image/png")},
        data={"caption": "Main Keynote", "aspect_ratio": "16/10"},
    )
    assert up_res.status_code == 201
    p1_id = up_res.json()["id"]
    original_url = up_res.json()["image_url"]
    assert original_url.startswith(f"/uploads/events/{ev1}/")
    original_file = (
        Path(__file__).resolve().parent.parent
        / "uploads"
        / "events"
        / str(ev1)
        / original_url.rsplit("/", 1)[-1]
    )

    invalid_upload = client.post(
        f"/api/events/{ev1}/photos",
        headers=admin_headers,
        files={"file": ("invalid.png", BytesIO(b"not an image"), "image/png")},
    )
    assert invalid_upload.status_code == 422

    replace_res = client.put(
        f"/api/events/{ev1}/photos/{p1_id}",
        headers=admin_headers,
        files={"file": ("replacement.png", BytesIO(fake_png), "image/png")},
        data={"caption": "Updated caption"},
    )
    assert replace_res.status_code == 200
    assert replace_res.json()["image_url"] != original_url
    assert replace_res.json()["caption"] == "Updated caption"
    assert not original_file.exists()

    # URL registration to ev2
    url_res = client.post(
        f"/api/events/{ev2}/photos",
        headers=admin_headers,
        data={"image_url": "/images/indus-mark.png", "caption": "Draft Banner", "aspect_ratio": "4/5"},
    )
    assert url_res.status_code == 201

    # Public sees ev1 photos, cannot see draft ev2 photos
    pub1 = client.get(f"/api/events/{ev1}/photos")
    assert pub1.status_code == 200
    assert pub1.json()["total"] == 1
    assert pub1.json()["items"][0]["caption"] == "Updated caption"

    assert client.get(f"/api/events/{ev2}/photos").status_code == 404
    assert client.get(f"/api/events/{ev2}/photos", headers=admin_headers).status_code == 200

    # Delete photo from ev1
    del_photo = client.delete(f"/api/events/{ev1}/photos/{p1_id}", headers=admin_headers)
    assert del_photo.status_code == 200
    assert client.get(f"/api/events/{ev1}/photos").json()["total"] == 0

    # Cleanup uploaded photo record from ev2 before temp exit
    p2_id = url_res.json()["id"]
    client.delete(f"/api/events/{ev2}/photos/{p2_id}", headers=admin_headers)
