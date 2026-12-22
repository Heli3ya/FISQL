import re
from datetime import date
from typing import Literal
from pydantic import BaseModel, Field, field_validator

class CreateSayadiCheckRequest(BaseModel):
    contract_id: int = Field(..., ge=1)
    installment_id: int | None = Field(default=None, ge=1)
    sayadi_code: str = Field(..., min_length=16, max_length=16)
    bank_name: str = Field(..., min_length=2, max_length=100)
    amount: int = Field(..., gt=0)
    due_date: date

    @field_validator("sayadi_code")
    @classmethod
    def validate_sayadi_code(cls, v: str) -> str:
        cleaned = v.strip()
        if not re.fullmatch(r"\d{16}", cleaned):
            raise ValueError("Sayadi code must be exactly 16 digits.")
        return cleaned

class ProcessCheckRequest(BaseModel):
    new_status: Literal["Passed", "Bounced"]