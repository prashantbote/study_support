"""Initial schema: all tables, pgvector extension, HNSW + GIN indexes.

Creates the schema directly from the current model metadata so the initial
migration can never drift from the models.

Revision ID: 0001
Revises:
Create Date: 2026-08-08

"""
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    from app.db.models import Base

    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    from app.db.models import Base

    Base.metadata.drop_all(bind=op.get_bind())
