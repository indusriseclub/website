"""Router for per-event multi-photo gallery management and public retrieval."""

from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.image_storage import (
    ImageStorageConfigurationError,
    ImageStorageError,
    delete_event_image,
    store_event_image,
)
from app.models import AdminUser, Event, EventPhoto
from app.schemas import EventPhotoListResponse, EventPhotoResponse
from app.security import get_current_admin, get_optional_admin

router = APIRouter(prefix="/api/events", tags=["Event Gallery Photos"])

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
UPLOADS_EVENTS_DIR = BACKEND_DIR / "uploads" / "events"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_ASPECTS = {"16/10", "4/5", "4/3", "1/1", "3/4"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def _validate_image_signature(extension: str, content: bytes) -> bool:
    if extension in {".jpg", ".jpeg"}:
        return content.startswith(b"\xff\xd8\xff")
    if extension == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if extension == ".gif":
        return content.startswith((b"GIF87a", b"GIF89a"))
    if extension == ".webp":
        return content.startswith(b"RIFF") and content[8:12] == b"WEBP"
    return False


async def _read_image_upload(file: UploadFile) -> tuple[str, bytes]:
    extension = Path(file.filename or "").suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Unsupported image format. Allowed: jpg, jpeg, png, webp, gif.",
        )

    content_types = {
        ".jpg": {"image/jpeg"},
        ".jpeg": {"image/jpeg"},
        ".png": {"image/png"},
        ".webp": {"image/webp"},
        ".gif": {"image/gif"},
    }
    if file.content_type and file.content_type not in content_types[extension]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The uploaded content type does not match its image format.",
        )

    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Uploaded image exceeds the 10 MB size limit.",
        )
    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded image file is empty.",
        )
    if not _validate_image_signature(extension, content):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded file content is not a supported image format.",
        )
    return extension, content


def _clean_image_url(image_url: str | None) -> str | None:
    if not image_url or not image_url.strip():
        return None
    candidate = image_url.strip()
    if not (
        candidate.startswith(("http://", "https://", "/"))
        or candidate.startswith("images/")
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Image URL must be an http(s) URL or local relative path.",
        )
    return candidate[:500]


def _store_upload(event_id: int, extension: str, content: bytes) -> str:
    try:
        return store_event_image(
            content,
            event_id=event_id,
            extension=extension,
            uploads_events_dir=UPLOADS_EVENTS_DIR,
            settings=get_settings(),
        )
    except ImageStorageConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except ImageStorageError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


def _cleanup_failed_upload(image_url: str, original_error: SQLAlchemyError) -> None:
    try:
        delete_event_image(
            image_url,
            uploads_events_dir=UPLOADS_EVENTS_DIR,
            settings=get_settings(),
        )
    except ImageStorageError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Photo metadata could not be saved and uploaded-image cleanup failed.",
        ) from original_error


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
        extension, content = await _read_image_upload(file)
        resolved_url = _store_upload(event_id, extension, content)
    else:
        resolved_url = _clean_image_url(image_url)
        if resolved_url is None:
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
    try:
        db.add(photo)
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        if file is not None and resolved_url is not None:
            _cleanup_failed_upload(resolved_url, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Photo metadata could not be saved.",
        ) from exc
    db.refresh(photo)
    return photo


@router.put(
    "/{event_id}/photos/{photo_id}",
    response_model=EventPhotoResponse,
)
async def replace_event_photo(
    event_id: int,
    photo_id: int,
    file: UploadFile | None = File(default=None),
    image_url: str | None = Form(default=None),
    caption: str | None = Form(default=None),
    aspect_ratio: str | None = Form(default=None),
    display_order: int | None = Form(default=None),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> EventPhoto:
    """Replace an event photo or update its metadata (admin only)."""
    photo = (
        db.query(EventPhoto)
        .filter(EventPhoto.id == photo_id, EventPhoto.event_id == event_id)
        .first()
    )
    if photo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event photo not found.")

    if file is not None and image_url and image_url.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide either an uploaded image file or image_url, not both.",
        )

    original_url = photo.image_url
    replacement_url: str | None = None
    if file is not None and file.filename:
        extension, content = await _read_image_upload(file)
        replacement_url = _store_upload(event_id, extension, content)
        photo.image_url = replacement_url
    elif image_url is not None:
        replacement_url = _clean_image_url(image_url)
        if replacement_url is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Image URL cannot be empty.",
            )
        photo.image_url = replacement_url

    if caption is not None:
        photo.caption = caption.strip()[:255] or None
    if aspect_ratio is not None:
        photo.aspect_ratio = (
            aspect_ratio.strip()
            if aspect_ratio.strip() in ALLOWED_ASPECTS
            else "16/10"
        )
    if display_order is not None:
        photo.display_order = display_order

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        if replacement_url is not None and replacement_url != original_url:
            _cleanup_failed_upload(replacement_url, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Photo metadata could not be updated.",
        ) from exc
    db.refresh(photo)

    if replacement_url is not None and replacement_url != original_url:
        try:
            delete_event_image(
                original_url,
                uploads_events_dir=UPLOADS_EVENTS_DIR,
                settings=get_settings(),
            )
        except ImageStorageConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Photo was replaced, but the previous image could not be cleaned up.",
            ) from exc
        except ImageStorageError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Photo was replaced, but the previous image could not be cleaned up.",
            ) from exc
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

    image_url = photo.image_url or ""
    db.delete(photo)
    db.commit()

    try:
        delete_event_image(
            image_url,
            uploads_events_dir=UPLOADS_EVENTS_DIR,
            settings=get_settings(),
        )
    except ImageStorageConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Photo metadata was deleted, but image cleanup is not configured.",
        ) from exc
    except ImageStorageError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Photo metadata was deleted, but image cleanup failed.",
        ) from exc

    return {"detail": "Event photo deleted successfully.", "id": photo_id}
