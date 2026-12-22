from fastapi import APIRouter, Depends, Query
from app.core.security import require_staff, require_admin
from app.repositories import wallets_repo
from app.schemas.wallets import WalletOperationRequest

router = APIRouter(prefix="/wallets", tags=["Wallets"])

@router.get("")
def list_wallets(_user: dict = Depends(require_staff)) -> list[dict]:
    return wallets_repo.list_wallets()

@router.get("/transactions")
def list_transactions(
    customer_id: int | None = Query(default=None, ge=1),
    limit: int = Query(default=100, ge=1, le=500),
    _user: dict = Depends(require_staff),
) -> list[dict]:
    return wallets_repo.get_wallet_transactions(customer_id=customer_id, limit=limit)

@router.post("/{customer_id}/operate")
def operate_wallet(customer_id: int, payload: WalletOperationRequest, _user: dict = Depends(require_admin)) -> dict:
    return wallets_repo.operate_wallet(customer_id, payload.operation, payload.amount, payload.description)

@router.delete("/transactions/{transaction_id}")
def delete_transaction(transaction_id: int, _user: dict = Depends(require_admin)) -> dict:
    wallets_repo.attempt_delete_wallet_transaction(transaction_id)
    return {"deleted": False}