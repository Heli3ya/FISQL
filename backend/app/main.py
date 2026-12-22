import time
import uuid
from pathlib import Path
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.logging_config import logger
from app.core.activity_log import record_activity
from app.core.security import decode_access_token, get_client_ip, rate_limiter
from app.db.connection import check_db_health

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Database-first Financial Credit, Installment Sales, Sayadi Checks & Wallet Management API powered by SQL Server + FastAPI.",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Strict CORS allowlist
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID", "Accept-Language"],
)


@app.middleware("http")
async def security_headers_and_observability(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    start = time.perf_counter()
    client_ip = get_client_ip(request)

    # Lightweight per-IP sliding-window rate limiter on API routes
    if request.url.path.startswith(settings.API_PREFIX):
        if not rate_limiter.allow(f"api:{client_ip}", settings.RATE_LIMIT_REQUESTS_PER_MINUTE, 60):
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "code": "RATE_LIMITED",
                    "message_fa": "تعداد درخواست‌ها بیش از حد مجاز است.",
                    "message_en": "Too many requests. Please slow down.",
                    "request_id": request_id,
                },
            )

    response = await call_next(request)
    duration_ms = round((time.perf_counter() - start) * 1000, 2)

    # Hardened HTTP Security Headers
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cache-Control"] = "no-store" if request.url.path.startswith(settings.API_PREFIX) else "public, max-age=3600"

    logger.info(
        "http_request",
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": request.url.path,
            "status_code": response.status_code,
            "duration_ms": duration_ms,
            "client_ip": client_ip,
        },
    )
    if (
        request.url.path.startswith(settings.API_PREFIX)
        and request.method in ("POST", "PATCH", "PUT", "DELETE")
        and request.url.path != f"{settings.API_PREFIX}/auth/login"
    ):
        actor = "anonymous"
        role = "guest"
        auth_hdr = request.headers.get("Authorization", "")
        if auth_hdr.startswith("Bearer "):
            try:
                tok = decode_access_token(auth_hdr[7:].strip())
                actor = str(tok.get("sub") or "user")
                role = str(tok.get("role") or "user")
            except Exception:
                pass
        detail_fa = "انجام شد" if response.status_code < 400 else f"مسدود/خطا (کد {response.status_code})"
        detail_en = "Completed" if response.status_code < 400 else f"Blocked/Error ({response.status_code})"
        record_activity(actor, role, request.method, request.url.path, response.status_code, client_ip, detail_fa, detail_en)
    return response


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.code,
            "message_fa": exc.message_fa,
            "message_en": exc.message_en,
            "sql_error_number": exc.sql_error_number,
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    errors = [{"field": ".".join(str(x) for x in e.get("loc", [])), "issue": e.get("msg")} for e in exc.errors()]
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "code": "VALIDATION_ERROR",
            "message_fa": "اطلاعات واردشده معتبر نیست. لطفاً فیلدها را بررسی کنید.",
            "message_en": "Input validation failed. Please verify the submitted fields.",
            "details": errors,
        },
    )


@app.get("/health", tags=["Health"])
def health() -> dict:
    db = check_db_health()
    return {
        "status": "ok",
        "service": "financial-credit-api",
        "database": db,
    }


app.include_router(api_router, prefix=settings.API_PREFIX)

# Serve built frontend bundle cleanly for single-port local demo / Docker deployment
DIST_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST_DIR.exists():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa_fallback(full_path: str):
        if full_path.startswith("api/") or full_path in ("docs", "redoc", "openapi.json", "health"):
            return JSONResponse(status_code=404, content={"code": "NOT_FOUND"})
        candidate = (DIST_DIR / full_path).resolve()
        if candidate.is_file() and str(candidate).startswith(str(DIST_DIR.resolve())):
            return FileResponse(str(candidate))
        return FileResponse(str(DIST_DIR / "index.html"))