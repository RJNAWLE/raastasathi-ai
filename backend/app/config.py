"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Runtime settings for RaastaSathi AI backend."""

    app_env: str = "development"
    app_name: str = "RaastaSathi AI"
    app_port: int = 8000
    cors_origins: str = "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173"

    # Google Gemini API (kept strictly server-side)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-lite-preview"

    # Database URL (PostgreSQL in production/Docker, SQLite fallback locally)
    database_url: str = f"sqlite:///{(BASE_DIR / 'raastasathi_local.db').as_posix()}"

    # Transport dataset paths
    verified_data_dir: str = str(BASE_DIR / "data" / "verified")
    sample_data_path: str = str(BASE_DIR / "data" / "sample_pmpml_demo.json")
    allow_sample_demo_data: bool = True

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
