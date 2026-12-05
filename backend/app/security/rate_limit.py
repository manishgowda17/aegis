"""Lightweight sliding-window rate limiter for sensitive AEGIS API endpoints."""

from collections import defaultdict, deque
import time
from fastapi import HTTPException, Request, status

from app.core.config import get_settings


class SlidingWindowLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, max_requests: int, window_seconds: int = 60) -> None:
        now = time.monotonic()
        bucket = self._hits[key]
        cutoff = now - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "code": "RATE_LIMIT_EXCEEDED",
                    "message": "Too many requests to this security endpoint. Please wait briefly and retry.",
                },
            )
        bucket.append(now)

    def reset(self) -> None:
        self._hits.clear()


limiter = SlidingWindowLimiter()


def rate_limit(scope: str, max_per_minute: int | None = None):
    """FastAPI dependency enforcing per-IP sliding-window rate limits."""

    def _dependency(request: Request) -> None:
        settings = get_settings()
        if not settings.enable_rate_limit:
            return
        limit = max_per_minute or settings.rate_limit_per_minute
        client_ip = request.client.host if request.client else "unknown"
        limiter.check(f"{scope}:{client_ip}", max_requests=limit, window_seconds=60)

    return _dependency
