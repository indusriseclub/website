"""Initialize SQLite database tables for I.N.D.U.S RISE Backend."""

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings  # noqa: E402
from app.database import init_db  # noqa: E402


def main() -> int:
    settings = get_settings()
    init_db()
    print(f"Database initialized successfully for {settings.APP_ENV} environment.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
