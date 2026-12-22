from fastapi import APIRouter, Depends, Query
from app.core.activity_log import read_activities
from app.core.security import require_staff
from app.repositories import analytics_repo

router = APIRouter(prefix="/analytics", tags=["Analytics & Dashboard"])

@router.get("/dashboard")
def dashboard(_user: dict = Depends(require_staff)) -> dict:
    return analytics_repo.get_dashboard_overview()

@router.get("/overdue-installments")
def overdue(_user: dict = Depends(require_staff)) -> list[dict]:
    return analytics_repo.get_overdue_installments()

@router.get("/upcoming-checks")
def upcoming_checks(_user: dict = Depends(require_staff)) -> list[dict]:
    return analytics_repo.get_upcoming_checks()

@router.get("/city-risk-ranking")
def city_ranking(_user: dict = Depends(require_staff)) -> list[dict]:
    return analytics_repo.get_city_risk_ranking()

@router.get("/golden-customers")
def golden_customers(_user: dict = Depends(require_staff)) -> list[dict]:
    return analytics_repo.get_golden_customers()

@router.get("/high-risk-customers")
def high_risk(_user: dict = Depends(require_staff)) -> list[dict]:
    return analytics_repo.get_high_risk_customers()

@router.get("/cash-flow")
def cash_flow(_user: dict = Depends(require_staff)) -> list[dict]:
    return analytics_repo.get_monthly_cash_flow()

@router.get("/audit-logs")
def audit_logs(limit: int = Query(default=100, ge=1, le=500), _user: dict = Depends(require_staff)) -> list[dict]:
    return analytics_repo.get_audit_logs(limit=limit)

@router.get("/archive")
def archive(_user: dict = Depends(require_staff)) -> list[dict]:
    return analytics_repo.get_archived_contracts()

@router.get("/activity-logs")
def activity_logs(
    limit: int = Query(default=200, ge=1, le=500),
    _user: dict = Depends(require_staff),
) -> list[dict]:
    items = read_activities(limit=limit)
    # Keep only real user activities (admin & customer), exclude removed auditor/system entries
    items = [it for it in items if it.get("role") in ("admin", "customer") and it.get("actor") != "auditor"]
    items.sort(key=lambda x: str(x.get("timestamp") or ""), reverse=True)
    return items[:limit]
