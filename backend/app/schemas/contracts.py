from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field

class CreateContractRequest(BaseModel):
    customer_id: int = Field(..., ge=1)
    product_id: int = Field(..., ge=1)
    quantity: int = Field(default=1, ge=1, le=1000)
    down_payment: int = Field(default=0, ge=0)
    monthly_interest_rate: Decimal = Field(..., ge=0, le=50)
    installment_count: int = Field(..., ge=1, le=60)
    pay_down_payment_from_wallet: bool = False

class PayInstallmentRequest(BaseModel):
    paid_amount: int = Field(..., gt=0)
    payment_method: Literal["Cash", "Wallet"] = "Cash"

class EarlySettlementRequest(BaseModel):
    interest_discount_percent: Decimal = Field(default=Decimal("50.00"), ge=0, le=100)
    payment_method: Literal["Cash", "Wallet"] = "Cash"