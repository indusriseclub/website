"""Administrator authentication endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser
from app.rate_limit import login_rate_limit
from app.schemas import AdminLoginRequest, AdminUserResponse, TokenResponse
from app.security import (
    create_access_token,
    get_current_admin,
    hash_password,
    needs_rehash,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(login_rate_limit)],
)
def admin_login(
    payload: AdminLoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate an administrator using username or email and Argon2 password."""
    identifier = payload.username.strip()
    admin = (
        db.query(AdminUser)
        .filter(
            or_(
                AdminUser.username == identifier,
                AdminUser.email == identifier.lower(),
            )
        )
        .first()
    )

    if not admin or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator account is deactivated.",
        )

    if needs_rehash(admin.password_hash):
        admin.password_hash = hash_password(payload.password)

    admin.last_login_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(admin)

    token, expires_in = create_access_token(admin_id=admin.id, username=admin.username)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in=expires_in,
        admin=AdminUserResponse.model_validate(admin),
    )


@router.get("/me", response_model=AdminUserResponse)
def get_me(current_admin: AdminUser = Depends(get_current_admin)) -> AdminUserResponse:
    """Return the currently authenticated administrator's profile."""
    return AdminUserResponse.model_validate(current_admin)
