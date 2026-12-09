"""FastAPI application entry point for I.N.D.U.S RISE Backend."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings
from app.database import init_db
from app.rate_limit import general_rate_limit
from app.routers import analytics, auth, events, health, membership, team

logger = logging.getLogger("indusrise.backend")

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
ADMIN_DIR = BACKEND_DIR / "admin"
FRONTEND_HTML = (
    PROJECT_ROOT / "index.html"
    if (PROJECT_ROOT / "index.html").exists()
    else PROJECT_ROOT / "indusriseclub.html"
)
UPLOADS_DIR = BACKEND_DIR / "uploads"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Create missing database tables on startup; this is not a schema migration."""
    settings = get_settings()
    if (
        settings.APP_ENV.lower() != "production"
        and make_url(settings.DATABASE_URL).get_backend_name() == "sqlite"
    ):
        init_db()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description="Standalone backend API and admin dashboard for I.N.D.U.S RISE.",
        docs_url="/api/docs" if settings.APP_ENV.lower() != "production" else None,
        redoc_url="/api/redoc" if settings.APP_ENV.lower() != "production" else None,
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Cache-Control"] = "no-store" if request.url.path.startswith("/api/") else response.headers.get("Cache-Control", "")
        return response

    @application.exception_handler(SQLAlchemyError)
    async def database_exception_handler(_request: Request, exc: SQLAlchemyError):
        logger.error("Database operation failed (%s)", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"detail": "Database is temporarily unavailable. Please try again shortly."},
        )

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        logger.error("Unhandled server exception (%s)", type(exc).__name__)
        headers = {}
        origin = request.headers.get("origin")
        if origin and origin in settings.cors_origins_list:
            headers["Access-Control-Allow-Origin"] = origin
            headers["Vary"] = "Origin"
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error."},
            headers=headers,
        )

    api_dependencies = [Depends(general_rate_limit)]
    application.include_router(health.router, dependencies=api_dependencies)
    application.include_router(auth.router, dependencies=api_dependencies)
    application.include_router(membership.router, dependencies=api_dependencies)
    application.include_router(events.router, dependencies=api_dependencies)
    application.include_router(team.router, dependencies=api_dependencies)
    application.include_router(analytics.router, dependencies=api_dependencies)

    from app.routers import contact as contact_router
    from app.routers import event_photos as event_photos_router

    application.include_router(contact_router.router, dependencies=[Depends(general_rate_limit)])
    application.include_router(event_photos_router.router, dependencies=[Depends(general_rate_limit)])

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    application.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads-static")

    if (PROJECT_ROOT / "src").exists():
        application.mount("/src", StaticFiles(directory=str(PROJECT_ROOT / "src")), name="frontend-src")
    if (PROJECT_ROOT / "images").exists():
        application.mount("/images", StaticFiles(directory=str(PROJECT_ROOT / "images")), name="frontend-images")

    if FRONTEND_HTML.exists():
        @application.get("/", include_in_schema=False)
        @application.get("/index.html", include_in_schema=False)
        @application.get("/indusriseclub.html", include_in_schema=False)
        def serve_frontend() -> FileResponse:
            return FileResponse(FRONTEND_HTML)

    favicon_path = PROJECT_ROOT / "images" / "indus-favicon.png"
    if favicon_path.exists():
        @application.get("/favicon.ico", include_in_schema=False)
        def serve_favicon() -> FileResponse:
            return FileResponse(favicon_path)

    if ADMIN_DIR.exists():
        application.mount(
            "/admin/static",
            StaticFiles(directory=str(ADMIN_DIR)),
            name="admin-static",
        )

        @application.get("/admin", include_in_schema=False)
        @application.get("/admin/", include_in_schema=False)
        def serve_admin_dashboard() -> FileResponse:
            return FileResponse(ADMIN_DIR / "index.html")

    return application


app = create_app()
