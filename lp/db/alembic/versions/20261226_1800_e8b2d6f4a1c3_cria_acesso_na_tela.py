"""cria o acesso mostrado na tela de confirmação do checkout

Quando a área de membros gera a senha provisória de uma conta nova (e manda o e-mail), ela guarda a
senha aqui por 24 horas para a tela de "pagamento confirmado" do site mostrar o login e a senha na hora.
A tela só mostra enquanto a conta ainda não trocou a senha provisória (membros.trocar_senha); a área
apaga as linhas vencidas a cada rodada.

Revision ID: e8b2d6f4a1c3
Revises: d5a9c3e7f2b1
Create Date: 2026-12-26 18:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from config import CURSO_SCHEMA

revision: str = "e8b2d6f4a1c3"
down_revision: Union[str, Sequence[str], None] = "d5a9c3e7f2b1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

S = CURSO_SCHEMA


def upgrade() -> None:
    op.create_table(
        "acesso_na_tela",
        sa.Column("membro", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.membros.id", ondelete="CASCADE"),
                  primary_key=True),
        sa.Column("senha", sa.Text(), nullable=False, comment="senha provisória, igual à do e-mail de acesso"),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("expira_em", sa.DateTime(timezone=True), server_default=sa.text("now() + interval '24 hours'"),
                  nullable=False),
        schema=S,
    )


def downgrade() -> None:
    op.drop_table("acesso_na_tela", schema=S)
