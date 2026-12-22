import re
from pydantic import BaseModel, Field, field_validator

class CustomerCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    national_code: str = Field(..., min_length=10, max_length=10)
    mobile: str = Field(..., min_length=10, max_length=15)
    city: str = Field(..., min_length=2, max_length=100)
    credit_limit: int = Field(..., ge=0)
    is_active: bool = True
    guarantor_id: int | None = Field(default=None, ge=1)

    @field_validator("national_code")
    @classmethod
    def validate_national_code(cls, v: str) -> str:
        if not re.fullmatch(r"\d{10}", v.strip()):
            raise ValueError("National code must be exactly 10 digits.")
        return v.strip()

    @field_validator("mobile")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        cleaned = v.strip()
        if not re.fullmatch(r"[\d+]{10,15}", cleaned):
            raise ValueError("Mobile number must contain 10 to 15 digits.")
        return cleaned

class CustomerUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    mobile: str | None = Field(default=None, min_length=10, max_length=15)
    city: str | None = Field(default=None, min_length=2, max_length=100)
    credit_limit: int | None = Field(default=None, ge=0)
    is_active: bool | None = None
    guarantor_id: int | None = Field(default=None, ge=1)
    clear_guarantor: bool = False

    @field_validator("mobile")
    @classmethod
    def validate_mobile(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not re.fullmatch(r"[\d+]{10,15}", cleaned):
            raise ValueError("Mobile number must contain 10 to 15 digits.")
        return cleaned