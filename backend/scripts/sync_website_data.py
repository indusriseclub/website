"""Idempotent sync script to preserve existing DB rows, add 2024 Core Team, and enrich verified portraits/LinkedIn URLs."""

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import SessionLocal, init_db
from app.models import TeamMember

TEAM_2024_MEMBERS = [
    ("Piyush Nayak", "President"),
    ("Shital Kashyap", "Vice President"),
    ("Gaurav Dubey", "Business Analytic"),
    ("Ashutosh Chourasiya", "Marketing Team"),
    ("Arjun Aggarwal", "Finance Team"),
    ("Aditya Tomar", "Research Team"),
    ("Vivek Thapa", "Technical Team"),
    ("MD Ziya", "Social Media Team"),
    ("Vanshika Singhwal", "Executive Team"),
    ("Diksha", "Executive Team"),
    ("Anchal Tiwari", "PR & Outreach"),
    ("Alok", "PR & Outreach"),
]

# Match by full_name prefix/lowercase to enrich existing 2026 rows without altering existing PII.
ENRICHMENT_2026 = {
    "akshit panwar": {
        "avatar_url": "images/team/akshit-panwar.png",
        "linkedin_url": "https://www.linkedin.com/in/akshit-panwar-204128381?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    },
    "divyansh sharma": {
        "avatar_url": "images/team/divyansh-sharma.png",
        "linkedin_url": "https://www.linkedin.com/in/divyansh-sharma-69717821a/",
    },
    "dwij jalali": {
        "avatar_url": "images/team/dwij-jalali.png",
        "linkedin_url": "https://www.linkedin.com/in/dwij-jalali-99a6a12a2?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
    },
    "saina das adhikari": {
        "avatar_url": "images/team/saina-das-adhikari.png",
    },
    "manish yadav": {
        "avatar_url": "images/team/manish-yadav.png",
        "linkedin_url": "https://www.linkedin.com/in/manish-yadav-704a72368?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    },
    "shrishti": {
        "avatar_url": "images/team/shrishti.png",
        "linkedin_url": "https://www.linkedin.com/in/shrishti-b74465380?utm_source=share&utm_campaign=share_via&utm_content=profile&utm_medium=android_app",
    },
    "satyapriya sinha": {
        "avatar_url": "images/team/satyapriya-sinha.png",
        "linkedin_url": "https://www.linkedin.com/in/satyapriya-sinha-00686b386/",
    },
    "harshita": {
        "avatar_url": "images/team/harshita.png",
        "linkedin_url": "https://www.linkedin.com/in/harshita-b0258a381?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    },
    "vivan mittal": {
        "avatar_url": "images/team/vivan-mittal.png",
        "linkedin_url": "https://www.linkedin.com/in/cyberfocus2410",
    },
    "saksham beniwal": {
        "avatar_url": "images/team/saksham-beniwal.png",
        "linkedin_url": "https://www.linkedin.com/in/saksham-beniwal-65a057368",
    },
    "manasvi chugh": {
        "avatar_url": "images/team/manasvi-chugh.png",
        "linkedin_url": "https://www.linkedin.com/in/manasvi-chugh-5b0729364/",
    },
    "riya arora": {
        "avatar_url": "images/team/riya-arora.png",
        "linkedin_url": "https://www.linkedin.com/in/riya-arora-a84112381",
    },
    "akshay kumar": {
        "avatar_url": "images/team/akshay-kumar.png",
        "linkedin_url": "https://www.linkedin.com/in/akshay-kumar-2472b6381/",
    },
    "yashika": {
        "avatar_url": "images/team/yashika-titoria.png",
    },
}


def sync_website_data() -> dict[str, int]:
    """Create any missing tables, insert 2024 Core Team safely, and enrich 2026 portraits/LinkedIn."""
    init_db()
    db = SessionLocal()
    added_2024 = 0
    enriched_2026 = 0
    try:
        for idx, (full_name, role) in enumerate(TEAM_2024_MEMBERS, start=1):
            exists = (
                db.query(TeamMember)
                .filter(
                    TeamMember.full_name == full_name,
                    TeamMember.team_year == 2024,
                )
                .first()
            )
            if exists is None:
                db.add(
                    TeamMember(
                        full_name=full_name,
                        role=role,
                        team_year=2024,
                        is_active=True,
                        display_order=idx,
                    )
                )
                added_2024 += 1

        members_2026 = db.query(TeamMember).filter(TeamMember.team_year == 2026).all()
        for member in members_2026:
            key = member.full_name.strip().lower()
            meta = ENRICHMENT_2026.get(key)
            if not meta and " " in key:
                meta = ENRICHMENT_2026.get(key.split(" ")[0])
            if not meta:
                continue
            changed = False
            if meta.get("avatar_url") and not member.avatar_url:
                member.avatar_url = meta["avatar_url"]
                changed = True
            if meta.get("linkedin_url") and not member.linkedin_url:
                member.linkedin_url = meta["linkedin_url"]
                changed = True
            if changed:
                enriched_2026 += 1

        db.commit()
        return {"added_2024": added_2024, "enriched_2026": enriched_2026}
    finally:
        db.close()


if __name__ == "__main__":
    summary = sync_website_data()
    print(f"Sync complete: {summary}")
