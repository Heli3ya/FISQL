from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.security import require_staff, require_admin
from app.repositories import products_repo
from app.schemas.products import ProductCreate, ProductUpdate

router = APIRouter(prefix="/products", tags=["Products"])

@router.get("")
def list_products(active_only: bool = Query(default=False), _user: dict = Depends(require_staff)) -> list[dict]:
    return products_repo.list_products(active_only=active_only)

@router.post("", status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, _user: dict = Depends(require_admin)) -> dict:
    return products_repo.create_product(payload.model_dump())

@router.patch("/{product_id}")
def update_product(product_id: int, payload: ProductUpdate, _user: dict = Depends(require_admin)) -> dict:
    updated = products_repo.update_product(product_id, payload.model_dump(exclude_unset=True))
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message_fa": "کالا یافت نشد.", "message_en": "Product not found."})
    return updated