"""cria as contas da área de membros (dlm-area-membros), liberadas pelo checkout

Quem compra a consultoria (checkout do site ou venda manual do dashboard, ambos em paginas.pedidos)
ganha uma conta na área de membros. Quem cria as contas é o próprio serviço da área de membros:
ele olha os pedidos PAGOS de tempos em tempos, cria a conta, libera os produtos e manda por e-mail
o login (o e-mail da compra) e uma senha provisória, que precisa ser trocada no primeiro acesso.

Tudo no schema da área de membros (CURSO_SCHEMA, padrão `area_membros`):
- membros: a conta (e-mail único, senha só como hash scrypt, trocar_senha no primeiro acesso)
- membro_acessos: cada produto liberado, com período (desde/ate). Ligado ao pedido que liberou:
  apagar a venda manual apaga o acesso; estorno/cancelamento marca revogado_em.
- membro_sessoes: logins abertos (o cookie guarda um token; aqui só o hash dele)
- membro_tokens: links de "esqueci minha senha" (só o hash, valem 1 hora, uso único)
- membros_config: liberar_desde = só pedidos pagos a partir deste momento ganham conta sozinhos.
  Começa com a hora desta migração, para quem já comprou antes NÃO receber e-mail de surpresa.
  Para liberar compras antigas: update area_membros.membros_config set liberar_desde = '2026-12-01';

Revision ID: b4e8a2c6f1d9
Revises: a7c2e4b9d1f3
Create Date: 2026-12-15 12:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from config import CURSO_SCHEMA, SCHEMA

revision: str = "b4e8a2c6f1d9"
down_revision: Union[str, Sequence[str], None] = "a7c2e4b9d1f3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

S = CURSO_SCHEMA


def upgrade() -> None:
    op.execute(f'CREATE SCHEMA IF NOT EXISTS "{S}"')
    agora = sa.text("now()")
    uuid = sa.text("gen_random_uuid()")

    op.create_table(
        "membros",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=uuid),
        sa.Column("email", sa.Text(), nullable=False, unique=True, comment="login; sempre minúsculo"),
        sa.Column("nome", sa.Text(), nullable=False),
        sa.Column("telefone", sa.Text(), nullable=True),
        sa.Column("senha_hash", sa.Text(), nullable=True, comment="scrypt$sal$hash; vazio até o e-mail de acesso sair"),
        sa.Column("trocar_senha", sa.Boolean(), server_default=sa.true(), nullable=False,
                  comment="senha provisória: obriga a trocar no próximo login"),
        sa.Column("acesso_enviado_em", sa.DateTime(timezone=True), nullable=True, comment="e-mail com login e senha provisória"),
        sa.Column("ultimo_acesso", sa.DateTime(timezone=True), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.CheckConstraint("email = lower(email)", name="ck_membros_email_minusculo"),
        schema=S,
    )

    op.create_table(
        "membro_acessos",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=uuid),
        sa.Column("membro", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.membros.id", ondelete="CASCADE"), nullable=False),
        sa.Column("produto", sa.Text(), nullable=False, comment="consultoria | planilhas | livro | extras"),
        sa.Column("desde", sa.Date(), nullable=False),
        sa.Column("ate", sa.Date(), nullable=True, comment="vazio = vitalício"),
        sa.Column("pedido", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{SCHEMA}.pedidos.id", ondelete="CASCADE"), nullable=True,
                  comment="pedido que liberou; vazio = liberado à mão"),
        sa.Column("plano", sa.Text(), nullable=True, comment="nome do plano do pedido (Trimestral, Anual em casal...)"),
        sa.Column("revogado_em", sa.DateTime(timezone=True), nullable=True, comment="estorno ou cancelamento do pedido"),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.UniqueConstraint("membro", "produto", "pedido", name="uq_membro_acessos_pedido"),
        schema=S,
    )
    op.create_index("ix_membro_acessos_membro", "membro_acessos", ["membro"], schema=S)
    op.create_index("ix_membro_acessos_pedido", "membro_acessos", ["pedido"], schema=S)

    op.create_table(
        "membro_sessoes",
        sa.Column("token_hash", sa.Text(), primary_key=True, comment="sha256 do token do cookie"),
        sa.Column("membro", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.membros.id", ondelete="CASCADE"), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.Column("expira_em", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ip", sa.Text(), nullable=True),
        sa.Column("user_agent", sa.Text(), nullable=True),
        schema=S,
    )
    op.create_index("ix_membro_sessoes_membro", "membro_sessoes", ["membro"], schema=S)

    op.create_table(
        "membro_tokens",
        sa.Column("token_hash", sa.Text(), primary_key=True, comment="sha256 do token do link"),
        sa.Column("membro", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.membros.id", ondelete="CASCADE"), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.Column("expira_em", sa.DateTime(timezone=True), nullable=False),
        sa.Column("usado_em", sa.DateTime(timezone=True), nullable=True),
        schema=S,
    )
    op.create_index("ix_membro_tokens_membro", "membro_tokens", ["membro"], schema=S)

    op.create_table(
        "membros_config",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("liberar_desde", sa.DateTime(timezone=True), nullable=False,
                  comment="só pedidos pagos a partir daqui ganham conta automaticamente"),
        sa.CheckConstraint("id = 1", name="ck_membros_config_linha_unica"),
        schema=S,
    )
    op.execute(f'INSERT INTO "{S}".membros_config (id, liberar_desde) VALUES (1, now())')


def downgrade() -> None:
    for t in ("membros_config", "membro_tokens", "membro_sessoes", "membro_acessos", "membros"):
        op.drop_table(t, schema=S)
