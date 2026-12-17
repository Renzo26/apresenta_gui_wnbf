"""cria os registros de treino das planilhas interativas da área de membros

As planilhas de treino viram programas interativos na área de membros (o conteúdo do programa fica
no código da área; aqui só o que cada aluno registra):
- treino_programas: onde o aluno está em cada programa (mesociclo e semana) e a variação que ele
  escolheu para cada exercício (principal, máquina ou simples).
- treino_series: carga, repetições e RIR de cada série, por mesociclo, semana, sessão e exercício.
- treino_sessoes: sessões marcadas como concluídas.

Revision ID: d5a9c3e7f2b1
Revises: c7d3f1a9e2b5
Create Date: 2026-12-17 18:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from config import CURSO_SCHEMA

revision: str = "d5a9c3e7f2b1"
down_revision: Union[str, Sequence[str], None] = "c7d3f1a9e2b5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

S = CURSO_SCHEMA


def upgrade() -> None:
    agora = sa.text("now()")
    membro = lambda: sa.Column(  # noqa: E731
        "membro", postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{S}.membros.id", ondelete="CASCADE"), nullable=False
    )

    op.create_table(
        "treino_programas",
        membro(),
        sa.Column("programa", sa.Text(), nullable=False, comment="id do programa no código (ex.: feminino-3-dias)"),
        sa.Column("meso", sa.SmallInteger(), server_default="1", nullable=False),
        sa.Column("semana", sa.SmallInteger(), server_default="1", nullable=False),
        sa.Column("variacoes", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb"), nullable=False,
                  comment="exercício -> maquina | simples (sem chave = exercício principal)"),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.PrimaryKeyConstraint("membro", "programa"),
        sa.CheckConstraint("meso between 1 and 20 and semana between 1 and 52", name="ck_treino_programas_posicao"),
        schema=S,
    )

    op.create_table(
        "treino_series",
        membro(),
        sa.Column("programa", sa.Text(), nullable=False),
        sa.Column("meso", sa.SmallInteger(), nullable=False),
        sa.Column("semana", sa.SmallInteger(), nullable=False),
        sa.Column("sessao", sa.SmallInteger(), nullable=False, comment="posição da sessão no mesociclo (1, 2, 3...)"),
        sa.Column("ordem", sa.SmallInteger(), nullable=False, comment="posição do exercício na sessão"),
        sa.Column("serie", sa.SmallInteger(), nullable=False, comment="1 = primeira série do exercício"),
        sa.Column("exercicio", sa.Text(), nullable=False, comment="id na biblioteca do programa (ex.: EX008)"),
        sa.Column("carga", sa.Numeric(6, 2), nullable=True, comment="kg"),
        sa.Column("reps", sa.SmallInteger(), nullable=True),
        sa.Column("rir", sa.Numeric(3, 1), nullable=True),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.PrimaryKeyConstraint("membro", "programa", "meso", "semana", "sessao", "ordem", "serie"),
        sa.CheckConstraint("carga is null or carga between 0 and 2000", name="ck_treino_series_carga"),
        sa.CheckConstraint("reps is null or reps between 0 and 200", name="ck_treino_series_reps"),
        sa.CheckConstraint("rir is null or rir between 0 and 10", name="ck_treino_series_rir"),
        schema=S,
    )

    op.create_table(
        "treino_sessoes",
        membro(),
        sa.Column("programa", sa.Text(), nullable=False),
        sa.Column("meso", sa.SmallInteger(), nullable=False),
        sa.Column("semana", sa.SmallInteger(), nullable=False),
        sa.Column("sessao", sa.SmallInteger(), nullable=False),
        sa.Column("concluida_em", sa.DateTime(timezone=True), server_default=agora, nullable=False),
        sa.PrimaryKeyConstraint("membro", "programa", "meso", "semana", "sessao"),
        schema=S,
    )


def downgrade() -> None:
    op.drop_table("treino_sessoes", schema=S)
    op.drop_table("treino_series", schema=S)
    op.drop_table("treino_programas", schema=S)
