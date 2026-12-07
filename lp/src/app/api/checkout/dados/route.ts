// Etapa 1 do checkout da consultoria: grava os dados da pessoa ao clicar em "Continuar",
// antes da forma de pagamento. Assim fica o contato de quem não chega a pagar (checkout abandonado).
// Voltar e corrigir os dados atualiza o mesmo registro (o navegador manda o id que recebeu).
// O CPF não vem para cá: só vai ao Asaas, na etapa 2.
import { SCHEMA, db } from "@/lib/db";
import { produtoPorId, type DadosCheckout } from "@/lib/consultoria";
import { validar } from "@/lib/lead";

const LIMITE_BYTES = 8_000;
const MAX_POR_IP = 20;
const JANELA_MS = 10 * 60 * 1000;
const UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const envios = new Map<string, number[]>();
function passouDoLimite(ip: string) {
  const agora = Date.now();
  const recentes = (envios.get(ip) ?? []).filter((t) => agora - t < JANELA_MS);
  recentes.push(agora);
  envios.set(ip, recentes);
  if (envios.size > 5_000) envios.clear();
  return recentes.length > MAX_POR_IP;
}

const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const erro = (mensagem: string, status: number, erros?: Record<string, string>) => Response.json({ erro: mensagem, erros }, { status });

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > LIMITE_BYTES) return erro("Dados grandes demais.", 413);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (passouDoLimite(ip)) return erro("Muitas tentativas. Aguarde alguns minutos e tente de novo.", 429);

  let c: DadosCheckout;
  try {
    c = await req.json();
  } catch {
    return erro("Dados inválidos.", 400);
  }

  const produto = produtoPorId(c?.produto);
  if (!produto) return erro("Plano não encontrado.", 404);

  const comp = c.comprador ?? ({} as DadosCheckout["comprador"]);
  const erros: Record<string, string> = { ...validar({ nome: String(comp.nome ?? ""), email: String(comp.email ?? ""), telefone: String(comp.telefone ?? "") }) };
  const casal = produto.pessoas === 2;
  if (casal) {
    const s = c.segundaPessoa ?? { nome: "", email: "", telefone: "" };
    const e2 = validar({ nome: String(s.nome ?? ""), email: String(s.email ?? ""), telefone: String(s.telefone ?? "") });
    for (const [k, v] of Object.entries(e2)) erros[`${k}2`] = v;
  }
  if (Object.keys(erros).length) return erro("Confira os campos destacados.", 422, erros);

  const parametros: Record<string, string> = {};
  if (c.utms && typeof c.utms === "object") {
    for (const [k, v] of Object.entries(c.utms).slice(0, 20)) if (typeof v === "string") parametros[k.slice(0, 50)] = v.slice(0, 300);
  }

  const sql = db();
  const linha = {
    produto: produto.id,
    produto_nome: produto.nome,
    nome: comp.nome.trim().replace(/\s+/g, " ").slice(0, 200),
    email: comp.email.trim().toLowerCase().slice(0, 200),
    telefone: digitos(comp.telefone),
    segunda_pessoa: casal
      ? sql.json({
          nome: c.segundaPessoa!.nome.trim().slice(0, 200),
          email: c.segundaPessoa!.email.trim().toLowerCase().slice(0, 200),
          telefone: digitos(c.segundaPessoa!.telefone),
        })
      : null,
    ...Object.fromEntries(UTMS.map((u) => [u, parametros[u] ?? null])),
    parametros: sql.json(parametros),
    fbp: texto(c.fbp, 200),
    fbc: texto(c.fbc, 500),
    url: texto(c.url, 500),
    ip,
    user_agent: texto(req.headers.get("user-agent"), 500),
  };

  try {
    // já tem id (voltou e corrigiu): atualiza o mesmo registro
    if (typeof c.checkout === "string" && UUID.test(c.checkout)) {
      const [atual] = await sql<{ id: string }[]>`update ${sql(SCHEMA)}.checkouts set ${sql(linha)}, atualizado_em = now()
        where id = ${c.checkout} returning id`;
      if (atual) return Response.json({ checkout: atual.id });
    }
    const [novo] = await sql<{ id: string }[]>`insert into ${sql(SCHEMA)}.checkouts ${sql(linha)} returning id`;
    return Response.json({ checkout: novo.id }, { status: 201 });
  } catch (e) {
    console.error("[checkout/dados] falha ao gravar:", e instanceof Error ? e.message : e);
    return erro("Não foi possível salvar seus dados. Tente de novo.", 500);
  }
}
