from fastapi import APIRouter, Depends, HTTPException, Request, status
from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    get_client_ip,
    get_current_user,
    rate_limiter,
    verify_password,
)
from app.core.activity_log import record_activity
from app.repositories import customers_repo
from app.schemas.common import LoginRequest, TokenResponse

router = APIRouter(prefix="/auth", tags=["Auth"])

@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request) -> TokenResponse:
    settings = get_settings()
    ip = get_client_ip(request)
    if not rate_limiter.allow(f"login:{ip}", settings.LOGIN_RATE_LIMIT_PER_MINUTE, 60):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "RATE_LIMITED",
                "message_fa": "تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً یک دقیقه صبر کنید.",
                "message_en": "Too many login attempts. Please wait one minute.",
            },
        )
    role: str | None = None
    customer_id: int | None = None
    display_name: str | None = None

    uname = payload.username.strip()
    if uname == settings.ADMIN_USERNAME and verify_password(payload.password, settings.ADMIN_PASSWORD_HASH):
        role = "admin"
    elif settings.CUSTOMER_PASSWORD_HASH and uname.lower() == settings.CUSTOMER_USERNAME.lower() and verify_password(payload.password, settings.CUSTOMER_PASSWORD_HASH):
        cust = customers_repo.get_customer_by_id(settings.CUSTOMER_ID)
        if cust is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "code": "CUSTOMER_NOT_FOUND",
                    "message_fa": "پرونده مشتری متصل به این حساب یافت نشد.",
                    "message_en": "Linked customer profile not found.",
                },
            )
        role = "customer"
        customer_id = int(cust["CustomerID"])
        display_name = str(cust["FullName"])

    if role is None:
        record_activity(uname or 'unknown', 'guest', 'POST', '/api/v1/auth/login', 401, ip, 'تلاش ورود ناموفق', 'Failed login attempt')
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_CREDENTIALS",
                "message_fa": "نام کاربری یا رمز عبور نادرست است.",
                "message_en": "Invalid username or password.",
            },
        )
    record_activity(display_name or uname, role, 'POST', '/api/v1/auth/login', 200, ip, 'ورود موفق به سامانه', 'Successful sign-in')
    token, expires_in = create_access_token(uname, role, customer_id=customer_id)  # type: ignore[arg-type]
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        username=uname,
        role=role,
        customer_id=customer_id,
        display_name=display_name,
    )

@router.get("/me")
def me(user: dict = Depends(get_current_user)) -> dict:
    return {
        "username": user.get("sub"),
        "role": user.get("role"),
        "customer_id": user.get("customer_id"),
    }