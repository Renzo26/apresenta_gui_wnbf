"""cria os pedidos do checkout da consultoria (Asaas)

Checkout interno /checkout/<plano> (página /consultoria), cobrado pelo Asaas (Pix ou cartão):
- pedidos: um por tentativa de compra, gravado ANTES de chamar o Asaas (auditoria) e atualizado pelo webhook.
  O preço é sempre o do servidor (src/lib/consultoria.ts). O CPF e os dados do cartão não ficam aqui:
  o CPF vai só para o cadastro do cliente no Asaas e o cartão vai direto para a cobrança.
- asaas_eventos: cada evento do webhook do Asaas, para nunca processar o mesmo duas vezes (o Asaas reenvia).

Revision ID: f3b8d1c6a2e9
Revises: e1a9c3f5b7d2
Create Date: 2026-12-03 12:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from config import SCHEMA

revision: str = "f3b8d1c6a2e9"
down_revision: Union[str, Sequence[str], None] = "e1a9c3f5b7d2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    agora = sa.text("now()")
    op.create_table(
        "pedidos",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("chave", sa.Text(), nullable=True, unique=True, comment="Idempotency-Key do navegador: clique repetido não cobra 2x"),
        sa.Column("produto", sa.Text(), nullable=False, comment="trimestral | semestral | anual | semestral-casal"),
        sa.Column("produto_nome", sa.Text(), nullable=False),
        sa.Column("forma", sa.Text(), nullable=False, comment="pix | cartao"),
        sa.Column("parcelas", sa.Integer(), server_default="1", nullable=False),
        sa.Column("valor", sa.Numeric(10, 2), nullable=False, comment="total cobrado (com juros, se houver)"),
        sa.Column("status", sa.Text(), server_default="PENDENTE", nullable=False,
                  comment="PENDENTE | PAGO | RECUSADO | EXPIRADO | CANCELADO | ESTORNADO"),
        sa.Column("nome", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("telefone", sa.Text(), nullable=False, comment="só dígitos, com DDD"),
        sa.Column("segunda_pessoa", postgresql.JSONB(), nullable=True, comment="plano em casal: nome, e-mail e telefone da pessoa 2"),
        sa.Column("asaas_cliente", sa.Text(), nullable=True),
        sa.Column("asaas_cobranca", sa.Text(), nullable=True, index=True),
        sa.Column("asaas_parcelamento", sa.Text(), nullable=True, index=True),
        sa.Column("cartao_bandeira", sa.Text(), nullable=True),
        sa.Column("cartao_final", sa.Text(), nullable=True),
        sa.Column("erro", sa.Text(), nullable=True, comment="motivo da recusa devolvido pelo Asaas"),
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
        sa.Column("aceite_em", sa.DateTime(timezone=True), nullable=False, comment="aceite dos termos no checkout"),
        sa.Column("pago_em", sa.DateTime(timezone=True), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        schema=SCHEMA,
    )
    op.create_index("ix_pedidos_status_criado", "pedidos", ["status", "criado_em"], schema=SCHEMA)
    op.create_index("ix_pedidos_email", "pedidos", ["email"], schema=SCHEMA)

    op.create_table(
        "asaas_eventos",
        sa.Column("id", sa.Text(), primary_key=True, comment="id do evento no Asaas (ou evento:cobrança:status)"),
        sa.Column("evento", sa.Text(), nullable=False),
        sa.Column("cobranca", sa.Text(), nullable=True),
        sa.Column("recebido_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        schema=SCHEMA,
    )


def downgrade() -> None:
    op.drop_table("asaas_eventos", schema=SCHEMA)
    op.drop_index("ix_pedidos_email", table_name="pedidos", schema=SCHEMA)
    op.drop_index("ix_pedidos_status_criado", table_name="pedidos", schema=SCHEMA)
    op.drop_table("pedidos", schema=SCHEMA)
