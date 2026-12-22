from typing import Literal
from pydantic import BaseModel, Field

class WalletOperationRequest(BaseModel):
    operation: Literal["Deposit", "Withdraw", "Refund"]
    amount: int = Field(..., gt=0, le=100_000_000_000_000)
    description: str | None = Field(default=None, max_length=300)