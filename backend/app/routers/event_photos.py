"""Router for per-event multi-photo gallery management and public retrieval."""

from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser, Event, EventPhoto
from app.schemas import EventPhotoListResponse, EventPhotoResponse
from app.security import get_current_admin, get_optional_admin

router = APIRouter(prefix="/api/events", tags=["Event Gallery Photos"])

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
UPLOADS_EVENTS_DIR = BACKEND_DIR / "uploads" / "events"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_ASPECTS = {"16/10", "4/5", "4/3", "1/1", "3/4"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


@router.get("/{event_id}/photos", response_model=EventPhotoListResponse)
def list_event_photos(
    event_id: int,
    db: Session = Depends(get_db),
    current_admin: AdminUser | None = Depends(get_optional_admin),
) -> EventPhotoListResponse:
    """Fetch isolated gallery photos for a specific event."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if event is None or (not event.is_published and current_admin is None):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")

    items = (
        db.query(EventPhoto)
        .filter(EventPhoto.event_id == event_id)
        .order_by(EventPhoto.display_order.asc(), EventPhoto.id.asc())
        .all()
    )
    return EventPhotoListResponse(items=items, total=len(items))


@router.post(
    "/{event_id}/photos",
    response_model=EventPhotoResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_event_photo(
    event_id: int,
    file: UploadFile | None = File(default=None),
    image_url: str | None = Form(default=None),
    caption: str | None = Form(default=None),
    aspect_ratio: str = Form(default="16/10"),
    display_order: int = Form(default=0),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> EventPhoto:
    """Upload a photo file or register an image URL for a specific event (admin only)."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")

    safe_aspect = aspect_ratio.strip() if aspect_ratio and aspect_ratio.strip() in ALLOWED_ASPECTS else "16/10"
    clean_caption = caption.strip()[:255] if caption and caption.strip() else None

    resolved_url: str | None = None
    if file is not None and file.filename:
        ext = Path(file.filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Unsupported image format. Allowed: jpg, jpeg, png, webp, gif.",
            )
        content = await file.read()
        if not content:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Uploaded image file is empty.",
            )
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Uploaded image exceeds the 10 MB size limit.",
            )
        target_dir = UPLOADS_EVENTS_DIR / str(event_id)
        target_dir.mkdir(parents=True, exist_ok=True)
        filename = f"{uuid4().hex}{ext}"
        (target_dir / filename).write_bytes(content)
        resolved_url = f"/uploads/events/{event_id}/{filename}"
    elif image_url and image_url.strip():
        candidate = image_url.strip()
        if not (candidate.startswith("http://") or candidate.startswith("https://") or candidate.startswith("/") or candidate.startswith("images/")):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Image URL must be an http(s) URL or local relative path.",
            )
        resolved_url = candidate[:500]
    else:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide either an uploaded image file or image_url.",
        )

    photo = EventPhoto(
        event_id=event_id,
        image_url=resolved_url,
        caption=clean_caption,
        aspect_ratio=safe_aspect,
        display_order=display_order,
    )
    db.add(photo)
    db.commit()
    db.refresh(photo)
    return photo


@router.delete("/{event_id}/photos/{photo_id}")
def delete_event_photo(
    event_id: int,
    photo_id: int,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> dict:
    """Remove a photo from a specific event's gallery (admin only)."""
    photo = (
        db.query(EventPhoto)
        .filter(EventPhoto.id == photo_id, EventPhoto.event_id == event_id)
        .first()
    )
    if photo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event photo not found.")

    url = photo.image_url or ""
    db.delete(photo)
    db.commit()

    if url.startswith("/uploads/events/"):
        rel = url.removeprefix("/uploads/events/")
        candidate_file = (UPLOADS_EVENTS_DIR / rel).resolve()
        try:
            if candidate_file.is_file() and candidate_file.is_relative_to(UPLOADS_EVENTS_DIR.resolve()):
                candidate_file.unlink()
        except OSError:
            pass

    return {"detail": "Event photo deleted successfully.", "id": photo_id}
