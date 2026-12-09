"""Team member management and public listing endpoints."""

from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser, TeamMember
from app.schemas import (
    TeamMemberAdminListResponse,
    TeamMemberAdminResponse,
    TeamMemberCreateRequest,
    TeamMemberListResponse,
    TeamMemberPublicResponse,
    TeamMemberUpdateRequest,
)
from app.security import get_current_admin, get_optional_admin

router = APIRouter(prefix="/api/team", tags=["Team"])

def _to_public_team_member(member: TeamMember) -> TeamMemberPublicResponse:
    """Return a public-safe team record without private contact details."""
    return TeamMemberPublicResponse(
        id=member.id,
        full_name=member.full_name,
        role=member.role,
        team_year=member.team_year,
        department=member.department,
        email=None,
        phone=None,
        bio=member.bio,
        avatar_url=member.avatar_url,
        linkedin_url=member.linkedin_url,
        github_url=member.github_url,
        is_active=member.is_active,
        display_order=member.display_order,
    )


@router.get("", response_model=Union[TeamMemberAdminListResponse, TeamMemberListResponse])
def list_team_members(
    team_year: Optional[int] = Query(default=None, ge=2000, le=2100),
    role: Optional[str] = Query(default=None, max_length=120),
    search: Optional[str] = Query(default=None, max_length=120),
    include_inactive: bool = Query(default=False),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=200),
    admin: Optional[AdminUser] = Depends(get_optional_admin),
    db: Session = Depends(get_db),
):
    """List active team members publicly (2026 contacts only), or full records for admins."""
    query = db.query(TeamMember)

    if not admin or not include_inactive:
        query = query.filter(TeamMember.is_active.is_(True))

    if team_year is not None:
        query = query.filter(TeamMember.team_year == team_year)

    if role and role.strip():
        query = query.filter(TeamMember.role.ilike(f"%{role.strip()}%"))

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                TeamMember.full_name.ilike(term),
                TeamMember.role.ilike(term),
                TeamMember.department.ilike(term),
            )
        )

    total = query.count()
    items = (
        query.order_by(
            TeamMember.team_year.desc(),
            TeamMember.display_order.asc(),
            TeamMember.id.asc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )

    if admin:
        return TeamMemberAdminListResponse(
            items=[TeamMemberAdminResponse.model_validate(item) for item in items],
            total=total,
            skip=skip,
            limit=limit,
        )

    return TeamMemberListResponse(
        items=[_to_public_team_member(item) for item in items],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/{member_id}",
    response_model=Union[TeamMemberAdminResponse, TeamMemberPublicResponse],
)
def get_team_member(
    member_id: int,
    admin: Optional[AdminUser] = Depends(get_optional_admin),
    db: Session = Depends(get_db),
):
    """Retrieve a single team member."""
    member = db.query(TeamMember).filter(TeamMember.id == member_id).first()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team member not found.",
        )

    if not member.is_active and not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team member not found.",
        )

    if admin:
        return TeamMemberAdminResponse.model_validate(member)
    return _to_public_team_member(member)


def _ensure_team_uniqueness(
    db: Session,
    full_name: str,
    team_year: int,
    role: str,
    exclude_id: Optional[int] = None,
) -> None:
    query = db.query(TeamMember).filter(
        and_(
            TeamMember.full_name == full_name,
            TeamMember.team_year == team_year,
            TeamMember.role == role,
        )
    )
    if exclude_id is not None:
        query = query.filter(TeamMember.id != exclude_id)
    if query.first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A team member with this name, role, and year already exists.",
        )


@router.post(
    "",
    response_model=TeamMemberAdminResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_team_member(
    payload: TeamMemberCreateRequest,
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> TeamMemberAdminResponse:
    """Admin-only endpoint to add a new team member."""
    _ensure_team_uniqueness(
        db=db,
        full_name=payload.full_name,
        team_year=payload.team_year,
        role=payload.role,
    )

    member = TeamMember(**payload.model_dump())
    db.add(member)
    db.commit()
    db.refresh(member)
    return TeamMemberAdminResponse.model_validate(member)


@router.put("/{member_id}", response_model=TeamMemberAdminResponse)
def update_team_member(
    member_id: int,
    payload: TeamMemberUpdateRequest,
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> TeamMemberAdminResponse:
    """Admin-only endpoint to edit a team member's details, role, year, or active state."""
    member = db.query(TeamMember).filter(TeamMember.id == member_id).first()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team member not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    new_name = updates.get("full_name", member.full_name)
    new_year = updates.get("team_year", member.team_year)
    new_role = updates.get("role", member.role)

    _ensure_team_uniqueness(
        db=db,
        full_name=new_name,
        team_year=new_year,
        role=new_role,
        exclude_id=member.id,
    )

    for field, value in updates.items():
        setattr(member, field, value)

    db.commit()
    db.refresh(member)
    return TeamMemberAdminResponse.model_validate(member)


@router.delete("/{member_id}")
def delete_or_deactivate_team_member(
    member_id: int,
    permanent: bool = Query(default=False),
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Admin-only endpoint to deactivate a team member (or permanently delete if permanent=true)."""
    member = db.query(TeamMember).filter(TeamMember.id == member_id).first()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team member not found.",
        )

    if permanent:
        db.delete(member)
        db.commit()
        return {"detail": "Team member permanently deleted", "id": member_id}

    member.is_active = False
    db.commit()
    return {
        "detail": "Team member deactivated",
        "id": member_id,
        "is_active": False,
    }
