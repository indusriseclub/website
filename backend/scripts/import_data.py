"""Idempotent data import script for I.N.D.U.S RISE events and team members.

Reads from an external JSON data export (never touches frontend HTML files),
preserves null values and free-text event dates, and prevents duplicate inserts.
"""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, Optional

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import and_  # noqa: E402
from sqlalchemy.engine import make_url  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.database import SessionLocal, init_db  # noqa: E402
from app.models import Event, TeamMember  # noqa: E402

DEFAULT_EXPORT_PATH = BACKEND_DIR / "data" / "export.json"


def _clean_nullable_str(value: Any) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    return text if text else None


def import_export_payload(
    db: Session,
    payload: Dict[str, Any],
    dry_run: bool = False,
) -> Dict[str, Any]:
    """Import events and team_members idempotently without inventing or duplicating data."""
    events_input = payload.get("events") or []
    team_input = payload.get("team_members") or []

    if not isinstance(events_input, list) or not isinstance(team_input, list):
        raise ValueError("'events' and 'team_members' must be JSON arrays.")

    summary = {
        "events_inserted": 0,
        "events_skipped": 0,
        "team_inserted": 0,
        "team_skipped": 0,
        "team_by_year_in_export": {},
    }

    for idx, raw_event in enumerate(events_input):
        if not isinstance(raw_event, dict):
            raise ValueError(f"Event at index {idx} must be a JSON object.")

        title = _clean_nullable_str(raw_event.get("title"))
        if not title:
            raise ValueError(f"Event at index {idx} is missing a required 'title'.")

        event_date_text = _clean_nullable_str(raw_event.get("event_date_text"))
        slug = _clean_nullable_str(raw_event.get("slug"))

        existing_event = (
            db.query(Event)
            .filter(
                and_(
                    Event.title == title,
                    Event.event_date_text.is_(None)
                    if event_date_text is None
                    else Event.event_date_text == event_date_text,
                )
            )
            .first()
        )
        if not existing_event and slug:
            existing_event = db.query(Event).filter(Event.slug == slug).first()

        if existing_event:
            summary["events_skipped"] += 1
            continue

        event = Event(
            title=title,
            slug=slug,
            description=_clean_nullable_str(raw_event.get("description")),
            event_date_text=event_date_text,
            location=_clean_nullable_str(raw_event.get("location")),
            category=_clean_nullable_str(raw_event.get("category")),
            image_url=_clean_nullable_str(raw_event.get("image_url")),
            registration_url=_clean_nullable_str(raw_event.get("registration_url")),
            is_published=bool(raw_event.get("is_published", True)),
            display_order=int(raw_event.get("display_order", idx)),
        )
        if not dry_run:
            db.add(event)
            db.flush()
        summary["events_inserted"] += 1

    for idx, raw_member in enumerate(team_input):
        if not isinstance(raw_member, dict):
            raise ValueError(f"Team member at index {idx} must be a JSON object.")

        full_name = _clean_nullable_str(raw_member.get("full_name"))
        role = _clean_nullable_str(raw_member.get("role"))
        raw_year = raw_member.get("team_year")

        if not full_name or not role or raw_year is None:
            raise ValueError(
                f"Team member at index {idx} requires 'full_name', 'role', and 'team_year'."
            )

        team_year = int(raw_year)
        summary["team_by_year_in_export"][team_year] = (
            summary["team_by_year_in_export"].get(team_year, 0) + 1
        )

        existing_member = (
            db.query(TeamMember)
            .filter(
                and_(
                    TeamMember.full_name == full_name,
                    TeamMember.team_year == team_year,
                    TeamMember.role == role,
                )
            )
            .first()
        )
        if existing_member:
            summary["team_skipped"] += 1
            continue

        member = TeamMember(
            full_name=full_name,
            role=role,
            team_year=team_year,
            department=_clean_nullable_str(raw_member.get("department")),
            email=_clean_nullable_str(raw_member.get("email")),
            phone=_clean_nullable_str(raw_member.get("phone")),
            bio=_clean_nullable_str(raw_member.get("bio")),
            avatar_url=_clean_nullable_str(raw_member.get("avatar_url")),
            linkedin_url=_clean_nullable_str(raw_member.get("linkedin_url")),
            github_url=_clean_nullable_str(raw_member.get("github_url")),
            is_active=bool(raw_member.get("is_active", True)),
            display_order=int(raw_member.get("display_order", idx)),
        )
        if not dry_run:
            db.add(member)
            db.flush()
        summary["team_inserted"] += 1

    if dry_run:
        db.rollback()
    else:
        db.commit()

    return summary


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Import events and team members from a separate JSON data export."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_EXPORT_PATH,
        help=f"Path to JSON data export (default: {DEFAULT_EXPORT_PATH})",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and report counts without writing to SQLite.",
    )
    args = parser.parse_args()

    if not args.input.exists():
        print(
            f"Data export file not found: {args.input}\n"
            "Provide a separate JSON export matching backend/data/export.example.json "
            "containing the 8 events, 19 team members (2026), and 8 team members (2025).",
            file=sys.stderr,
        )
        return 1

    if make_url(get_settings().DATABASE_URL).get_backend_name() != "sqlite":
        print(
            "The JSON importer is restricted to local SQLite; use the reviewed migration workflow for PostgreSQL.",
            file=sys.stderr,
        )
        return 1

    with args.input.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)

    init_db()
    db = SessionLocal()
    try:
        summary = import_export_payload(db=db, payload=payload, dry_run=args.dry_run)
        mode = "DRY RUN" if args.dry_run else "IMPORT COMPLETE"
        print(f"[{mode}]")
        print(f"  Events inserted: {summary['events_inserted']}, skipped (existing): {summary['events_skipped']}")
        print(f"  Team inserted:   {summary['team_inserted']}, skipped (existing): {summary['team_skipped']}")
        print(f"  Export team counts by year: {summary['team_by_year_in_export']}")
        return 0
    except Exception as exc:
        db.rollback()
        print(f"Import failed ({type(exc).__name__}).", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
