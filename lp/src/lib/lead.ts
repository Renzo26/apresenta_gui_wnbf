// Captura de lead antes do WhatsApp (página da Black Friday e página inicial).
// Os dados vão para POST /api/leads, que grava em paginas.leads (tabela criada pelo Alembic em db/)
// e envia o Lead à Meta pela API de Conversões.
import { evento, eventoPersonalizado, idsMeta, novoEventId } from "@/lib/rastreio";

export type Lead = {
  nome: string;
  email: string;
  telefone: string;
  /** texto do botão clicado, ex.: "Quero essa condição" */
  origem: string;
  /** plano escolhido, quando o botão é de um plano */
  plano?: string;
  pagina: string;
  /** utm_source, utm_campaign etc. da visita (ver lib/rastreio), para o gestor de tráfego */
  utms: Record<string, string>;
  referrer: string;
  /** endereço completo da página (event_source_url da Meta) */
  url?: string;
  /** campo invisível contra robôs: pessoa nunca preenche */
  empresa?: string;
  /** produto do botão fora da Black (ex.: "Planilhas de treino 2027"), para os eventos da Meta */
  produto?: string;
  /** categoria dos eventos da Meta; sem ela, "Black Friday" */
  categoria?: string;
};

export type Campos = Pick<Lead, "nome" | "email" | "telefone">;

const soDigitos = (v: string) => v.replace(/\D/g, "");

/** (55) 98458-5501 — aceita fixo (10 dígitos) e celular (11). */
export function mascaraTelefone(v: string) {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function validar(c: Campos) {
  const erros: Partial<Record<keyof Campos, string>> = {};
  if (c.nome.trim().split(/\s+/).filter(Boolean).length < 2) erros.nome = "Digite nome e sobrenome.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) erros.email = "Digite um e-mail válido.";
  const d = soDigitos(c.telefone);
  if (d.length < 10 || d.length > 11) erros.telefone = "Digite o telefone com DDD.";
  return erros;
}

/** Plano citado na mensagem pronta do botão ("...do plano Anual da consultoria..."). */
export function planoDoLink(href: string) {
  const texto = new URL(href).searchParams.get("text") ?? "";
  return texto.match(/plano (\w+)/i)?.[1];
}

/**
 * Registra o lead: grava no banco (POST /api/leads) e avisa as ferramentas de tráfego que estiverem
 * na página (GTM/GA e Meta Pixel). O `keepalive` garante que o envio termina mesmo se a pessoa sair da página.
 *
 * Um Lead por pessoa: o servidor responde `novo: false` quando o mesmo telefone ou e-mail já mandou o
 * formulário antes, e aí nem o Pixel nem a API de Conversões contam de novo (a pessoa não vê diferença).
 * Se o servidor não responder (rede, banco fora), o Pixel conta assim mesmo: melhor um a mais do que perder um.
 * Devolve se o lead foi contado como novo.
 */
export async function registrarLead(lead: Lead): Promise<boolean> {
  // mesmo id no Pixel e na API de Conversões: a Meta junta os dois e conta cada evento uma vez só.
  // O envio do formulário gera dois eventos: FormularioEnviado (personalizado) e Lead (padrão).
  const eventId = novoEventId();
  let novo = true;
  try {
    const r = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...lead, eventId, ...idsMeta() }),
      keepalive: true,
    });
    const resposta = (await r.json().catch(() => ({}))) as { novo?: boolean };
    if (resposta.novo === false) novo = false;
  } catch {}
  if (!novo) return false;

  const w = window as Window & { dataLayer?: unknown[] };
  w.dataLayer?.push({ event: "generate_lead", plano: lead.plano, origem: lead.origem, campanha: lead.utms.utm_campaign });
  const dados = { content_name: lead.plano ?? lead.produto ?? "Consultoria", content_category: lead.categoria ?? "Black Friday", campanha: lead.utms.utm_campaign };
  eventoPersonalizado("FormularioEnviado", dados, `${eventId}-form`);
  evento("Lead", dados, eventId);
  return true;
}
