"""Local, free embeddings via fastembed (no API key, CPU-friendly)."""

from fastembed import TextEmbedding

from app.core.config import settings

_model: TextEmbedding | None = None


def _get_model() -> TextEmbedding:
    global _model
    if _model is None:
        _model = TextEmbedding(model_name=settings.embedding_model)
    return _model


def embed_texts(texts: list[str]) -> list[list[float]]:
    return [vec.tolist() for vec in _get_model().embed(texts, batch_size=32)]


def embed_query(text: str) -> list[float]:
    # bge models perform better on retrieval queries with this prefix.
    return embed_texts([f"Represent this sentence for searching relevant passages: {text}"])[0]
