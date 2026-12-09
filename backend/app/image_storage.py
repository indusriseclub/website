"""Local and Cloudinary storage for event gallery images."""

from pathlib import Path
import re
from typing import Any
from urllib.parse import urlsplit
from uuid import uuid4

from app.config import Settings


class ImageStorageConfigurationError(RuntimeError):
    """Raised when a selected image-storage provider is not configured."""


class ImageStorageError(RuntimeError):
    """Raised when an image-storage operation fails."""


def _cloudinary_settings(settings: Settings) -> tuple[str, str, str, str]:
    cloud_name = settings.CLOUDINARY_CLOUD_NAME.strip()
    api_key = settings.CLOUDINARY_API_KEY.get_secret_value().strip()
    api_secret = settings.CLOUDINARY_API_SECRET.get_secret_value().strip()
    folder = settings.CLOUDINARY_FOLDER.strip().strip("/")

    if not cloud_name or not api_key or not api_secret:
        raise ImageStorageConfigurationError(
            "Cloudinary storage is selected but its credentials are not configured."
        )
    if not folder or ".." in Path(folder).parts:
        raise ImageStorageConfigurationError("Cloudinary folder configuration is invalid.")

    return cloud_name, api_key, api_secret, folder


def _cloudinary_uploader(settings: Settings) -> tuple[Any, type[Exception]]:
    cloud_name, api_key, api_secret, _ = _cloudinary_settings(settings)
    try:
        from cloudinary import config as configure_cloudinary
        from cloudinary import uploader
        from cloudinary.exceptions import Error as CloudinaryError
    except ImportError as exc:
        raise ImageStorageConfigurationError(
            "Cloudinary support is unavailable; install the backend requirements."
        ) from exc

    configure_cloudinary(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True,
    )
    return uploader, CloudinaryError


def store_event_image(
    content: bytes,
    *,
    event_id: int,
    extension: str,
    uploads_events_dir: Path,
    settings: Settings,
) -> str:
    """Persist an event image and return its public URL."""
    if settings.EVENT_IMAGE_STORAGE == "cloudinary":
        _, _, _, folder = _cloudinary_settings(settings)
        uploader, cloudinary_error = _cloudinary_uploader(settings)
        public_id = f"{folder}/{event_id}/{uuid4().hex}"
        try:
            response = uploader.upload(
                content,
                public_id=public_id,
                resource_type="image",
                overwrite=False,
                unique_filename=False,
            )
        except cloudinary_error as exc:
            raise ImageStorageError("Cloudinary could not store the event image.") from exc

        secure_url = response.get("secure_url")
        if not isinstance(secure_url, str) or not secure_url.startswith("https://"):
            raise ImageStorageError("Cloudinary did not return a secure image URL.")
        return secure_url

    target_dir = uploads_events_dir / str(event_id)
    filename = f"{uuid4().hex}{extension}"
    target_path = target_dir / filename
    try:
        target_dir.mkdir(parents=True, exist_ok=True)
        target_path.write_bytes(content)
    except OSError as exc:
        try:
            target_path.unlink(missing_ok=True)
        except OSError:
            pass
        raise ImageStorageError("The local event image could not be stored.") from exc
    return f"/uploads/events/{event_id}/{filename}"


def _cloudinary_public_id(image_url: str, settings: Settings) -> str | None:
    parsed = urlsplit(image_url)
    cloud_name = settings.CLOUDINARY_CLOUD_NAME.strip()
    folder = settings.CLOUDINARY_FOLDER.strip().strip("/")
    if parsed.hostname != "res.cloudinary.com" or not cloud_name or not folder:
        return None

    path_parts = parsed.path.strip("/").split("/")
    if (
        len(path_parts) < 5
        or path_parts[0] != cloud_name
        or path_parts[1:3] != ["image", "upload"]
    ):
        return None

    asset_parts = path_parts[3:]
    if asset_parts and re.fullmatch(r"v\d+", asset_parts[0]):
        asset_parts.pop(0)
    if not asset_parts:
        return None

    asset_parts[-1] = asset_parts[-1].rsplit(".", 1)[0]
    public_id = "/".join(asset_parts)
    if public_id != folder and not public_id.startswith(f"{folder}/"):
        return None
    return public_id


def delete_event_image(
    image_url: str,
    *,
    uploads_events_dir: Path,
    settings: Settings,
) -> None:
    """Delete an image managed by local storage or this Cloudinary folder."""
    local_prefix = "/uploads/events/"
    if image_url.startswith(local_prefix):
        relative_path = image_url.removeprefix(local_prefix)
        root = uploads_events_dir.resolve()
        target = (root / relative_path).resolve()
        if not target.is_relative_to(root):
            raise ImageStorageError("The stored local image path is invalid.")
        try:
            target.unlink(missing_ok=True)
        except OSError as exc:
            raise ImageStorageError("The local event image could not be deleted.") from exc
        return

    public_id = _cloudinary_public_id(image_url, settings)
    if public_id is None:
        return

    uploader, cloudinary_error = _cloudinary_uploader(settings)
    try:
        response = uploader.destroy(
            public_id,
            resource_type="image",
            invalidate=True,
        )
    except cloudinary_error as exc:
        raise ImageStorageError("Cloudinary could not delete the event image.") from exc

    if response.get("result") not in {"ok", "not found"}:
        raise ImageStorageError("Cloudinary did not confirm event-image deletion.")
