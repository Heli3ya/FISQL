from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.security import require_staff, require_admin
from app.repositories import contracts_repo
from app.schemas.contracts import CreateContractRequest, EarlySettlementRequest, PayInstallmentRequest

router = APIRouter(prefix="/contracts", tags=["Contracts & Installments"])

@router.get("")
def list_contracts(
    status_filter: str | None = Query(default=None, alias="status"),
    customer_id: int | None = Query(default=None, ge=1),
    _user: dict = Depends(require_staff),
) -> list[dict]:
    return contracts_repo.list_contracts(status_filter=status_filter, customer_id=customer_id)

@router.get("/installments/open")
def list_open_installments(_user: dict = Depends(require_staff)) -> list[dict]:
    return contracts_repo.list_open_installments()

@router.get("/{contract_id}")
def get_contract(contract_id: int, _user: dict = Depends(require_staff)) -> dict:
    detail = contracts_repo.get_contract_detail(contract_id)
    if detail is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message_fa": "قرارداد یافت نشد.", "message_en": "Contract not found."})
    return detail

@router.post("", status_code=status.HTTP_201_CREATED)
def create_contract(payload: CreateContractRequest, _user: dict = Depends(require_admin)) -> dict:
    return contracts_repo.create_contract_sp(
        customer_id=payload.customer_id,
        product_id=payload.product_id,
        quantity=payload.quantity,
        down_payment=payload.down_payment,
        monthly_interest_rate=payload.monthly_interest_rate,
        installment_count=payload.installment_count,
        pay_down_payment_from_wallet=payload.pay_down_payment_from_wallet,
    )

@router.post("/installments/{installment_id}/pay")
def pay_installment(installment_id: int, payload: PayInstallmentRequest, _user: dict = Depends(require_admin)) -> dict:
    return contracts_repo.pay_installment_sp(
        installment_id=installment_id,
        paid_amount=payload.paid_amount,
        payment_method=payload.payment_method,
    )

@router.post("/{contract_id}/early-settlement")
def early_settlement(contract_id: int, payload: EarlySettlementRequest, _user: dict = Depends(require_admin)) -> dict:
    return contracts_repo.early_settlement_sp(
        contract_id=contract_id,
        interest_discount_percent=payload.interest_discount_percent,
        payment_method=payload.payment_method,
    )

@router.delete("/{contract_id}")
def delete_contract(contract_id: int, _user: dict = Depends(require_admin)) -> dict:
    contracts_repo.attempt_delete_contract(contract_id)
    return {"deleted": False}