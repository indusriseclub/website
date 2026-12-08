"""Membership application submission and admin review endpoints."""

from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import AdminUser, ApplicationStatusHistory, MembershipApplication
from app.rate_limit import membership_rate_limit
from app.schemas import (
    ApplicationStatus,
    MembershipAdminResponse,
    MembershipCreateRequest,
    MembershipDetailResponse,
    MembershipListResponse,
    MembershipPublicResponse,
    MembershipStatusUpdate,
    StatusHistoryResponse,
)
from app.security import get_current_admin

router = APIRouter(prefix="/api/membership", tags=["Membership"])


@router.post(
    "",
    response_model=MembershipPublicResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(membership_rate_limit)],
)
def submit_membership_application(
    payload: MembershipCreateRequest,
    db: Session = Depends(get_db),
) -> MembershipPublicResponse:
    """Public endpoint to submit a membership application (defaults to Pending)."""
    duplicate_cutoff = datetime.now(timezone.utc) - timedelta(seconds=15)
    duplicate = (
        db.query(MembershipApplication)
        .filter(
            MembershipApplication.email == payload.email,
            MembershipApplication.full_name == payload.full_name,
            MembershipApplication.branch_year == payload.branch_year,
            MembershipApplication.interest_area == payload.interest_area,
            MembershipApplication.message == payload.message,
        )
        .order_by(MembershipApplication.created_at.desc())
        .first()
    )
    if duplicate:
        duplicate_created_at = duplicate.created_at
        if duplicate_created_at.tzinfo is None:
            duplicate_created_at = duplicate_created_at.replace(tzinfo=timezone.utc)
        if duplicate_created_at >= duplicate_cutoff:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This application was already submitted moments ago.",
            )

    application = MembershipApplication(
        full_name=payload.full_name,
        email=payload.email,
        branch_year=payload.branch_year,
        interest_area=payload.interest_area,
        message=payload.message,
        status="Pending",
    )
    db.add(application)
    db.flush()

    initial_history = ApplicationStatusHistory(
        application_id=application.id,
        previous_status=None,
        new_status="Pending",
        note="Application submitted",
        changed_by_id=None,
    )
    db.add(initial_history)
    db.commit()
    db.refresh(application)

    return MembershipPublicResponse.model_validate(application)


@router.get("", response_model=MembershipListResponse)
def list_membership_applications(
    status_filter: Optional[ApplicationStatus] = Query(default=None, alias="status"),
    interest_area: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None, max_length=120),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> MembershipListResponse:
    """Admin-only list, search, and filter of membership applications."""
    query = db.query(MembershipApplication)

    if status_filter:
        query = query.filter(MembershipApplication.status == status_filter)

    if interest_area and interest_area.strip():
        query = query.filter(
            MembershipApplication.interest_area.ilike(f"%{interest_area.strip()}%")
        )

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                MembershipApplication.full_name.ilike(term),
                MembershipApplication.email.ilike(term),
                MembershipApplication.branch_year.ilike(term),
                MembershipApplication.interest_area.ilike(term),
                MembershipApplication.message.ilike(term),
            )
        )

    total = query.count()
    items = (
        query.order_by(MembershipApplication.created_at.desc(), MembershipApplication.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return MembershipListResponse(
        items=[MembershipAdminResponse.model_validate(item) for item in items],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get("/{application_id}", response_model=MembershipDetailResponse)
def get_membership_application(
    application_id: int,
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> MembershipDetailResponse:
    """Admin-only full details and status history for a single application."""
    application = (
        db.query(MembershipApplication)
        .options(
            joinedload(MembershipApplication.status_history).joinedload(
                ApplicationStatusHistory.changed_by
            )
        )
        .filter(MembershipApplication.id == application_id)
        .first()
    )
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Membership application not found.",
        )

    history_items = [
        StatusHistoryResponse(
            id=entry.id,
            previous_status=entry.previous_status,
            new_status=entry.new_status,
            note=entry.note,
            changed_by_id=entry.changed_by_id,
            changed_by_username=entry.changed_by.username if entry.changed_by else None,
            changed_at=entry.changed_at,
        )
        for entry in application.status_history
    ]

    base = MembershipAdminResponse.model_validate(application).model_dump()
    return MembershipDetailResponse(**base, status_history=history_items)


@router.patch("/{application_id}/status", response_model=MembershipDetailResponse)
def update_membership_status(
    application_id: int,
    payload: MembershipStatusUpdate,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> MembershipDetailResponse:
    """Admin-only endpoint to approve, reject, or reset an application's status."""
    application = (
        db.query(MembershipApplication)
        .filter(MembershipApplication.id == application_id)
        .first()
    )
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Membership application not found.",
        )

    previous_status = application.status
    application.status = payload.status
    application.reviewer_note = payload.note
    application.reviewed_by_id = admin.id
    application.reviewed_at = datetime.now(timezone.utc)

    history_entry = ApplicationStatusHistory(
        application_id=application.id,
        previous_status=previous_status,
        new_status=payload.status,
        note=payload.note,
        changed_by_id=admin.id,
    )
    db.add(history_entry)
    db.commit()

    return get_membership_application(application_id=application_id, _admin=admin, db=db)
