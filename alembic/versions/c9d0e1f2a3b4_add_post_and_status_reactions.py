"""Add post_reactions and status_reactions, copy existing likes into post_reactions as hearts

Revision ID: c9d0e1f2a3b4
Revises: b8c9d0e1f2a3
Create Date: 2026-10-03 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'c9d0e1f2a3b4'
down_revision: Union[str, None] = 'b8c9d0e1f2a3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'post_reactions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('post_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('posts.id', ondelete='CASCADE'), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('emoji', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('post_id', 'user_id', name='uq_post_reaction_user'),
    )
    op.create_index('ix_post_reactions_post_id', 'post_reactions', ['post_id'])
    op.execute("ALTER TABLE post_reactions ENABLE ROW LEVEL SECURITY")

    op.create_table(
        'status_reactions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('status_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('statuses.id', ondelete='CASCADE'), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('emoji', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('status_id', 'user_id', name='uq_status_reaction_user'),
    )
    op.create_index('ix_status_reactions_status_id', 'status_reactions', ['status_id'])
    op.execute("ALTER TABLE status_reactions ENABLE ROW LEVEL SECURITY")

    op.execute(
        sa.text(
            "INSERT INTO post_reactions (id, post_id, user_id, emoji, created_at) "
            "SELECT gen_random_uuid(), post_id, user_id, :emoji, created_at FROM likes "
            "ON CONFLICT DO NOTHING"
        ).bindparams(emoji="\u2764\ufe0f")
    )


def downgrade() -> None:
    op.drop_index('ix_status_reactions_status_id', table_name='status_reactions')
    op.drop_table('status_reactions')
    op.drop_index('ix_post_reactions_post_id', table_name='post_reactions')
    op.drop_table('post_reactions')
