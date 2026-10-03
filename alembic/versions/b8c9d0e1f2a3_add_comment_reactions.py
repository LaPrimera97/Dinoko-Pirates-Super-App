"""Add comment_reactions table (one emoji reaction per person per comment)

Revision ID: b8c9d0e1f2a3
Revises: a7b8c9d0e1f2
Create Date: 2026-10-03 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'b8c9d0e1f2a3'
down_revision: Union[str, None] = 'a7b8c9d0e1f2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'comment_reactions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('comment_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('comments.id', ondelete='CASCADE'), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=True),
        sa.Column('admin_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('admins.id', ondelete='CASCADE'), nullable=True),
        sa.Column('emoji', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('comment_id', 'user_id', name='uq_reaction_comment_user'),
        sa.UniqueConstraint('comment_id', 'admin_id', name='uq_reaction_comment_admin'),
        sa.CheckConstraint(
            '(user_id IS NOT NULL AND admin_id IS NULL) OR (user_id IS NULL AND admin_id IS NOT NULL)',
            name='ck_reaction_single_actor',
        ),
    )
    op.create_index('ix_comment_reactions_comment_id', 'comment_reactions', ['comment_id'])
    op.execute("ALTER TABLE comment_reactions ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index('ix_comment_reactions_comment_id', table_name='comment_reactions')
    op.drop_table('comment_reactions')
