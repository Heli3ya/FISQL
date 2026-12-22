from pydantic import BaseModel, Field

class SqlInjectionProbeRequest(BaseModel):
    payload: str = Field(..., min_length=1, max_length=200)

class DuplicateCheckProbeRequest(BaseModel):
    sayadi_code: str | None = Field(default=None, max_length=16)