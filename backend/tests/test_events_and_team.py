"""Tests for events CRUD/publishing and team member management & privacy rules."""


def test_events_lifecycle_and_public_visibility(client, admin_headers):
    # Create draft event (unpublished)
    draft_res = client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "title": "Spring Buildathon",
            "event_date_text": "March 2026 (Tentative)",
            "location": None,
            "category": "Hackathon",
            "is_published": False,
        },
    )
    assert draft_res.status_code == 201
    draft_id = draft_res.json()["id"]
    assert draft_res.json()["event_date_text"] == "March 2026 (Tentative)"
    assert draft_res.json()["location"] is None

    # Public cannot see draft event
    pub_list = client.get("/api/events")
    assert pub_list.status_code == 200
    assert pub_list.json()["total"] == 0
    assert client.get(f"/api/events/{draft_id}").status_code == 404

    # Admin can see draft event when include_unpublished=true
    adm_list = client.get("/api/events?include_unpublished=true", headers=admin_headers)
    assert adm_list.status_code == 200
    assert adm_list.json()["total"] == 1

    # Duplicate event conflict
    dup = client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "title": "Spring Buildathon",
            "event_date_text": "March 2026 (Tentative)",
            "is_published": True,
        },
    )
    assert dup.status_code == 409

    # Publish & edit event
    upd = client.put(
        f"/api/events/{draft_id}",
        headers=admin_headers,
        json={"is_published": True, "location": "Main Auditorium"},
    )
    assert upd.status_code == 200
    assert upd.json()["is_published"] is True
    assert upd.json()["location"] == "Main Auditorium"

    # Now public sees it
    pub_single = client.get(f"/api/events/{draft_id}")
    assert pub_single.status_code == 200
    assert pub_single.json()["title"] == "Spring Buildathon"

    # Delete event
    del_res = client.delete(f"/api/events/{draft_id}", headers=admin_headers)
    assert del_res.status_code == 200
    assert client.get(f"/api/events/{draft_id}", headers=admin_headers).status_code == 404


def test_team_management_and_2026_public_contact_policy(client, admin_headers):
    # Create 2026 member with phone & email
    m2026 = client.post(
        "/api/team",
        headers=admin_headers,
        json={
            "full_name": "Kavya Rao",
            "role": "President",
            "team_year": 2026,
            "email": "kavya@indusrise.org",
            "phone": "+91-9876543210",
            "is_active": True,
        },
    )
    assert m2026.status_code == 201
    m2026_id = m2026.json()["id"]

    # Create 2025 member with phone & email
    m2025 = client.post(
        "/api/team",
        headers=admin_headers,
        json={
            "full_name": "Arjun Verma",
            "role": "Former Lead",
            "team_year": 2025,
            "email": "arjun.private@example.com",
            "phone": "+91-9999999999",
            "is_active": True,
        },
    )
    assert m2025.status_code == 201
    m2025_id = m2025.json()["id"]

    # Public API masks all private phone/email contacts
    pub_team = client.get("/api/team").json()
    assert pub_team["total"] == 2
    by_id = {item["id"]: item for item in pub_team["items"]}
    assert by_id[m2026_id]["email"] is None
    assert by_id[m2026_id]["phone"] is None
    assert by_id[m2025_id]["email"] is None
    assert by_id[m2025_id]["phone"] is None

    # Admin API sees all details
    adm_2025 = client.get(f"/api/team/{m2025_id}", headers=admin_headers).json()
    assert adm_2025["email"] == "arjun.private@example.com"
    assert adm_2025["phone"] == "+91-9999999999"

    # Edit role and year
    edit_res = client.put(
        f"/api/team/{m2026_id}",
        headers=admin_headers,
        json={"role": "Chairperson"},
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["role"] == "Chairperson"

    # Deactivate via DELETE (soft deactivation)
    deact = client.delete(f"/api/team/{m2025_id}", headers=admin_headers)
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False

    # Public no longer sees deactivated member
    assert client.get(f"/api/team/{m2025_id}").status_code == 404
    assert client.get("/api/team").json()["total"] == 1

    # Admin sees deactivated member when include_inactive=true
    adm_all = client.get("/api/team?include_inactive=true", headers=admin_headers).json()
    assert adm_all["total"] == 2

    # Permanent delete works
    perm = client.delete(f"/api/team/{m2025_id}?permanent=true", headers=admin_headers)
    assert perm.status_code == 200
    assert client.get(f"/api/team/{m2025_id}", headers=admin_headers).status_code == 404
