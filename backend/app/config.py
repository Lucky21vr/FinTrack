from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator


class Settings(BaseSettings):
    APP_NAME: str = "FinTrack"
    APP_VERSION: str = "1.1.0"
    DEBUG: bool = True
    SQL_ECHO: bool = False

    # Local development database
    DATABASE_URL: str = "sqlite:///./fintrack_dev.db"

    # Development-only secret (override via .env in production)
    SECRET_KEY: str = "development-only-change-this-secret"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Single origin or comma-separated list of allowed origins
    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = ""

    # Upload limits
    MAX_CSV_UPLOAD_BYTES: int = 2 * 1024 * 1024  # 2 MB
    MAX_CSV_IMPORT_ROWS: int = 1000

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"
    )

    @property
    def cors_origins(self) -> list[str]:
        raw = self.CORS_ORIGINS.strip() or self.FRONTEND_URL
        origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
        # Include 127.0.0.1 equivalent automatically in dev if localhost is used
        if self.DEBUG:
            extras: list[str] = []
            for origin in origins:
                if "localhost" in origin:
                    alt = origin.replace("localhost", "127.0.0.1")
                    if alt not in origins and alt not in extras:
                        extras.append(alt)
            origins.extend(extras)
        return origins

    @model_validator(mode="after")
    def validate_settings(self):
        if self.ACCESS_TOKEN_EXPIRE_MINUTES <= 0:
            raise ValueError(
                "ACCESS_TOKEN_EXPIRE_MINUTES must be greater than zero."
            )

        if not self.DEBUG:
            if self.SECRET_KEY == "development-only-change-this-secret":
                raise ValueError(
                    "Set a strong SECRET_KEY before production deployment."
                )

            if len(self.SECRET_KEY) < 32:
                raise ValueError(
                    "Production SECRET_KEY must contain at least 32 characters."
                )

        return self


settings = Settings()
