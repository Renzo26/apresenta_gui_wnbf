// Pedidos do checkout da consultoria e das planilhas (tabela paginas.pedidos). SÓ NO SERVIDOR.
import { after } from "next/server";
import { SCHEMA, db } from "@/lib/db";
import { nomeVenda, produtoPorId } from "@/lib/consultoria";
import { enviarCompraMeta } from "@/lib/meta-capi";

export type LinhaPedido = {
  id: string;
  produto: string;
  produto_nome: string;
  forma: "pix" | "cartao";
  parcelas: number;
  valor: string;
  status: string;
  nome: string;
  email: string;
  telefone: string;
  segunda_pessoa: { nome: string; email: string; telefone: string } | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  fbp: string | null;
  fbc: string | null;
  url: string | null;
  ip: string | null;
  user_agent: string | null;
  pago_em: Date | null;
};

/**
 * Marca o pedido como PAGO uma única vez (o UPDATE só pega quem ainda não está pago): o cartão aprovado na hora e
 * o webhook do Asaas chegando depois não confirmam duas vezes. Quem confirmou dispara, depois da resposta,
 * o Purchase na Meta e o aviso da venda (n8n → WhatsApp da equipe / CRM).
 */
export async function confirmarPagamento(id: string) {
  const sql = db();
  const [p] = await sql<LinhaPedido[]>`
    update ${sql(SCHEMA)}.pedidos set status = 'PAGO', pago_em = now(), erro = null, atualizado_em = now()
    where id = ${id} and status <> 'PAGO' returning *`;
  if (!p) return false;
  console.info("[pedidos] pago", p.id, p.produto, p.forma, p.valor);
  after(async () => {
    await Promise.all([
      produtoPorId(p.produto)?.teste ? null : enviarCompraMeta({
        pedido: p.id,
        valor: Number(p.valor),
        produto: nomeVenda({ nome: p.produto_nome, linha: linhaDo(p.produto) }),
        nome: p.nome,
        email: p.email,
        telefone: p.telefone,
        ip: p.ip,
        userAgent: p.user_agent,
        fbp: p.fbp,
        fbc: p.fbc,
        url: p.url,
        campanha: p.utm_campaign,
      }),
      avisarVenda(p),
    ]);
  });
  return true;
}

/** "planilhas" para os pacotes de planilhas, "consultoria" para o resto (inclusive venda manual com id antigo). */
const linhaDo = (produto: string) => produtoPorId(produto)?.linha ?? "consultoria";

/** Muda o status de um pedido que ainda não foi pago (Pix vencido, cobrança apagada) ou de um pago que foi estornado. */
export async function mudarStatus(id: string, status: string, { mesmoPago = false } = {}) {
  const sql = db();
  await sql`update ${sql(SCHEMA)}.pedidos set status = ${status}, atualizado_em = now()
    where id = ${id} and (status <> 'PAGO' or ${mesmoPago})`;
}

/**
 * Aviso da venda para o n8n (PEDIDO_PAGO_WEBHOOK_URL): o fluxo manda a mensagem de boas-vindas no WhatsApp,
 * avisa a equipe e/ou cria o contato no CRM. Sem a variável, não faz nada (a venda continua no banco e no Asaas).
 */
async function avisarVenda(p: LinhaPedido) {
  const url = process.env.PEDIDO_PAGO_WEBHOOK_URL?.trim();
  if (!url) return;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-dlm-token": process.env.PEDIDO_PAGO_WEBHOOK_TOKEN ?? "" },
      body: JSON.stringify({
        evento: "pedido_pago",
        // "consultoria" ou "planilhas": o fluxo do n8n usa para escolher a mensagem de boas-vindas
        linha: linhaDo(p.produto),
        pedido: p.id,
        produto: p.produto,
        plano: p.produto_nome,
        forma: p.forma,
        parcelas: p.parcelas,
        valor: Number(p.valor),
        nome: p.nome,
        email: p.email,
        telefone: p.telefone,
        segunda_pessoa: p.segunda_pessoa,
        utm_source: p.utm_source,
        utm_medium: p.utm_medium,
        utm_campaign: p.utm_campaign,
        utm_content: p.utm_content,
        utm_term: p.utm_term,
        pago_em: p.pago_em,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error("[pedidos] aviso da venda", r.status);
  } catch (e) {
    console.error("[pedidos] aviso da venda falhou:", e instanceof Error ? e.message : e);
  }
}
