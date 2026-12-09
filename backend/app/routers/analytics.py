"""Admin analytics overview endpoint backed by real SQLite data."""

from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser, Event, MembershipApplication, TeamMember
from app.schemas import AnalyticsOverviewResponse, MonthlyTrendItem, TeamYearCount
from app.security import get_current_admin

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def get_analytics_overview(
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AnalyticsOverviewResponse:
    """Compute real-time analytics directly from SQLite records."""
    app_stats = db.query(
        func.count(MembershipApplication.id),
        func.coalesce(
            func.sum(case((MembershipApplication.status == "Pending", 1), else_=0)), 0
        ),
        func.coalesce(
            func.sum(case((MembershipApplication.status == "Approved", 1), else_=0)), 0
        ),
        func.coalesce(
            func.sum(case((MembershipApplication.status == "Rejected", 1), else_=0)), 0
        ),
    ).one()

    total_applications = int(app_stats[0] or 0)
    pending_applications = int(app_stats[1] or 0)
    approved_applications = int(app_stats[2] or 0)
    rejected_applications = int(app_stats[3] or 0)

    # Compute monthly trends from actual application timestamps
    rows = (
        db.query(MembershipApplication.created_at, MembershipApplication.status)
        .order_by(MembershipApplication.created_at.asc())
        .all()
    )
    monthly_buckets: dict[str, dict[str, int]] = defaultdict(
        lambda: {"total": 0, "pending": 0, "approved": 0, "rejected": 0}
    )
    for created_at, app_status in rows:
        if created_at is None:
            continue
        month_key = created_at.strftime("%Y-%m")
        monthly_buckets[month_key]["total"] += 1
        if app_status == "Pending":
            monthly_buckets[month_key]["pending"] += 1
        elif app_status == "Approved":
            monthly_buckets[month_key]["approved"] += 1
        elif app_status == "Rejected":
            monthly_buckets[month_key]["rejected"] += 1

    monthly_trends = [
        MonthlyTrendItem(month=month, **counts)
        for month, counts in sorted(monthly_buckets.items())
    ]

    event_stats = db.query(
        func.count(Event.id),
        func.coalesce(func.sum(case((Event.is_published.is_(True), 1), else_=0)), 0),
    ).one()
    total_events = int(event_stats[0] or 0)
    published_events = int(event_stats[1] or 0)
    draft_events = total_events - published_events

    team_stats = db.query(
        func.count(TeamMember.id),
        func.coalesce(func.sum(case((TeamMember.is_active.is_(True), 1), else_=0)), 0),
    ).one()
    total_team_members = int(team_stats[0] or 0)
    active_team_members = int(team_stats[1] or 0)
    inactive_team_members = total_team_members - active_team_members

    team_year_rows = (
        db.query(
            TeamMember.team_year,
            func.count(TeamMember.id),
            func.coalesce(
                func.sum(case((TeamMember.is_active.is_(True), 1), else_=0)), 0
            ),
        )
        .group_by(TeamMember.team_year)
        .order_by(TeamMember.team_year.desc())
        .all()
    )
    team_by_year = [
        TeamYearCount(
            team_year=int(year),
            total=int(total_count or 0),
            active=int(active_count or 0),
        )
        for year, total_count, active_count in team_year_rows
    ]

    return AnalyticsOverviewResponse(
        total_applications=total_applications,
        pending_applications=pending_applications,
        approved_applications=approved_applications,
        rejected_applications=rejected_applications,
        monthly_trends=monthly_trends,
        total_events=total_events,
        published_events=published_events,
        draft_events=draft_events,
        total_team_members=total_team_members,
        active_team_members=active_team_members,
        inactive_team_members=inactive_team_members,
        team_by_year=team_by_year,
    )
