"""Add ON DELETE CASCADE to likes/comments FKs referencing posts and comments

Revision ID: d3f8a1c92b47
Revises: 5e73ca64ed5d
Create Date: 2026-09-03 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision: str = 'd3f8a1c92b47'
down_revision: Union[str, None] = '5e73ca64ed5d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _fk_name(inspector, table, columns):
    for fk in inspector.get_foreign_keys(table):
        if fk['constrained_columns'] == columns:
            return fk['name']
    raise RuntimeError(f"Could not find FK on {table}{columns}")


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)

    fk = _fk_name(inspector, 'likes', ['post_id'])
    op.drop_constraint(fk, 'likes', type_='foreignkey')
    op.create_foreign_key(
        'likes_post_id_fkey', 'likes', 'posts', ['post_id'], ['id'], ondelete='CASCADE'
    )

    fk = _fk_name(inspector, 'comments', ['post_id'])
    op.drop_constraint(fk, 'comments', type_='foreignkey')
    op.create_foreign_key(
        'comments_post_id_fkey', 'comments', 'posts', ['post_id'], ['id'], ondelete='CASCADE'
    )

    fk = _fk_name(inspector, 'comments', ['parent_comment_id'])
    op.drop_constraint(fk, 'comments', type_='foreignkey')
    op.create_foreign_key(
        'comments_parent_comment_id_fkey', 'comments', 'comments', ['parent_comment_id'], ['id'], ondelete='CASCADE'
    )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)

    fk = _fk_name(inspector, 'likes', ['post_id'])
    op.drop_constraint(fk, 'likes', type_='foreignkey')
    op.create_foreign_key('likes_post_id_fkey', 'likes', 'posts', ['post_id'], ['id'])

    fk = _fk_name(inspector, 'comments', ['post_id'])
    op.drop_constraint(fk, 'comments', type_='foreignkey')
    op.create_foreign_key('comments_post_id_fkey', 'comments', 'posts', ['post_id'], ['id'])

    fk = _fk_name(inspector, 'comments', ['parent_comment_id'])
    op.drop_constraint(fk, 'comments', type_='foreignkey')
    op.create_foreign_key('comments_parent_comment_id_fkey', 'comments', 'comments', ['parent_comment_id'], ['id'])
