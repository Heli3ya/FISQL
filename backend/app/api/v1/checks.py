from fastapi import APIRouter, Depends, Query, status
from app.core.security import require_staff, require_admin
from app.repositories import checks_repo
from app.schemas.checks import CreateSayadiCheckRequest, ProcessCheckRequest

router = APIRouter(prefix="/checks", tags=["Sayadi Checks"])

@router.get("")
def list_checks(
    status_filter: str | None = Query(default=None, alias="status"),
    _user: dict = Depends(require_staff),
) -> list[dict]:
    return checks_repo.list_checks(status_filter=status_filter)

@router.post("", status_code=status.HTTP_201_CREATED)
def create_check(payload: CreateSayadiCheckRequest, _user: dict = Depends(require_admin)) -> dict:
    return checks_repo.create_check(
        contract_id=payload.contract_id,
        installment_id=payload.installment_id,
        sayadi_code=payload.sayadi_code,
        bank_name=payload.bank_name,
        amount=payload.amount,
        due_date=payload.due_date,
    )

@router.post("/{check_id}/process")
def process_check(check_id: int, payload: ProcessCheckRequest, _user: dict = Depends(require_admin)) -> dict:
    return checks_repo.process_check_sp(check_id=check_id, new_status=payload.new_status)

@router.delete("/{check_id}")
def delete_check(check_id: int, _user: dict = Depends(require_admin)) -> dict:
    checks_repo.attempt_delete_check(check_id)
    return {"deleted": False}