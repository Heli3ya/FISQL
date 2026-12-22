from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "FiSQL — Financial Credit & Sayadi Core"
    APP_ENV: str = "development"
    DEBUG: bool = False
    API_PREFIX: str = "/api/v1"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000"

    # SQL Server
    DB_DRIVER: str = "ODBC Driver 17 for SQL Server"
    DB_SERVER: str = "localhost"
    DB_NAME: str = "FinancialCreditDB"
    DB_TRUSTED_CONNECTION: bool = True
    DB_USERNAME: str = ""
    DB_PASSWORD: str = ""
    DB_TRUST_SERVER_CERTIFICATE: bool = True
    DB_TIMEOUT_SECONDS: int = 10

    # Security
    AUTH_ENABLED: bool = True
    JWT_SECRET_KEY: str = "dev-only-change-this-in-env-file-immediately"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 480
    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD_HASH: str = ""
    VIEWER_USERNAME: str = "auditor"
    VIEWER_PASSWORD_HASH: str = ""
    CUSTOMER_USERNAME: str = "heliya"
    CUSTOMER_PASSWORD_HASH: str = ""
    CUSTOMER_ID: int = 18
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 180
    LOGIN_RATE_LIMIT_PER_MINUTE: int = 15

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def odbc_connection_string(self) -> str:
        parts = [
            f"DRIVER={{{self.DB_DRIVER}}}",
            f"SERVER={self.DB_SERVER}",
            f"DATABASE={self.DB_NAME}",
        ]
        if self.DB_TRUSTED_CONNECTION:
            parts.append("Trusted_Connection=yes")
        else:
            parts.append(f"UID={self.DB_USERNAME}")
            parts.append(f"PWD={self.DB_PASSWORD}")
        if self.DB_TRUST_SERVER_CERTIFICATE:
            parts.append("TrustServerCertificate=yes")
        return ";".join(parts) + ";"


@lru_cache
def get_settings() -> Settings:
    return Settings()