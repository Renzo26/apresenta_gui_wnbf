// Webhook do Asaas: é a fonte da verdade do pagamento (Pix pago, cartão aprovado depois da análise, estorno...).
// Configurar no Asaas: Integrações > Webhooks > URL https://delamadridteam.com/api/webhooks/asaas,
// "Token de autenticação" = ASAAS_WEBHOOK_TOKEN, eventos de Cobrança.
// Cada evento é anotado em paginas.asaas_eventos e nunca é processado duas vezes (o Asaas reenvia).
// Responde 200 para o que não interessa: se o Asaas recebe erros seguidos, ele pausa a fila de webhooks.
import { timingSafeEqual } from "node:crypto";
import { SCHEMA, db } from "@/lib/db";
import { confirmarPagamento, mudarStatus } from "@/lib/pedidos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function tokenOk(recebido: string | null) {
  const esperado = process.env.ASAAS_WEBHOOK_TOKEN?.trim().replace(/^['"]|['"]$/g, "");
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Evento = {
  id?: string;
  event?: string;
  payment?: { id?: string; status?: string; externalReference?: string | null; installment?: string | null };
};

export async function POST(req: Request) {
  if (!tokenOk(req.headers.get("asaas-access-token"))) {
    console.warn("[asaas-webhook] token inválido");
    return Response.json({ erro: "não autorizado" }, { status: 401 });
  }

  let ev: Evento;
  try {
    ev = await req.json();
  } catch {
    return Response.json({ ok: true });
  }
  const tipo = ev.event ?? "";
  const cob = ev.payment ?? {};
  if (!tipo.startsWith("PAYMENT_") || !cob.id) return Response.json({ ok: true });

  const sql = db();
  const chave = ev.id || `${tipo}:${cob.id}:${cob.status ?? ""}`;
  const [novo] = await sql`insert into ${sql(SCHEMA)}.asaas_eventos (id, evento, cobranca)
    values (${chave}, ${tipo}, ${cob.id}) on conflict (id) do nothing returning id`;
  if (!novo) return Response.json({ ok: true, repetido: true });

  try {
    // o pedido: pela referência que mandamos na cobrança (id do pedido) ou pelo id da cobrança/parcelamento
    const ref = cob.externalReference && UUID.test(cob.externalReference) ? cob.externalReference : null;
    const [p] = await sql<{ id: string }[]>`select id from ${sql(SCHEMA)}.pedidos
      where id = ${ref} or asaas_cobranca = ${cob.id} or (${cob.installment ?? null}::text is not null and asaas_parcelamento = ${cob.installment ?? null})
      limit 1`;
    if (!p) {
      // cobrança criada fora do site (link de pagamento, cobrança manual): não é deste checkout
      return Response.json({ ok: true, pedido: null });
    }

    switch (tipo) {
      case "PAYMENT_CONFIRMED":
      case "PAYMENT_RECEIVED":
        await confirmarPagamento(p.id);
        break;
      case "PAYMENT_OVERDUE":
        await mudarStatus(p.id, "EXPIRADO");
        break;
      case "PAYMENT_DELETED":
        await mudarStatus(p.id, "CANCELADO");
        break;
      case "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED":
      case "PAYMENT_REPROVED_BY_RISK_ANALYSIS":
        await mudarStatus(p.id, "RECUSADO");
        break;
      case "PAYMENT_REFUNDED":
      case "PAYMENT_CHARGEBACK_REQUESTED":
        await mudarStatus(p.id, "ESTORNADO", { mesmoPago: true });
        break;
    }
    console.info("[asaas-webhook]", tipo, cob.id, "pedido", p.id);
    return Response.json({ ok: true });
  } catch (e) {
    // falhou no meio: esquece o evento para o Asaas reenviar e a gente tentar de novo
    console.error("[asaas-webhook] falha:", tipo, cob.id, e instanceof Error ? e.message : e);
    await sql`delete from ${sql(SCHEMA)}.asaas_eventos where id = ${chave}`.catch(() => {});
    return Response.json({ erro: "falha ao processar" }, { status: 500 });
  }
}
