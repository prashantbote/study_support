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
    groq_smart_model: str = "openai/gpt-oss-120b"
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

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
