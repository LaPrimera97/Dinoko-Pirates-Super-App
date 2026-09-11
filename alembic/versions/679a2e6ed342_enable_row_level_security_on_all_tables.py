"""enable_row_level_security_on_all_tables
Revision ID: 679a2e6ed342
Revises: d3f8a1c92b47
Create Date: 2026-09-11 08:30:40.537572
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
# revision identifiers, used by Alembic.
revision: str = '679a2e6ed342'
down_revision: Union[str, None] = 'd3f8a1c92b47'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = [
    "comments",
    "posts",
    "messages",
    "statuses",
    "likes",
    "alembic_version",
    "users",
    "admins",
]


def upgrade() -> None:
    for table in TABLES:
        op.execute(f'ALTER TABLE public."{table}" ENABLE ROW LEVEL SECURITY;')


def downgrade() -> None:
    for table in TABLES:
        op.execute(f'ALTER TABLE public."{table}" DISABLE ROW LEVEL SECURITY;')
