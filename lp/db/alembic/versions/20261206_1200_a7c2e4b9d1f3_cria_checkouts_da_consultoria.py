"""guarda os dados da etapa 1 do checkout da consultoria (checkouts abandonados)

O checkout /checkout/<plano> tem 2 etapas: 1) dados da pessoa, 2) forma de pagamento.
Ao clicar em "Continuar" na etapa 1, os dados vão para checkouts, mesmo que a pessoa não pague.
- checkouts: um por pessoa/plano que chegou ao checkout. O CPF não é gravado (vai só para o Asaas).
- pedidos.checkout: liga a tentativa de pagamento ao checkout. Abandonado = checkout sem pedido PAGO.

Revision ID: a7c2e4b9d1f3
Revises: f3b8d1c6a2e9
Create Date: 2026-12-06 12:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from config import SCHEMA

revision: str = "a7c2e4b9d1f3"
down_revision: Union[str, Sequence[str], None] = "f3b8d1c6a2e9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    agora = sa.text("now()")
    op.create_table(
        "checkouts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("produto", sa.Text(), nullable=False, comment="trimestral | semestral | anual | semestral-casal"),
        sa.Column("produto_nome", sa.Text(), nullable=False),
        sa.Column("nome", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("telefone", sa.Text(), nullable=False, comment="só dígitos, com DDD"),
        sa.Column("segunda_pessoa", postgresql.JSONB(), nullable=True, comment="plano em casal: nome, e-mail e telefone da pessoa 2"),
        sa.Column("utm_source", sa.Text(), nullable=True),
        sa.Column("utm_medium", sa.Text(), nullable=True),
        sa.Column("utm_campaign", sa.Text(), nullable=True),
        sa.Column("utm_content", sa.Text(), nullable=True),
        sa.Column("utm_term", sa.Text(), nullable=True),
        sa.Column("parametros", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb"), nullable=False),
        sa.Column("fbp", sa.Text(), nullable=True),
        sa.Column("fbc", sa.Text(), nullable=True),
        sa.Column("url", sa.Text(), nullable=True),
        sa.Column("ip", sa.Text(), nullable=True),
        sa.Column("user_agent", sa.Text(), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        schema=SCHEMA,
    )
    op.create_index("ix_checkouts_criado", "checkouts", ["criado_em"], schema=SCHEMA)
    op.create_index("ix_checkouts_email", "checkouts", ["email"], schema=SCHEMA)
    op.add_column(
        "pedidos",
        sa.Column("checkout", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{SCHEMA}.checkouts.id", ondelete="SET NULL"), nullable=True),
        schema=SCHEMA,
    )
    op.create_index("ix_pedidos_checkout", "pedidos", ["checkout"], schema=SCHEMA)


def downgrade() -> None:
    op.drop_index("ix_pedidos_checkout", table_name="pedidos", schema=SCHEMA)
    op.drop_column("pedidos", "checkout", schema=SCHEMA)
    op.drop_index("ix_checkouts_email", table_name="checkouts", schema=SCHEMA)
    op.drop_index("ix_checkouts_criado", table_name="checkouts", schema=SCHEMA)
    op.drop_table("checkouts", schema=SCHEMA)
