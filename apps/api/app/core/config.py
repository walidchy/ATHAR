from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "ATHAR — أثر"
    debug: bool = True
    log_level: str = "INFO"

    frontend_url: str = "http://localhost:3000"
    backend_url: str = "http://localhost:8000"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    session_secret: str = "athar-dev-session-secret-change-in-production-32chars"
    session_cookie_name: str = "athar_session"
    session_ttl_hours: int = 168
    cookie_secure: bool = False
    cookie_samesite: str = "lax"

    database_url: str = "sqlite:///./athar_dev.db"
    redis_url: str = ""

    storage_root: str = "./storage"
    max_upload_size_mb: int = 25

    ai_llm_provider: str = "local"  # local | openai_compatible
    ai_embedding_provider: str = "local"  # local | openai_compatible
    ai_stt_provider: str = "unavailable"  # unavailable | faster_whisper

    llm_api_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    embedding_api_base_url: str = ""
    embedding_api_key: str = ""
    embedding_model: str = ""

    ai_daily_budget_usd: float = 5.0
    ai_requests_per_user_per_hour: int = 60
    ai_max_context_chunks: int = 6

    youtube_api_key: str = ""

    enable_in_process_worker: bool = True
    worker_concurrency: int = 2
    seed_demo_accounts: bool = True

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        if self.frontend_url and self.frontend_url not in origins:
            origins.append(self.frontend_url)
        return origins

    @property
    def storage_path(self) -> Path:
        p = Path(self.storage_root).resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
