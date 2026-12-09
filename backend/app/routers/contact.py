"""Router for visitor contact messages, general enquiries, queries, and admin triage."""

from datetime import datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser, ContactSubmission, MembershipApplication
from app.rate_limit import membership_rate_limit
from app.schemas import (
    ContactAdminResponse,
    ContactListResponse,
    ContactPublicResponse,
    ContactSubmissionCreate,
    ContactSubmissionStatus,
    ContactSubmissionType,
    ContactUpdateRequest,
)
from app.security import get_current_admin

router = APIRouter(tags=["Contact & Enquiries"])


def _parse_date_bounds(date_from: str | None, date_to: str | None) -> tuple[datetime | None, datetime | None]:
    start_dt = None
    end_dt = None
    try:
        if date_from:
            d = datetime.strptime(date_from.strip(), "%Y-%m-%d").date()
            start_dt = datetime.combine(d, time.min, tzinfo=timezone.utc)
        if date_to:
            d = datetime.strptime(date_to.strip(), "%Y-%m-%d").date()
            end_dt = datetime.combine(d, time.max, tzinfo=timezone.utc)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid date filter format. Expected YYYY-MM-DD.",
        ) from exc
    return start_dt, end_dt


@router.post(
    "/api/contact",
    response_model=ContactPublicResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(membership_rate_limit)],
)
def submit_contact_form(
    payload: ContactSubmissionCreate,
    db: Session = Depends(get_db),
) -> ContactSubmission:
    """Store a visitor contact message, general enquiry, or query in the database."""
    recent_cutoff = datetime.now(timezone.utc) - timedelta(seconds=15)
    recent_dup = (
        db.query(ContactSubmission)
        .filter(
            ContactSubmission.email == payload.email,
            ContactSubmission.submission_type == payload.submission_type,
            ContactSubmission.message == payload.message,
            ContactSubmission.created_at >= recent_cutoff,
        )
        .first()
    )
    if recent_dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A matching enquiry was just submitted. Please wait a moment before resubmitting.",
        )

    record = ContactSubmission(
        submission_type=payload.submission_type,
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        subject=payload.subject,
        message=payload.message,
        status="New",
        is_read=False,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/api/contact", response_model=ContactListResponse)
def list_contact_submissions(
    status_filter: ContactSubmissionStatus | None = Query(default=None, alias="status"),
    submission_type: ContactSubmissionType | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    unread_only: bool = Query(default=False),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> ContactListResponse:
    """List contact and general enquiry submissions for authenticated administrators."""
    query = db.query(ContactSubmission)

    if status_filter:
        query = query.filter(ContactSubmission.status == status_filter)
    if submission_type:
        query = query.filter(ContactSubmission.submission_type == submission_type)
    if unread_only:
        query = query.filter(ContactSubmission.is_read.is_(False))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ContactSubmission.full_name.ilike(pattern),
                ContactSubmission.email.ilike(pattern),
                ContactSubmission.subject.ilike(pattern),
                ContactSubmission.message.ilike(pattern),
            )
        )

    start_dt, end_dt = _parse_date_bounds(date_from, date_to)
    if start_dt is not None:
        query = query.filter(ContactSubmission.created_at >= start_dt)
    if end_dt is not None:
        query = query.filter(ContactSubmission.created_at <= end_dt)

    total = query.count()
    unread_count = (
        db.query(func.count(ContactSubmission.id))
        .filter(ContactSubmission.is_read.is_(False))
        .scalar()
        or 0
    )
    items = (
        query.order_by(ContactSubmission.created_at.desc(), ContactSubmission.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return ContactListResponse(
        items=items,
        total=total,
        skip=skip,
        limit=limit,
        unread_count=unread_count,
    )


@router.get("/api/contact/stats")
def get_contact_stats(
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> dict:
    """Return real database counts for contact submissions, enquiries, and queries."""
    rows = db.query(ContactSubmission).all()
    by_status = {"New": 0, "Pending": 0, "Reviewed": 0, "Resolved": 0, "Rejected": 0}
    by_type: dict[str, int] = {}
    unread = 0
    for row in rows:
        by_status[row.status] = by_status.get(row.status, 0) + 1
        by_type[row.submission_type] = by_type.get(row.submission_type, 0) + 1
        if not row.is_read:
            unread += 1

    return {
        "total": len(rows),
        "unread": unread,
        "new": by_status.get("New", 0),
        "pending": by_status.get("Pending", 0),
        "reviewed": by_status.get("Reviewed", 0),
        "resolved": by_status.get("Resolved", 0),
        "rejected": by_status.get("Rejected", 0),
        "by_type": by_type,
    }


@router.get("/api/contact/{submission_id}", response_model=ContactAdminResponse)
def get_contact_submission(
    submission_id: int,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> ContactSubmission:
    """Retrieve a single contact submission for review."""
    record = db.query(ContactSubmission).filter(ContactSubmission.id == submission_id).first()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found.")
    return record


@router.patch("/api/contact/{submission_id}", response_model=ContactAdminResponse)
def update_contact_submission(
    submission_id: int,
    payload: ContactUpdateRequest,
    db: Session = Depends(get_db),
    current_admin: AdminUser = Depends(get_current_admin),
) -> ContactSubmission:
    """Update status, read state, or internal note of a contact submission."""
    record = db.query(ContactSubmission).filter(ContactSubmission.id == submission_id).first()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found.")

    if payload.status is not None:
        record.status = payload.status
        record.is_read = True
        record.reviewed_by_id = current_admin.id
        record.reviewed_at = datetime.now(timezone.utc)
    if payload.is_read is not None:
        record.is_read = payload.is_read
    if payload.admin_note is not None:
        cleaned = payload.admin_note.strip()
        record.admin_note = cleaned or None

    db.commit()
    db.refresh(record)
    return record


@router.delete("/api/contact/{submission_id}")
def delete_contact_submission(
    submission_id: int,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> dict:
    """Delete a contact submission permanently (admin only)."""
    record = db.query(ContactSubmission).filter(ContactSubmission.id == submission_id).first()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found.")
    db.delete(record)
    db.commit()
    return {"detail": "Submission deleted successfully.", "id": submission_id}


@router.delete("/api/membership/{application_id}")
def delete_membership_application(
    application_id: int,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> dict:
    """Delete a membership application permanently (admin only)."""
    app_row = (
        db.query(MembershipApplication)
        .filter(MembershipApplication.id == application_id)
        .first()
    )
    if app_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Membership application not found.",
        )
    db.delete(app_row)
    db.commit()
    return {"detail": "Membership application deleted successfully.", "id": application_id}
