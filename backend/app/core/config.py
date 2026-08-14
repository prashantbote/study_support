from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Database
    database_url: str = "postgresql+asyncpg://studyapp:studyapp@localhost:5432/studyapp"
    database_url_sync: str = "postgresql+psycopg2://studyapp:studyapp@localhost:5432/studyapp"

    # Redis / Celery
    redis_url: str = "redis://localhost:6379/0"

    # MinIO
    minio_endpoint: str = "localhost:9000"
    minio_public_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "study-materials"
    minio_secure: bool = False

    # Auth
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expires_minutes: int = 10080  # 7 days

    # LLM
    groq_api_key: str = ""
    groq_fast_model: str = "llama-3.1-8b-instant"
    groq_smart_model: str = "llama-3.3-70b-versatile"
    # Requests-per-minute / tokens-per-minute budgets kept slightly under
    # Groq free-tier limits so we back off before hitting 429s.
    groq_rpm_limit: int = 28
    groq_tpm_limit: int = 5500

    # Embeddings
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_dim: int = 384

    # Web search
    tavily_api_key: str = ""

    # CORS
    cors_origins: str = "http://localhost:3000"

    @staticmethod
    def _normalize_pg_url(url: str, driver: str) -> str:
        """Strip any postgresql driver prefix and apply the correct one.

        Handles all variants a user might paste:
          - postgresql://...          (plain, from Supabase / Railway)
          - postgres://...            (Heroku-style alias)
          - postgresql+asyncpg://...  (async driver — wrong for sync engine)
          - postgresql+psycopg2://... (sync driver — wrong for async engine)
          - postgresql+asyncpg2://... (typo / garbled URL)
        """
        import re
        # Strip everything up to and including the first "://"
        rest = re.sub(r"^[^:]+://", "", url)
        return f"postgresql+{driver}://{rest}"

    def model_post_init(self, __context: object) -> None:
        """Force the correct SQLAlchemy driver on both database URLs.

        DATABASE_URL      → always postgresql+asyncpg://  (async engine)
        DATABASE_URL_SYNC → always postgresql+psycopg2:// (sync engine / Celery)

        This runs regardless of what prefix the URL already has, so
        copy-pasting any variant from Supabase, Railway, or Render just works.
        """
        object.__setattr__(
            self, "database_url",
            self._normalize_pg_url(self.database_url, "asyncpg"),
        )
        object.__setattr__(
            self, "database_url_sync",
            self._normalize_pg_url(self.database_url_sync, "psycopg2"),
        )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
