"""Create an administrator account securely using Argon2id password hashing."""

import argparse
import getpass
import re
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import or_  # noqa: E402
from sqlalchemy.engine import make_url  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.database import SessionLocal, init_db  # noqa: E402
from app.models import AdminUser  # noqa: E402
from app.security import hash_password  # noqa: E402

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MIN_PASSWORD_LENGTH = 10


def create_admin_user(
    db: Session,
    username: str,
    email: str,
    full_name: str,
    password: str,
) -> AdminUser:
    """Validate inputs and create an AdminUser record."""
    clean_username = username.strip()
    clean_email = email.strip().lower()
    clean_full_name = full_name.strip()

    if len(clean_username) < 3:
        raise ValueError("Username must be at least 3 characters.")
    if not EMAIL_RE.match(clean_email):
        raise ValueError("Invalid email address.")
    if len(clean_full_name) < 2:
        raise ValueError("Full name must be at least 2 characters.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")

    existing = (
        db.query(AdminUser)
        .filter(or_(AdminUser.username == clean_username, AdminUser.email == clean_email))
        .first()
    )
    if existing:
        raise ValueError("An administrator with that username or email already exists.")

    admin = AdminUser(
        username=clean_username,
        email=clean_email,
        full_name=clean_full_name,
        password_hash=hash_password(password),
        is_active=True,
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin


def main() -> int:
    parser = argparse.ArgumentParser(description="Create an I.N.D.U.S RISE admin account.")
    parser.add_argument("--username", help="Admin username (min 3 chars)")
    parser.add_argument("--email", help="Admin email address")
    parser.add_argument("--full-name", help="Administrator full name")
    args = parser.parse_args()

    settings = get_settings()
    if (
        settings.APP_ENV.lower() != "production"
        and make_url(settings.DATABASE_URL).get_backend_name() == "sqlite"
    ):
        init_db()

    username = args.username or input("Admin username: ").strip()
    email = args.email or input("Admin email: ").strip()
    full_name = args.full_name or input("Full name: ").strip()

    password = getpass.getpass(f"Password (min {MIN_PASSWORD_LENGTH} chars): ")
    confirm = getpass.getpass("Confirm password: ")
    if password != confirm:
        print("Error: Passwords do not match.", file=sys.stderr)
        return 1

    db = SessionLocal()
    try:
        admin = create_admin_user(
            db=db,
            username=username,
            email=email,
            full_name=full_name,
            password=password,
        )
        print("Administrator created successfully.")
        return 0
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
