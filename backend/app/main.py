"""FastAPI application entry point for I.N.D.U.S RISE Backend."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import init_db
from app.rate_limit import general_rate_limit
from app.routers import analytics, auth, events, health, membership, team

logger = logging.getLogger("indusrise.backend")

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
ADMIN_DIR = BACKEND_DIR / "admin"
FRONTEND_HTML = PROJECT_ROOT / "indusriseclub.html"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite tables cleanly on startup."""
    init_db()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description="Standalone backend API and admin dashboard for I.N.D.U.S RISE.",
        docs_url="/api/docs" if settings.APP_ENV != "production" else None,
        redoc_url="/api/redoc" if settings.APP_ENV != "production" else None,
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

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception):
        logger.exception("Unhandled server exception: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error."},
        )

    api_dependencies = [Depends(general_rate_limit)]
    application.include_router(health.router, dependencies=api_dependencies)
    application.include_router(auth.router, dependencies=api_dependencies)
    application.include_router(membership.router, dependencies=api_dependencies)
    application.include_router(events.router, dependencies=api_dependencies)
    application.include_router(team.router, dependencies=api_dependencies)
    application.include_router(analytics.router, dependencies=api_dependencies)

    if FRONTEND_HTML.exists():
        @application.get("/", include_in_schema=False)
        @application.get("/indusriseclub.html", include_in_schema=False)
        def serve_frontend() -> FileResponse:
            return FileResponse(FRONTEND_HTML)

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
