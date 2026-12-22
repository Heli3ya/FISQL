from pydantic import BaseModel, Field

class ProductCreate(BaseModel):
    product_name: str = Field(..., min_length=2, max_length=200)
    cash_price: int = Field(..., gt=0)
    stock_qty: int = Field(..., ge=0)
    is_active: bool = True

class ProductUpdate(BaseModel):
    product_name: str | None = Field(default=None, min_length=2, max_length=200)
    cash_price: int | None = Field(default=None, gt=0)
    stock_qty: int | None = Field(default=None, ge=0)
    is_active: bool | None = None