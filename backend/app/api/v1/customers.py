from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.security import require_staff, require_admin
from app.repositories import customers_repo
from app.schemas.customers import CustomerCreate, CustomerUpdate

router = APIRouter(prefix="/customers", tags=["Customers"])

@router.get("")
def list_customers(
    search: str | None = Query(default=None, max_length=150),
    city: str | None = Query(default=None, max_length=100),
    active_only: bool | None = Query(default=None),
    _user: dict = Depends(require_staff),
) -> list[dict]:
    return customers_repo.list_customers(search=search, city=city, active_only=active_only)

@router.get("/cities")
def list_cities(_user: dict = Depends(require_staff)) -> list[str]:
    return customers_repo.list_cities()

@router.get("/{customer_id}")
def get_customer(customer_id: int, _user: dict = Depends(require_staff)) -> dict:
    customer = customers_repo.get_customer_by_id(customer_id)
    if customer is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message_fa": "مشتری یافت نشد.", "message_en": "Customer not found."})
    return customer

@router.get("/{customer_id}/statement")
def get_statement(customer_id: int, _user: dict = Depends(require_staff)) -> list[dict]:
    return customers_repo.get_customer_statement(customer_id)

@router.post("", status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate, _user: dict = Depends(require_admin)) -> dict:
    return customers_repo.create_customer(payload.model_dump())

@router.patch("/{customer_id}")
def update_customer(customer_id: int, payload: CustomerUpdate, _user: dict = Depends(require_admin)) -> dict:
    updated = customers_repo.update_customer(customer_id, payload.model_dump(exclude_unset=True))
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message_fa": "مشتری یافت نشد.", "message_en": "Customer not found."})
    return updated