"""Events management and public listing endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser, Event
from app.schemas import (
    EventCreateRequest,
    EventListResponse,
    EventResponse,
    EventUpdateRequest,
)
from app.security import get_current_admin, get_optional_admin

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.get("", response_model=EventListResponse)
def list_events(
    category: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None, max_length=120),
    include_unpublished: bool = Query(default=False),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=200),
    admin: Optional[AdminUser] = Depends(get_optional_admin),
    db: Session = Depends(get_db),
) -> EventListResponse:
    """List published events publicly, or include unpublished events for authenticated admins."""
    query = db.query(Event)

    if not admin or not include_unpublished:
        query = query.filter(Event.is_published.is_(True))

    if category and category.strip():
        query = query.filter(Event.category.ilike(f"%{category.strip()}%"))

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Event.title.ilike(term),
                Event.description.ilike(term),
                Event.location.ilike(term),
                Event.category.ilike(term),
                Event.event_date_text.ilike(term),
            )
        )

    total = query.count()
    items = (
        query.order_by(Event.display_order.asc(), Event.id.asc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return EventListResponse(
        items=[EventResponse.model_validate(item) for item in items],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: int,
    admin: Optional[AdminUser] = Depends(get_optional_admin),
    db: Session = Depends(get_db),
) -> EventResponse:
    """Retrieve a single event (unpublished events require admin auth)."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        )

    if not event.is_published and not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        )

    return EventResponse.model_validate(event)


def _ensure_event_uniqueness(
    db: Session,
    title: str,
    event_date_text: Optional[str],
    slug: Optional[str],
    exclude_id: Optional[int] = None,
) -> None:
    title_query = db.query(Event).filter(
        and_(
            Event.title == title,
            Event.event_date_text.is_(None)
            if event_date_text is None
            else Event.event_date_text == event_date_text,
        )
    )
    if exclude_id is not None:
        title_query = title_query.filter(Event.id != exclude_id)
    if title_query.first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with this title and date already exists.",
        )

    if slug:
        slug_query = db.query(Event).filter(Event.slug == slug)
        if exclude_id is not None:
            slug_query = slug_query.filter(Event.id != exclude_id)
        if slug_query.first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An event with this slug already exists.",
            )


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreateRequest,
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> EventResponse:
    """Admin-only endpoint to create a new event."""
    _ensure_event_uniqueness(
        db=db,
        title=payload.title,
        event_date_text=payload.event_date_text,
        slug=payload.slug,
    )

    event = Event(**payload.model_dump())
    db.add(event)
    db.commit()
    db.refresh(event)
    return EventResponse.model_validate(event)


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    payload: EventUpdateRequest,
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> EventResponse:
    """Admin-only endpoint to update or publish/unpublish an event."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    new_title = updates.get("title", event.title)
    new_date_text = updates.get("event_date_text", event.event_date_text)
    new_slug = updates.get("slug", event.slug)

    _ensure_event_uniqueness(
        db=db,
        title=new_title,
        event_date_text=new_date_text,
        slug=new_slug,
        exclude_id=event.id,
    )

    for field, value in updates.items():
        setattr(event, field, value)

    db.commit()
    db.refresh(event)
    return EventResponse.model_validate(event)


@router.delete("/{event_id}")
def delete_event(
    event_id: int,
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Admin-only endpoint to delete an event."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        )

    db.delete(event)
    db.commit()
    return {"detail": "Event deleted", "id": event_id}
