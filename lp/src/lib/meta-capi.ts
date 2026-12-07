// API de Conversões da Meta: envia FormularioEnviado e Lead também pelo servidor.
// O navegador manda o mesmo evento pelo Pixel com o mesmo event_id, e a Meta conta uma vez só.
// Sem META_CAPI_TOKEN não faz nada. O token fica só nas variáveis do Easypanel, nunca no código.
import { createHash } from "node:crypto";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const limpo = (v: string) => v.trim().toLowerCase();

export type LeadMeta = {
  eventId: string;
  url?: string | null;
  nome: string;
  email: string;
  telefone: string; // só dígitos, com DDD
  ip?: string;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  plano?: string | null;
  campanha?: string | null;
};

/**
 * Só o token em si. Se a linha da variável no Easypanel terminar com "\", a linha de baixo cola nela
 * (aconteceu: "EAA...ZDZDN8N_WHATSAPP_TOKEN=..." e a Meta respondia "Malformed access token").
 * Token da Meta não tem espaço, "\" nem "=": corta no primeiro deles e numa variável colada.
 */
function tokenLimpo(v?: string) {
  return v
    ?.replace(/(N8N_[A-Z_]+|META_[A-Z_]+|CURSO_[A-Z_]+|DATABASE_[A-Z_]+|NEXT_PUBLIC_[A-Z_]+)=[\s\S]*$/, "")
    .split(/[\s\\=]/)[0];
}

export async function enviarLeadMeta(l: LeadMeta) {
  const token = tokenLimpo(process.env.META_CAPI_TOKEN);
  const pixel = process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID;
  if (!token || !pixel) return;

  const [primeiro, ...resto] = limpo(l.nome).replace(/[^\p{L}\s]/gu, "").split(/\s+/);
  const user_data: Record<string, unknown> = {
    em: [sha(limpo(l.email))],
    ph: [sha(`55${l.telefone}`)],
    fn: primeiro ? [sha(primeiro)] : undefined,
    ln: resto.length ? [sha(resto[resto.length - 1])] : undefined,
    country: [sha("br")],
    client_ip_address: l.ip && l.ip !== "local" ? l.ip : undefined,
    client_user_agent: l.userAgent ?? undefined,
    fbp: l.fbp ?? undefined,
    fbc: l.fbc ?? undefined,
  };

  // os mesmos dois eventos que o navegador envia, com os mesmos ids (ver lib/lead)
  const base = {
    event_time: Math.floor(Date.now() / 1000),
    action_source: "website",
    event_source_url: l.url ?? undefined,
    user_data,
    custom_data: { content_name: l.plano ?? "Consultoria", content_category: "Black Friday", campanha: l.campanha ?? undefined },
  };
  const corpo = {
    data: [
      { ...base, event_name: "FormularioEnviado", event_id: `${l.eventId}-form` },
      { ...base, event_name: "Lead", event_id: l.eventId },
    ],
    // código da aba "Testar eventos" do Gerenciador de Eventos (só durante o teste)
    test_event_code: process.env.META_TEST_EVENT_CODE || undefined,
    access_token: token,
  };

  const versao = process.env.META_GRAPH_VERSION || "v24.0";
  try {
    const r = await fetch(`https://graph.facebook.com/${versao}/${pixel}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error("[meta-capi] resposta", r.status, (await r.text()).slice(0, 300));
  } catch (e) {
    console.error("[meta-capi] falha:", e instanceof Error ? e.message : e);
  }
}

export type CompraMeta = {
  /** id do pedido: o navegador manda o Purchase do Pixel com o mesmo id e a Meta conta uma vez só */
  pedido: string;
  valor: number;
  produto: string;
  nome: string;
  email: string;
  telefone: string;
  ip?: string | null;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  url?: string | null;
  campanha?: string | null;
};

/**
 * Purchase da consultoria pelo servidor. Decisivo no Pix: a pessoa paga no app do banco e muitas vezes fecha a página,
 * então o Pixel do navegador nunca dispara — sem isto a venda não aparece na campanha.
 * Nunca lança erro: medir a venda não pode atrapalhar a confirmação do pedido.
 */
export async function enviarCompraMeta(c: CompraMeta) {
  const token = tokenLimpo(process.env.META_CAPI_TOKEN);
  const pixel = process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID;
  if (!token || !pixel) return;
  try {
    const [primeiro, ...resto] = limpo(c.nome).replace(/[^\p{L}\s]/gu, "").split(/\s+/);
    const corpo = {
      data: [
        {
          event_name: "Purchase",
          event_id: c.pedido,
          event_time: Math.floor(Date.now() / 1000),
          action_source: "website",
          event_source_url: c.url ?? undefined,
          user_data: {
            em: [sha(limpo(c.email))],
            ph: [sha(`55${c.telefone}`)],
            fn: primeiro ? [sha(primeiro)] : undefined,
            ln: resto.length ? [sha(resto[resto.length - 1])] : undefined,
            country: [sha("br")],
            client_ip_address: c.ip && c.ip !== "local" ? c.ip : undefined,
            client_user_agent: c.userAgent ?? undefined,
            fbp: c.fbp ?? undefined,
            fbc: c.fbc ?? undefined,
          },
          custom_data: { currency: "BRL", value: c.valor, content_name: c.produto, content_category: "Consultoria", campanha: c.campanha ?? undefined },
        },
      ],
      test_event_code: process.env.META_TEST_EVENT_CODE || undefined,
      access_token: token,
    };
    const versao = process.env.META_GRAPH_VERSION || "v24.0";
    const r = await fetch(`https://graph.facebook.com/${versao}/${pixel}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error("[meta-capi] compra", r.status, (await r.text()).slice(0, 300));
  } catch (e) {
    console.error("[meta-capi] compra falhou:", e instanceof Error ? e.message : e);
  }
}
