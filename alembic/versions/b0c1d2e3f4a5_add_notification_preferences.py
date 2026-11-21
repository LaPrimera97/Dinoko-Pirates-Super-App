from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "b0c1d2e3f4a5"
down_revision = "a9b0c1d2e3f4"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "notification_preferences",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("messages", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("comment_replies", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("events", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("orders", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.execute("ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_table("notification_preferences")
