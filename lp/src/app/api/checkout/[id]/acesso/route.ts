// Acesso à área de membros na tela de "pagamento confirmado".
// A área de membros cria a conta do comprador em até 1 minuto depois do pagamento e guarda a senha provisória
// por 24 h (area_membros.acesso_na_tela). Esta rota devolve o login e essa senha só para quem tem o id do pedido
// (UUID aleatório que só o navegador do comprador conhece), só nas 24 h depois do pagamento e só enquanto
// a senha provisória não foi trocada.
import { MEMBROS_SCHEMA, SCHEMA, db } from "@/lib/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEM_CACHE = { headers: { "Cache-Control": "no-store" } };

type AcessoNaTela =
  | { estado: "preparando" }
  | { estado: "pronto"; email: string; senha: string | null }
  | { estado: "indisponivel" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return Response.json({ estado: "indisponivel" } satisfies AcessoNaTela, { status: 404 });

  const sql = db();
  const [p] = await sql<{ email: string; recente: boolean }[]>`
    select lower(trim(email)) as email, coalesce(pago_em, criado_em) > now() - interval '24 hours' as recente
    from ${sql(SCHEMA)}.pedidos where id = ${id} and status = 'PAGO'`;
  if (!p?.recente) return Response.json({ estado: "indisponivel" } satisfies AcessoNaTela, SEM_CACHE);

  try {
    // a conta do comprador (no casal, a 2ª pessoa recebe o acesso só pelo e-mail dela)
    const [m] = await sql<{ id: string; email: string; tem_senha: boolean; trocar_senha: boolean }[]>`
      select m.id::text, m.email, m.senha_hash is not null as tem_senha, m.trocar_senha
      from ${sql(MEMBROS_SCHEMA)}.membros m
      where m.email = ${p.email}
        and exists (select 1 from ${sql(MEMBROS_SCHEMA)}.membro_acessos a where a.membro = m.id and a.pedido = ${id})`;
    if (!m?.tem_senha) return Response.json({ estado: "preparando" } satisfies AcessoNaTela, SEM_CACHE);

    let senha: string | null = null;
    if (m.trocar_senha) {
      const [t] = await sql<{ senha: string }[]>`
        select senha from ${sql(MEMBROS_SCHEMA)}.acesso_na_tela where membro = ${m.id} and expira_em > now()`;
      senha = t?.senha ?? null;
    }
    // sem senha aqui: conta que já existia (entra com a senha de sempre)
    return Response.json({ estado: "pronto", email: m.email, senha } satisfies AcessoNaTela, SEM_CACHE);
  } catch (e) {
    console.error("[checkout] acesso na tela:", e instanceof Error ? e.message : e);
    return Response.json({ estado: "preparando" } satisfies AcessoNaTela, SEM_CACHE);
  }
}
