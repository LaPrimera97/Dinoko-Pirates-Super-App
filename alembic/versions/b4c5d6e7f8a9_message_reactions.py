"""add message reactions

Revision ID: b4c5d6e7f8a9
Revises: a3b4c5d6e7f8
"""
from alembic import op
import sqlalchemy as sa

revision = 'b4c5d6e7f8a9'
down_revision = 'a3b4c5d6e7f8'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('messages', sa.Column('user_reaction', sa.String(), nullable=True))
    op.add_column('messages', sa.Column('admin_reaction', sa.String(), nullable=True))


def downgrade():
    op.drop_column('messages', 'admin_reaction')
    op.drop_column('messages', 'user_reaction')
