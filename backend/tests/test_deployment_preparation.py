"""Focused tests for deployment database and image-storage preparation."""

from datetime import datetime, timezone
from pathlib import Path

import pytest
import cloudinary
from cloudinary import uploader as cloudinary_uploader
from sqlalchemy import inspect, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from app.config import Settings
from app.database import Base, create_db_engine, init_db
from app.image_storage import (
    ImageStorageConfigurationError,
    delete_event_image,
    store_event_image,
)
from app.models import (
    AdminUser,
    ApplicationStatusHistory,
    ContactSubmission,
    Event,
    EventPhoto,
    MembershipApplication,
    TeamMember,
)
from scripts.migrate_sqlite_to_postgres import (
    MigrationError,
    create_readonly_sqlite_engine,
    main as migration_main,
    migrate_sqlite_to_target,
)


def _sqlite_url(path: Path) -> str:
    return f"sqlite:///{path.as_posix()}"


def test_postgresql_engine_normalizes_neon_url_and_requires_ssl():
    for database_url in (
        "postgresql://user:password@ep-example.neon.tech/club",
        "postgres://user:password@ep-example.neon.tech/club?sslmode=disable",
    ):
        engine = create_db_engine(database_url)
        try:
            assert engine.url.drivername == "postgresql+psycopg"
            assert engine.url.query["sslmode"] == "require"
        finally:
            engine.dispose()


def test_production_rejects_local_database_and_non_https_origins():
    sqlite_settings = Settings(
        APP_ENV="production",
        SECRET_KEY="random-test-secret-value-with-more-than-32-characters",
        DATABASE_URL="sqlite:///./indusrise.db",
        CORS_ORIGINS="https://frontend.example.invalid",
    )
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        sqlite_settings.validate_production_security()

    http_settings = Settings(
        APP_ENV="production",
        SECRET_KEY="random-test-secret-value-with-more-than-32-characters",
        DATABASE_URL="postgresql://user:password@localhost/club",
        CORS_ORIGINS="http://localhost:3000",
    )
    with pytest.raises(RuntimeError, match="CORS_ORIGINS"):
        http_settings.validate_production_security()


def test_production_settings_repr_hides_database_and_signing_secrets():
    settings = Settings(
        DATABASE_URL="postgresql://user:password@db.example.invalid/club",
        SECRET_KEY="test-signing-secret-that-must-not-be-repr",
    )

    representation = repr(settings)
    assert "DATABASE_URL" not in representation
    assert "SECRET_KEY" not in representation
    assert "password" not in representation
    assert "test-signing-secret-that-must-not-be-repr" not in representation


def test_production_requires_configured_cloudinary_storage():
    settings = Settings(
        APP_ENV="production",
        SECRET_KEY="random-test-secret-value-with-more-than-32-characters",
        DATABASE_URL="postgresql://user:password@localhost/club",
        CORS_ORIGINS="https://frontend.example.invalid",
    )

    with pytest.raises(RuntimeError, match="Cloudinary"):
        settings.validate_production_security()


def test_automatic_table_creation_is_blocked_in_production(monkeypatch, tmp_path):
    settings = Settings(
        APP_ENV="production",
        SECRET_KEY="random-test-secret-value-with-more-than-32-characters",
        DATABASE_URL="postgresql://user:password@localhost/club",
        CORS_ORIGINS="https://frontend.example.invalid",
    )
    target_engine = create_db_engine(_sqlite_url(tmp_path / "production.db"))
    monkeypatch.setattr("app.database.get_settings", lambda: settings)
    try:
        with pytest.raises(RuntimeError, match="limited to local SQLite"):
            init_db(target_engine)
        assert inspect(target_engine).get_table_names() == []
    finally:
        target_engine.dispose()


def test_local_event_image_storage_does_not_need_cloudinary_credentials(tmp_path):
    settings = Settings(EVENT_IMAGE_STORAGE="local")
    content = b"\x89PNG\r\n\x1a\nvalid-test-payload"

    image_url = store_event_image(
        content,
        event_id=14,
        extension=".png",
        uploads_events_dir=tmp_path / "uploads" / "events",
        settings=settings,
    )

    assert image_url.startswith("/uploads/events/14/")
    stored_path = tmp_path / "uploads" / "events" / "14" / image_url.rsplit("/", 1)[-1]
    assert stored_path.read_bytes() == content


def test_cloudinary_configuration_is_lazy_and_unrelated_url_is_ignored(tmp_path):
    settings = Settings(
        EVENT_IMAGE_STORAGE="cloudinary",
        CLOUDINARY_CLOUD_NAME="",
        CLOUDINARY_API_KEY="",
        CLOUDINARY_API_SECRET="",
    )

    with pytest.raises(ImageStorageConfigurationError):
        store_event_image(
            b"image",
            event_id=1,
            extension=".png",
            uploads_events_dir=tmp_path,
            settings=settings,
        )

    delete_event_image(
        "https://res.cloudinary.com/another-cloud/image/upload/v1/other/image.png",
        uploads_events_dir=tmp_path,
        settings=settings,
    )


def test_cloudinary_upload_and_delete_use_configured_provider(monkeypatch, tmp_path):
    settings = Settings(
        EVENT_IMAGE_STORAGE="cloudinary",
        CLOUDINARY_CLOUD_NAME="test-cloud",
        CLOUDINARY_API_KEY="test-key",
        CLOUDINARY_API_SECRET="test-secret",
        CLOUDINARY_FOLDER="indusrise/events",
    )
    calls = {}

    def configure(**kwargs):
        calls["configuration"] = kwargs

    def upload(content, **kwargs):
        calls["content"] = content
        calls["upload"] = kwargs
        return {
            "secure_url": (
                "https://res.cloudinary.com/test-cloud/image/upload/v123/"
                f"{kwargs['public_id']}.png"
            )
        }

    def destroy(public_id, **kwargs):
        calls["destroy"] = (public_id, kwargs)
        return {"result": "ok"}

    monkeypatch.setattr(cloudinary, "config", configure)
    monkeypatch.setattr(cloudinary_uploader, "upload", upload)
    monkeypatch.setattr(cloudinary_uploader, "destroy", destroy)

    image_url = store_event_image(
        b"test-image",
        event_id=14,
        extension=".png",
        uploads_events_dir=tmp_path,
        settings=settings,
    )
    delete_event_image(
        image_url,
        uploads_events_dir=tmp_path,
        settings=settings,
    )

    assert calls["configuration"]["secure"] is True
    assert calls["content"] == b"test-image"
    assert calls["upload"]["public_id"].startswith("indusrise/events/14/")
    assert calls["destroy"][0] == calls["upload"]["public_id"]


def test_migration_is_readonly_verified_and_repeatable(tmp_path):
    source_path = tmp_path / "source.db"
    target_path = tmp_path / "target.db"
    source_engine = create_db_engine(_sqlite_url(source_path))
    Base.metadata.create_all(bind=source_engine)
    SourceSession = sessionmaker(bind=source_engine, expire_on_commit=False)

    with SourceSession() as session:
        admin = AdminUser(
            username="migrate-admin",
            email="migration@example.invalid",
            full_name="Migration Test",
            password_hash="existing-hash-placeholder",
        )
        event = Event(title="Migration Test Event", is_published=True)
        session.add_all([admin, event])
        session.flush()
        application = MembershipApplication(
            full_name="Migration Applicant",
            email="applicant@example.invalid",
            status="Approved",
            reviewed_by_id=admin.id,
            reviewed_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        )
        session.add(application)
        session.flush()
        session.add_all(
            [
                ApplicationStatusHistory(
                    application_id=application.id,
                    previous_status="Pending",
                    new_status="Approved",
                    changed_by_id=admin.id,
                ),
                TeamMember(
                    full_name="Migration Member",
                    role="Lead",
                    team_year=2026,
                ),
                ContactSubmission(
                    submission_type="General Enquiry",
                    full_name="Migration Contact",
                    email="contact@example.invalid",
                    message="Migration test only",
                ),
                EventPhoto(
                    event_id=event.id,
                    image_url="/images/migration-test.png",
                ),
            ]
        )
        session.commit()

    source_engine.dispose()
    target_engine = create_db_engine(_sqlite_url(target_path))
    Base.metadata.create_all(bind=target_engine)
    try:
        readonly_engine = create_readonly_sqlite_engine(source_path)
        try:
            with readonly_engine.connect() as connection:
                with pytest.raises(OperationalError):
                    connection.execute(text("CREATE TABLE should_not_exist (id INTEGER)"))
        finally:
            readonly_engine.dispose()

        first_result = migrate_sqlite_to_target(source_path, target_engine)
        second_result = migrate_sqlite_to_target(source_path, target_engine)

        assert set(first_result) == {
            "admin_users",
            "membership_applications",
            "application_status_history",
            "events",
            "team_members",
            "contact_submissions",
            "event_photos",
        }
        assert all(source_count == target_count == 1 for source_count, target_count in first_result.values())
        assert second_result == first_result
    finally:
        target_engine.dispose()


def test_migration_does_not_create_target_schema(tmp_path):
    source_path = tmp_path / "source-schema.db"
    target_path = tmp_path / "target-schema.db"
    source_engine = create_db_engine(_sqlite_url(source_path))
    Base.metadata.create_all(bind=source_engine)
    source_engine.dispose()

    target_engine = create_db_engine(_sqlite_url(target_path))
    try:
        with pytest.raises(MigrationError, match="missing an application table"):
            migrate_sqlite_to_target(source_path, target_engine)
        assert inspect(target_engine).get_table_names() == []
    finally:
        target_engine.dispose()


def test_migration_cli_requires_explicit_dry_run_or_confirmation(tmp_path):
    source_path = tmp_path / "source.db"
    source_path.touch()

    with pytest.raises(SystemExit) as result:
        migration_main(["--source", str(source_path)])

    assert result.value.code == 2


def test_migration_conflicts_rollback_without_overwriting_target_data(tmp_path):
    source_path = tmp_path / "source-conflict.db"
    target_path = tmp_path / "target-conflict.db"
    source_engine = create_db_engine(_sqlite_url(source_path))
    Base.metadata.create_all(bind=source_engine)
    SourceSession = sessionmaker(bind=source_engine)
    with SourceSession() as session:
        session.add(Event(id=1, title="Source Event"))
        session.commit()
    source_engine.dispose()

    target_engine = create_db_engine(_sqlite_url(target_path))
    Base.metadata.create_all(bind=target_engine)
    with target_engine.begin() as connection:
        connection.execute(Event.__table__.insert().values(id=1, title="Different Target Event"))

    try:
        with pytest.raises(MigrationError):
            migrate_sqlite_to_target(source_path, target_engine)
        with target_engine.connect() as connection:
            title = connection.execute(
                text("SELECT title FROM events WHERE id = 1")
            ).scalar_one()
        assert title == "Different Target Event"
    finally:
        target_engine.dispose()
