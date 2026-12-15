"""cria módulos e materiais da área de membros (conteúdo publicado pelo admin)

O admin da área de membros monta os conteúdos sem mexer no código:
- modulos: agrupam materiais numa seção da área (consultoria | planilhas | extras), com título,
  descrição, capa, ordem e publicado (rascunho não aparece para os alunos).
- materiais: itens do módulo. tipo arquivo (PDF, planilha...), video (enviado ou link do
  YouTube/Vimeo/Panda) ou link. Cada um com título, descrição, capa, ordem e publicado.
- arquivos: tudo que foi enviado (capas, PDFs, planilhas, vídeos). O arquivo em si fica no disco
  do serviço (volume /data/uploads), com o id como nome; aqui ficam nome original, tipo e tamanho.
- membros.admin: quem pode abrir o painel /admin.

Revision ID: c7d3f1a9e2b5
Revises: b4e8a2c6f1d9
Create Date: 2026-12-15 18:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from config import CURSO_SCHEMA

revision: str = "c7d3f1a9e2b5"
down_revision: Union[str, Sequence[str], None] = "b4e8a2c6f1d9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

S = CURSO_SCHEMA


def upgrade() -> None:
    agora = sa.text("now()")
    uuid = sa.text("gen_random_uuid()")

    op.add_column("membros", sa.Column("admin", sa.Boolean(), server_default=sa.false(), nullable=False,
                                       comment="pode abrir o painel /admin (módulos e materiais)"), schema=S)

    op.create_table(
        "arquivos",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=uuid,
                  comment="também é o nome do arquivo no disco (UPLOADS_DIR)"),
        sa.Column("nome", sa.Text(), nullable=False, comment="nome original, usado no download"),
        sa.Column("mime", sa.Text(), nullable=False),
        sa.Column("tamanho", sa.BigInteger(), nullable=False),
        sa.Column("enviado_por", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.membros.id", ondelete="SET NULL"), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        schema=S,
    )

    op.create_table(
        "modulos",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=uuid),
        sa.Column("secao", sa.Text(), nullable=False, comment="consultoria | planilhas | extras (quem tem o produto vê)"),
        sa.Column("titulo", sa.Text(), nullable=False),
        sa.Column("descricao", sa.Text(), server_default="", nullable=False),
        sa.Column("capa", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.arquivos.id", ondelete="SET NULL"), nullable=True),
        sa.Column("ordem", sa.Integer(), server_default="0", nullable=False),
        sa.Column("publicado", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.CheckConstraint("secao in ('consultoria', 'planilhas', 'extras')", name="ck_modulos_secao"),
        schema=S,
    )
    op.create_index("ix_modulos_secao", "modulos", ["secao", "ordem"], schema=S)

    op.create_table(
        "materiais",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=uuid),
        sa.Column("modulo", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.modulos.id", ondelete="CASCADE"), nullable=False),
        sa.Column("tipo", sa.Text(), nullable=False, comment="arquivo | video | link"),
        sa.Column("titulo", sa.Text(), nullable=False),
        sa.Column("descricao", sa.Text(), server_default="", nullable=False),
        sa.Column("capa", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.arquivos.id", ondelete="SET NULL"), nullable=True),
        sa.Column("arquivo", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.arquivos.id", ondelete="SET NULL"), nullable=True,
                  comment="arquivo enviado (PDF, planilha, vídeo mp4)"),
        sa.Column("url", sa.Text(), nullable=True, comment="vídeo do YouTube/Vimeo/Panda ou link externo"),
        sa.Column("duracao_min", sa.Integer(), nullable=True),
        sa.Column("ordem", sa.Integer(), server_default="0", nullable=False),
        sa.Column("publicado", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.CheckConstraint("tipo in ('arquivo', 'video', 'link')", name="ck_materiais_tipo"),
        schema=S,
    )
    op.create_index("ix_materiais_modulo", "materiais", ["modulo", "ordem"], schema=S)


def downgrade() -> None:
    op.drop_table("materiais", schema=S)
    op.drop_table("modulos", schema=S)
    op.drop_table("arquivos", schema=S)
    op.drop_column("membros", "admin", schema=S)
