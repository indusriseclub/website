"""Tests for membership applications, validation, search/filter, and status history."""

from app.models import ApplicationStatusHistory, MembershipApplication


def test_public_membership_submission_and_validation(client):
    bad_payload = client.post(
        "/api/membership",
        json={"full_name": "A", "email": "not-an-email"},
    )
    assert bad_payload.status_code == 422

    res = client.post(
        "/api/membership",
        json={
            "full_name": "  Aarav Mehta  ",
            "email": "AARAV@Example.edu",
            "branch_year": "CSE / 2nd Year",
            "interest_area": "AI & Robotics",
            "message": "Excited to contribute to robotics projects.",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["full_name"] == "Aarav Mehta"
    assert data["status"] == "Pending"
    assert "email" not in data  # public response avoids extra PII echo


def test_membership_minimal_optional_fields(client):
    res = client.post(
        "/api/membership",
        json={"full_name": "Diya Shah", "email": "diya@example.edu"},
    )
    assert res.status_code == 201
    assert res.json()["status"] == "Pending"


def test_membership_duplicate_submission_is_rejected(client):
    payload = {
        "full_name": "Test Duplicate",
        "email": "duplicate@example.edu",
        "branch_year": "CSE / 2nd Year",
        "interest_area": "AI",
        "message": "Test-only application",
    }
    first = client.post("/api/membership", json=payload)
    second = client.post("/api/membership", json=payload)
    assert first.status_code == 201
    assert second.status_code == 409


def test_membership_search_filter_and_status_history(client, admin_headers, db_session):
    r1 = client.post(
        "/api/membership",
        json={
            "full_name": "Rohan Patel",
            "email": "rohan@indus.edu",
            "branch_year": "ECE 3rd Year",
            "interest_area": "Embedded Systems",
        },
    )
    r2 = client.post(
        "/api/membership",
        json={
            "full_name": "Neha Nair",
            "email": "neha@indus.edu",
            "branch_year": "IT 2nd Year",
            "interest_area": "Web Engineering",
        },
    )
    app1_id = r1.json()["id"]
    app2_id = r2.json()["id"]

    # Approve app1, reject app2
    patch1 = client.patch(
        f"/api/membership/{app1_id}/status",
        headers=admin_headers,
        json={"status": "Approved", "note": "Strong portfolio"},
    )
    assert patch1.status_code == 200
    detail1 = patch1.json()
    assert detail1["status"] == "Approved"
    assert detail1["reviewer_note"] == "Strong portfolio"
    assert len(detail1["status_history"]) == 2
    assert detail1["status_history"][0]["previous_status"] is None
    assert detail1["status_history"][0]["new_status"] == "Pending"
    assert detail1["status_history"][1]["previous_status"] == "Pending"
    assert detail1["status_history"][1]["new_status"] == "Approved"
    assert detail1["status_history"][1]["changed_by_username"] == "clubadmin"

    patch2 = client.patch(
        f"/api/membership/{app2_id}/status",
        headers=admin_headers,
        json={"status": "Rejected", "note": "Duplicate submission"},
    )
    assert patch2.status_code == 200

    # Direct detail retrieval (GET /api/membership/{id}) and 404 check
    get_detail = client.get(f"/api/membership/{app1_id}", headers=admin_headers)
    assert get_detail.status_code == 200
    assert get_detail.json()["email"] == "rohan@indus.edu"
    assert len(get_detail.json()["status_history"]) == 2
    assert client.get("/api/membership/999999", headers=admin_headers).status_code == 404

    # Filter by status
    approved_list = client.get("/api/membership?status=Approved", headers=admin_headers)
    assert approved_list.status_code == 200
    assert approved_list.json()["total"] == 1
    assert approved_list.json()["items"][0]["id"] == app1_id

    # Search by keyword
    search_list = client.get("/api/membership?search=Embedded", headers=admin_headers)
    assert search_list.status_code == 200
    assert search_list.json()["total"] == 1
    assert search_list.json()["items"][0]["full_name"] == "Rohan Patel"

    # Verify cascade delete in DB clears history rows
    db_app = db_session.query(MembershipApplication).filter_by(id=app1_id).first()
    db_session.delete(db_app)
    db_session.commit()
    remaining_history = (
        db_session.query(ApplicationStatusHistory).filter_by(application_id=app1_id).all()
    )
    assert remaining_history == []
