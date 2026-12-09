
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator


class Settings(BaseSettings):
    APP_NAME: str = "FinTrack"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    # Local development database
    DATABASE_URL: str = "sqlite:///./fintrack_dev.db"

    # Development-only secret
    SECRET_KEY: str = "development-only-change-this-secret"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    FRONTEND_URL: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"
    )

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
