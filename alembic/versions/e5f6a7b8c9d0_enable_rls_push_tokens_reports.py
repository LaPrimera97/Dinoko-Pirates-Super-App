"""Enable RLS on push_tokens and reports (created after the original RLS lockdown)

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-10-01 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op

revision: str = 'e5f6a7b8c9d0'
down_revision: Union[str, None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE reports ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.execute("ALTER TABLE push_tokens DISABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE reports DISABLE ROW LEVEL SECURITY")
