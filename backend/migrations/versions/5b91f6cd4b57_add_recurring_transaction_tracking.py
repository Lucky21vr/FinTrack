
"""add recurring transaction tracking

Revision ID: 5b91f6cd4b57
Revises: fde85d74ecf7
Create Date: 2026-12-08 16:55:24.233271
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '5b91f6cd4b57'
down_revision: Union[str, Sequence[str], None] = 'fde85d74ecf7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('transactions', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('recurring_transaction_id', sa.Integer(), nullable=True)
        )

        batch_op.create_unique_constraint(
            'uq_recurring_occurrence_date',
            ['recurring_transaction_id', 'transaction_date']
        )

        batch_op.create_foreign_key(
            'fk_transactions_recurring_transaction_id_recurring_transactions',
            'recurring_transactions',
            ['recurring_transaction_id'],
            ['id'],
            ondelete='SET NULL'
        )


def downgrade() -> None:
    with op.batch_alter_table('transactions', schema=None) as batch_op:
        batch_op.drop_constraint(
            'fk_transactions_recurring_transaction_id_recurring_transactions',
            type_='foreignkey'
        )

        batch_op.drop_constraint(
            'uq_recurring_occurrence_date',
            type_='unique'
        )

        batch_op.drop_column('recurring_transaction_id')
