"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List, Literal

from dotenv import load_dotenv
from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BACKEND_DIR / ".env"

if ENV_FILE.exists():
    load_dotenv(ENV_FILE)


class Settings(BaseSettings):
    """Application settings validated by Pydantic."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "I.N.D.U.S RISE Backend"
    APP_ENV: str = "development"
    DEBUG: bool = False

    DATABASE_URL: str = Field(
        default=f"sqlite:///{(BACKEND_DIR / 'indusrise.db').as_posix()}",
        repr=False,
    )

    SECRET_KEY: str = Field(
        default="dev-only-insecure-key-replace-in-env-before-production",
        repr=False,
    )
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    EVENT_IMAGE_STORAGE: Literal["local", "cloudinary"] = "local"
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: SecretStr = SecretStr("")
    CLOUDINARY_API_SECRET: SecretStr = SecretStr("")
    CLOUDINARY_FOLDER: str = "indusrise/events"

    CORS_ORIGINS: str = (
        "http://127.0.0.1:8000,http://localhost:8000,"
        "http://127.0.0.1:5500,http://localhost:5500,"
        "http://127.0.0.1:3000,http://localhost:3000,"
        "http://127.0.0.1:8080,http://localhost:8080,"
        "null"
    )

    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_LOGIN_MAX: int = 10
    RATE_LIMIT_LOGIN_WINDOW_SECONDS: int = 60
    RATE_LIMIT_MEMBERSHIP_MAX: int = 10
    RATE_LIMIT_MEMBERSHIP_WINDOW_SECONDS: int = 60
    RATE_LIMIT_GENERAL_MAX: int = 120
    RATE_LIMIT_GENERAL_WINDOW_SECONDS: int = 60

    @field_validator("DATABASE_URL")
    @classmethod
    def resolve_relative_sqlite_url(cls, value: str) -> str:
        """Resolve relative sqlite:///./ paths against the backend directory."""
        if value.startswith("sqlite:///./"):
            rel_path = value.removeprefix("sqlite:///./")
            return f"sqlite:///{(BACKEND_DIR / rel_path).as_posix()}"
        return value

    @property
    def cors_origins_list(self) -> List[str]:
        """Parse comma-separated CORS origins into a clean list."""
        origins = [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
        if self.APP_ENV.lower() == "production":
            origins = [origin for origin in origins if origin.lower() != "null"]
        return origins

    def validate_production_security(self) -> None:
        """Reject local-only database and insecure defaults in production."""
        if self.APP_ENV.lower() == "production":
            if (
                not self.SECRET_KEY
                or "dev-only" in self.SECRET_KEY
                or "change-this" in self.SECRET_KEY
                or len(self.SECRET_KEY) < 32
            ):
                raise RuntimeError(
                    "SECRET_KEY must be set to a strong random value (>=32 chars) in production."
                )
            if make_url(self.DATABASE_URL).get_backend_name() not in {
                "postgres",
                "postgresql",
            }:
                raise RuntimeError("DATABASE_URL must use PostgreSQL in production.")
            if not self.cors_origins_list or any(
                not origin.startswith("https://") for origin in self.cors_origins_list
            ):
                raise RuntimeError(
                    "CORS_ORIGINS must contain only HTTPS frontend origins in production."
                )
            if (
                self.EVENT_IMAGE_STORAGE != "cloudinary"
                or not self.CLOUDINARY_CLOUD_NAME.strip()
                or not self.CLOUDINARY_API_KEY.get_secret_value().strip()
                or not self.CLOUDINARY_API_SECRET.get_secret_value().strip()
            ):
                raise RuntimeError(
                    "Production requires configured Cloudinary image storage."
                )


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    settings = Settings()
    settings.validate_production_security()
    return settings
