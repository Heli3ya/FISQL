import base64
import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Literal

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings

bearer_scheme = HTTPBearer(auto_error=False)
Role = Literal["admin", "auditor", "customer"]


def hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or not stored_hash.startswith("scrypt$"):
        return False
    try:
        _, salt_b64, digest_b64 = stored_hash.split("$", 2)
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(digest_b64)
        candidate = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
        return hmac.compare_digest(candidate, expected)
    except Exception:
        return False


def create_access_token(username: str, role: Role, customer_id: int | None = None) -> tuple[str, int]:
    settings = get_settings()
    expires_seconds = settings.JWT_EXPIRE_MINUTES * 60
    now = datetime.now(timezone.utc)
    payload: dict = {
        "sub": username,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=expires_seconds)).timestamp()),
    }
    if customer_id is not None:
        payload["customer_id"] = int(customer_id)
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, expires_seconds


def decode_access_token(token: str) -> dict:
    settings = get_settings()
    try:
        return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_TOKEN",
                "message_fa": "نشست کاربری نامعتبر یا منقضی شده است.",
                "message_en": "Invalid or expired authentication token.",
            },
        ) from exc


def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme)) -> dict:
    settings = get_settings()
    if not settings.AUTH_ENABLED:
        return {"sub": "local-dev", "role": "admin"}
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "AUTH_REQUIRED",
                "message_fa": "برای دسترسی به این بخش ابتدا وارد حساب کاربری شوید.",
                "message_en": "Authentication is required to access this resource.",
            },
        )
    return decode_access_token(credentials.credentials)


def require_staff(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") not in ("admin", "auditor"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "FORBIDDEN_STAFF_ONLY",
                "message_fa": "دسترسی به پنل مدیریت فقط برای کارکنان مجاز است.",
                "message_en": "This resource is restricted to staff accounts.",
            },
        )
    return user


def require_customer(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "customer" or not user.get("customer_id"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "FORBIDDEN_CUSTOMER_ONLY",
                "message_fa": "این بخش مخصوص حساب کاربری مشتریان است.",
                "message_en": "This portal is restricted to customer accounts.",
            },
        )
    return user


def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "FORBIDDEN_ROLE",
                "message_fa": "این عملیات فقط برای نقش مدیر (Admin) مجاز است.",
                "message_en": "This action requires the Admin role.",
            },
        )
    return user


class SlidingWindowRateLimiter:
    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str, limit: int, window_seconds: int = 60) -> bool:
        now = time.monotonic()
        dq = self._buckets[key]
        cutoff = now - window_seconds
        while dq and dq[0] < cutoff:
            dq.popleft()
        if len(dq) >= limit:
            return False
        dq.append(now)
        return True


rate_limiter = SlidingWindowRateLimiter()


def get_client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"