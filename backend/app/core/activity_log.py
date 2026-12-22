import json
import threading
from datetime import datetime, timedelta, timezone

TEHRAN_TZ = timezone(timedelta(hours=3, minutes=30))
from pathlib import Path
from typing import Any

LOG_FILE = Path(__file__).resolve().parents[2] / "logs" / "activity_log.jsonl"
_LOCK = threading.Lock()

ACTION_LABELS: dict[tuple[str, str], tuple[str, str]] = {
    ("POST", "/api/v1/auth/login"): ("ورود به سامانه", "Sign in"),
    ("POST", "/api/v1/customers"): ("ثبت مشتری جدید", "Create customer"),
    ("PATCH", "/api/v1/customers"): ("ویرایش اطلاعات مشتری", "Update customer"),
    ("POST", "/api/v1/products"): ("افزودن کالا جدید", "Create product"),
    ("PATCH", "/api/v1/products"): ("ویرایش کالا", "Update product"),
    ("POST", "/api/v1/wallets"): ("تراکنش کیف‌پول", "Wallet operation"),
    ("POST", "/api/v1/contracts"): ("ثبت قرارداد اقساطی", "Create contract"),
    ("POST", "/api/v1/contracts/installments"): ("پرداخت قسط", "Pay installment"),
    ("POST", "/api/v1/checks"): ("ثبت یا پردازش چک صیادی", "Sayadi check action"),
    ("POST", "/api/v1/portal/wallet/deposit"): ("شارژ کیف‌پول توسط مشتری", "Customer wallet top-up"),
    ("POST", "/api/v1/portal/purchase"): ("خرید اقساطی از فروشگاه", "Customer catalog purchase"),
    ("POST", "/api/v1/portal/installments"): ("پرداخت قسط توسط مشتری", "Customer installment payment"),
    ("POST", "/api/v1/defense"): ("اجرای تست آزمایشگاه دفاع", "Defense lab probe"),
}


def resolve_action_label(method: str, path: str) -> tuple[str, str]:
    clean = path.rstrip("/")
    if clean.endswith("/early-settlement"):
        return ("تسویه زودهنگام قرارداد", "Early settlement")
    if clean.endswith("/process") and "/checks/" in clean:
        return ("تغییر وضعیت چک صیادی", "Process Sayadi check")
    if clean.endswith("/pay") and "/portal/" in clean:
        return ("پرداخت قسط توسط مشتری", "Customer installment payment")
    if clean.endswith("/pay") and "/contracts/" in clean:
        return ("پرداخت قسط", "Pay installment")
    if clean.endswith("/operate") and "/wallets/" in clean:
        return ("تراکنش کیف‌پول", "Wallet operation")
    if (method, clean) in ACTION_LABELS:
        return ACTION_LABELS[(method, clean)]
    for (m, prefix), label in ACTION_LABELS.items():
        if m == method and clean.startswith(prefix):
            return label
    if method == "DELETE":
        return ("تلاش برای حذف سند", "Delete attempt")
    return ("عملیات سامانه", f"{method} {clean}")


def record_activity(
    actor: str,
    role: str,
    method: str,
    path: str,
    status_code: int,
    client_ip: str = "",
    detail_fa: str | None = None,
    detail_en: str | None = None,
) -> None:
    label_fa, label_en = resolve_action_label(method, path)
    entry: dict[str, Any] = {
        "timestamp": datetime.now(TEHRAN_TZ).isoformat(),
        "actor": actor or "ناشناس",
        "role": role or "guest",
        "action_fa": label_fa,
        "action_en": label_en,
        "detail_fa": detail_fa or "",
        "detail_en": detail_en or "",
        "method": method,
        "path": path,
        "status_code": status_code,
        "ok": 200 <= status_code < 400,
        "ip": client_ip,
    }
    try:
        LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
        with _LOCK:
            with LOG_FILE.open("a", encoding="utf-8") as f:
                f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except Exception:
        pass


def read_activities(limit: int = 200) -> list[dict[str, Any]]:
    if not LOG_FILE.exists():
        return []
    safe_limit = max(1, min(int(limit), 1000))
    items: list[dict[str, Any]] = []
    try:
        with _LOCK:
            lines = LOG_FILE.read_text(encoding="utf-8").splitlines()
        for line in reversed(lines[-safe_limit:]):
            line = line.strip()
            if not line:
                continue
            try:
                items.append(json.loads(line))
            except Exception:
                continue
    except Exception:
        return []
    return items