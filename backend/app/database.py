"""SQLAlchemy database engine, session management, and initialization."""

from typing import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings


class Base(DeclarativeBase):
    """Base declarative class for all ORM models."""


def create_db_engine(database_url: str | None = None) -> Engine:
    """Create a configured SQLAlchemy engine for SQLite or supported SQL backends."""
    raw_url = (database_url or get_settings().DATABASE_URL).strip().strip('"').strip("'")
    url = make_url(raw_url)
    if url.drivername in {"postgres", "postgresql", "postgresql+psycopg2"}:
        url = url.set(drivername="postgresql+psycopg")
    sslmode = url.query.get("sslmode")
    if (
        url.drivername.startswith("postgresql")
        and url.host
        and url.host.lower().endswith(".neon.tech")
        and str(sslmode).lower() not in {"require", "verify-ca", "verify-full"}
    ):
        url = url.update_query_dict({"sslmode": "require"})

    is_sqlite = url.get_backend_name() == "sqlite"
    connect_args = {"check_same_thread": False} if is_sqlite else {}
    engine_kwargs = {"connect_args": connect_args, "future": True}
    if not is_sqlite:
        engine_kwargs["pool_pre_ping"] = True
        engine_kwargs["pool_recycle"] = 3600
    db_engine = create_engine(url, **engine_kwargs)

    if is_sqlite:
        @event.listens_for(db_engine, "connect")
        def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return db_engine


engine = create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def init_db(target_engine: Engine | None = None) -> None:
    """Create local-development tables; production schema changes use Alembic."""
    settings = get_settings()
    target_backend = (
        target_engine.dialect.name
        if target_engine is not None
        else make_url(settings.DATABASE_URL).get_backend_name()
    )
    if (
        settings.APP_ENV.lower() == "production"
        or target_backend != "sqlite"
    ):
        raise RuntimeError(
            "Automatic table creation is limited to local SQLite; use Alembic for PostgreSQL."
        )

    import app.models  # noqa: F401 - register models before create_all

    Base.metadata.create_all(bind=target_engine or engine)
