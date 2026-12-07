// Situação de um pedido (a tela do Pix pergunta a cada poucos segundos até o pagamento cair).
// O webhook do Asaas é quem confirma; se ele atrasar ou não estiver configurado, esta rota confere direto no Asaas
// (no máximo a cada 15 s por pedido). O id do pedido (UUID aleatório) é a chave: a resposta não traz dado pessoal.
import { SCHEMA, db } from "@/lib/db";
import { PAGOS, consultarCobranca } from "@/lib/asaas";
import { confirmarPagamento, mudarStatus } from "@/lib/pedidos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONFERIR_A_CADA_MS = 15_000;
const conferidoEm = new Map<string, number>();

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return Response.json({ erro: "pedido inválido" }, { status: 404 });

  const sql = db();
  const [p] = await sql<{ status: string; asaas_cobranca: string | null }[]>`
    select status, asaas_cobranca from ${sql(SCHEMA)}.pedidos where id = ${id}`;
  if (!p) return Response.json({ erro: "pedido não encontrado" }, { status: 404 });

  let status = p.status;
  const agora = Date.now();
  if (status === "PENDENTE" && p.asaas_cobranca && agora - (conferidoEm.get(id) ?? 0) > CONFERIR_A_CADA_MS) {
    conferidoEm.set(id, agora);
    if (conferidoEm.size > 2_000) conferidoEm.clear();
    try {
      const cob = await consultarCobranca(p.asaas_cobranca);
      if (PAGOS.has(cob.status)) {
        await confirmarPagamento(id);
        status = "PAGO";
      } else if (cob.status === "OVERDUE") {
        await mudarStatus(id, "EXPIRADO");
        status = "EXPIRADO";
      }
    } catch {
      // sem resposta do Asaas: fica com o que está no banco
    }
  }
  return Response.json({ status }, { headers: { "Cache-Control": "no-store" } });
}
