"""add merch catalogue tables

Revision ID: d6e7f8a9b0c1
Revises: c5d6e7f8a9b0
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = 'd6e7f8a9b0c1'
down_revision = 'c5d6e7f8a9b0'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'products',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('price_cents', sa.Integer(), nullable=False),
        sa.Column('image_url', sa.String(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()')),
        sa.CheckConstraint('price_cents >= 0', name='ck_product_price_nonneg'),
    )
    op.execute('ALTER TABLE products ENABLE ROW LEVEL SECURITY')

    op.create_table(
        'product_variants',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('product_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('products.id', ondelete='CASCADE'), nullable=False),
        sa.Column('label', sa.String(), nullable=False),
        sa.Column('stock', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('position', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()')),
        sa.UniqueConstraint('product_id', 'label', name='uq_variant_product_label'),
        sa.CheckConstraint('stock >= 0', name='ck_variant_stock_nonneg'),
    )
    op.create_index('ix_product_variants_product_id', 'product_variants', ['product_id'])
    op.execute('ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY')

    op.create_table(
        'shipping_rates',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('method', sa.String(), nullable=False),
        sa.Column('label', sa.String(), nullable=False),
        sa.Column('price_cents', sa.Integer(), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()')),
        sa.UniqueConstraint('method', 'label', name='uq_shipping_method_label'),
        sa.CheckConstraint('price_cents >= 0', name='ck_shipping_price_nonneg'),
    )
    op.execute('ALTER TABLE shipping_rates ENABLE ROW LEVEL SECURITY')


def downgrade():
    op.drop_table('shipping_rates')
    op.drop_index('ix_product_variants_product_id', table_name='product_variants')
    op.drop_table('product_variants')
    op.drop_table('products')
