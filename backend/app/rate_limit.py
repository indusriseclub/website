"""Lightweight in-memory sliding-window rate limiter for API protection."""

import threading
import time
from collections import defaultdict, deque
from typing import Callable

from fastapi import HTTPException, Request, status

from app.config import get_settings


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by bucket and client IP."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def reset(self) -> None:
        """Clear all recorded request timestamps (useful in automated tests)."""
        with self._lock:
            self._hits.clear()

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        """Record a hit and raise HTTP 429 if the window limit is exceeded."""
        now = time.monotonic()
        cutoff = now - window_seconds

        with self._lock:
            timestamps = self._hits[key]
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - timestamps[0])) + 1)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please try again later.",
                    headers={"Retry-After": str(retry_after)},
                )

            timestamps.append(now)


rate_limiter = SlidingWindowRateLimiter()


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def limit_requests(bucket: str, max_requests_attr: str, window_attr: str) -> Callable:
    """Create a FastAPI dependency enforcing rate limits from current Settings."""

    def _dependency(request: Request) -> None:
        settings = get_settings()
        if not settings.RATE_LIMIT_ENABLED:
            return
        max_requests = int(getattr(settings, max_requests_attr))
        window_seconds = int(getattr(settings, window_attr))
        key = f"{bucket}:{_client_ip(request)}"
        rate_limiter.check(key, max_requests, window_seconds)

    return _dependency


login_rate_limit = limit_requests(
    "login", "RATE_LIMIT_LOGIN_MAX", "RATE_LIMIT_LOGIN_WINDOW_SECONDS"
)
membership_rate_limit = limit_requests(
    "membership", "RATE_LIMIT_MEMBERSHIP_MAX", "RATE_LIMIT_MEMBERSHIP_WINDOW_SECONDS"
)
general_rate_limit = limit_requests(
    "general", "RATE_LIMIT_GENERAL_MAX", "RATE_LIMIT_GENERAL_WINDOW_SECONDS"
)
