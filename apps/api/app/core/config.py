from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import ValidationInfo, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

API_ROOT = Path(__file__).resolve().parents[2]
DEV_SECRET = "athar-dev-session-secret-change-in-production-32chars"


def content_root() -> Path:
    """Repository ``content/`` folder, or the copy baked into the container."""
    for parent in Path(__file__).resolve().parents:
        candidate = parent / "content"
        if (candidate / "simulations").is_dir():
            return candidate
    raise FileNotFoundError("The content/ folder is missing.")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../../.env"), env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"  # development | test | production
    log_level: str = "INFO"

    frontend_url: str = "http://localhost:3010"
    cors_origins: str = "http://localhost:3010,http://127.0.0.1:3010"

    session_secret: str = DEV_SECRET
    session_cookie_name: str = "athar_session"
    session_ttl_hours: int = 168
    cookie_secure: bool = False
    cookie_samesite: str = "lax"
    trust_proxy_headers: bool = False
    trusted_proxy_count: int = 1  # proxies in front of the web app that add to X-Forwarded-For

    database_url: str = f"sqlite:///{(API_ROOT / 'athar.db').as_posix()}"
    storage_root: str = str(API_ROOT / "storage")
    max_upload_size_mb: int = 600
    max_video_minutes: int = 40

    # local: built in, no download · auto: use Ollama when it answers, else local
    ai_llm_provider: str = "local"  # local | openai_compatible | anthropic
    ai_embedding_provider: str = "auto"  # local | auto | ollama | openai_compatible
    ai_stt_provider: str = "faster_whisper"  # faster_whisper | none

    llm_api_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    llm_input_usd_per_mtok: float = 0.0
    llm_output_usd_per_mtok: float = 0.0
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-opus-5-6"

    ollama_url: str = "http://127.0.0.1:11434"
    ollama_embedding_model: str = "qwen3-embedding:0.6b"
    embedding_api_base_url: str = ""
    embedding_api_key: str = ""
    embedding_model: str = ""
    embedding_gate: str = ""  # optional override: certain,strong_cos,strong_words,fair_cos,fair_words

    stt_model: str = "base"  # tiny | base | small | medium: fetched once with `python -m app.cli fetch-speech-model`
    stt_model_dir: str = ""  # default: <storage>/models
    stt_threads: int = 4

    ai_daily_budget_usd: float = 2.0
    ai_requests_per_user_per_hour: int = 60
    ai_max_context_chunks: int = 6

    youtube_api_key: str = ""

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = "ATHAR <no-reply@localhost>"

    worker_enabled: bool = True
    worker_concurrency: int = 1
    seed_demo_accounts: bool = True

    @field_validator("session_secret", "database_url", "storage_root", mode="before")
    @classmethod
    def _empty_keeps_the_default(cls, value: object, info: ValidationInfo) -> object:
        """`NAME=` with nothing after it, as in .env.example, means "not set".

        Taken literally it would sign sessions with an empty secret, give SQLAlchemy an
        empty address and store uploads in whatever folder the server was started from.
        """
        if isinstance(value, str) and not value.strip():
            return cls.model_fields[info.field_name].default
        return value

    @model_validator(mode="after")
    def _refuse_unsafe_production(self) -> Settings:
        if self.app_env == "production":
            problems = []
            if self.session_secret == DEV_SECRET or len(self.session_secret) < 32:
                problems.append("SESSION_SECRET must be a private value of at least 32 characters")
            if not self.cookie_secure:
                problems.append("COOKIE_SECURE must be true")
            if self.seed_demo_accounts:
                problems.append("SEED_DEMO_ACCOUNTS must be false")
            if problems:
                raise ValueError("Refusing to start in production: " + "; ".join(problems))
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def origins(self) -> list[str]:
        items = [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]
        front = self.frontend_url.rstrip("/")
        return items if front in items else [*items, front]

    @property
    def storage_path(self) -> Path:
        path = Path(self.storage_root).resolve()
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
