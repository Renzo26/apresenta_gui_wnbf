/**
 * Dados do checkout interno da consultoria (só no servidor): paginas.checkouts e paginas.pedidos,
 * nos últimos 90 dias. Datas convertidas para São Paulo. O CPF e o cartão nunca ficam no banco
 * (só a bandeira e os 4 últimos dígitos).
 */
import "server-only";
import { diasEntre } from "@/lib/dados";
import { acessoLivre, COOKIE, lerSessao } from "@/lib/acesso";
import { PRODUTOS_CHECKOUT, STATUS, type Checkout, type DadosCheckout, type NovaVenda, type Pedido, type Status } from "@/lib/checkout";
import { db, usuarioComAcesso } from "@/lib/fonte";

const SCHEMA = process.env.DATABASE_SCHEMA ?? "paginas";
const FUSO = "America/Sao_Paulo";
const DIAS = 90;

const quando = (coluna: string) => `to_char(${coluna} at time zone '${FUSO}', 'YYYY-MM-DD"T"HH24:MI:SS')`;

export async function montarDadosCheckout(): Promise<DadosCheckout> {
  const sql = db();
  const fim = new Date().toLocaleDateString("en-CA", { timeZone: FUSO });
  const d = new Date(`${fim}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (DIAS - 1));
  const inicio = d.toISOString().slice(0, 10);
  const desde = `${inicio} 00:00:00`;

  const [pedidos, checkouts] = await Promise.all([
    sql<Record<string, unknown>[]>`
      select id::text, coalesce(asaas_cobranca, asaas_parcelamento, 'ped_' || left(id::text, 8)) as codigo,
             produto, produto_nome, forma, parcelas, valor::float8 as valor, status, nome, email, telefone,
             segunda_pessoa->>'nome' as segunda_pessoa,
             case when cartao_final is not null then concat_ws(' ', cartao_bandeira, '•••• ' || cartao_final) end as cartao,
             erro, coalesce(parametros->>'manual', '') = 'true' as manual, parametros->>'observacao' as observacao,
             utm_source, utm_medium, utm_campaign, utm_content, utm_term, checkout::text,
             ${sql.unsafe(quando("criado_em"))} as criado_em,
             ${sql.unsafe(quando("pago_em"))} as pago_em
        from ${sql(SCHEMA)}.pedidos
       where criado_em >= (${desde}::text::timestamp at time zone ${FUSO})
          or pago_em >= (${desde}::text::timestamp at time zone ${FUSO})
       order by criado_em desc`,
    sql<Record<string, unknown>[]>`
      select id::text, produto, produto_nome, nome, email, telefone,
             utm_source, utm_medium, utm_campaign, utm_content, utm_term,
             ${sql.unsafe(quando("criado_em"))} as criado_em
        from ${sql(SCHEMA)}.checkouts
       where criado_em >= (${desde}::text::timestamp at time zone ${FUSO})
       order by criado_em desc`,
  ]);

  const utm = (r: Record<string, unknown>) => ({
    source: (r.utm_source as string) ?? null,
    medium: (r.utm_medium as string) ?? null,
    campaign: (r.utm_campaign as string) ?? null,
    content: (r.utm_content as string) ?? null,
    term: (r.utm_term as string) ?? null,
  });

  return {
    atualizadoEm: new Date().toISOString(),
    dias: diasEntre(inicio, fim),
    pedidos: pedidos.map(
      (r): Pedido => ({
        id: r.id as string,
        codigo: r.codigo as string,
        produto: r.produto as string,
        produtoNome: r.produto_nome as string,
        forma: r.forma === "cartao" ? "cartao" : "pix",
        parcelas: Number(r.parcelas) || 1,
        valor: Number(r.valor) || 0,
        status: r.status as Status,
        nome: r.nome as string,
        email: r.email as string,
        telefone: r.telefone as string,
        segundaPessoa: (r.segunda_pessoa as string) ?? null,
        cartao: (r.cartao as string) ?? null,
        erro: (r.erro as string) ?? null,
        utm: utm(r),
        checkout: (r.checkout as string) ?? null,
        manual: Boolean(r.manual),
        observacao: (r.observacao as string) ?? null,
        criadoEm: r.criado_em as string,
        pagoEm: (r.pago_em as string) ?? null,
      }),
    ),
    checkouts: checkouts.map(
      (r): Checkout => ({
        id: r.id as string,
        produto: r.produto as string,
        produtoNome: r.produto_nome as string,
        nome: r.nome as string,
        email: r.email as string,
        telefone: r.telefone as string,
        utm: utm(r),
        criadoEm: r.criado_em as string,
      }),
    ),
  };
}

// ---------- cache (1 minuto; todos os gestores veem o mesmo) ----------
const VALIDADE_MS = 60 * 1000;
let cache: { em: number; dados: DadosCheckout } | null = null;
let carregando: Promise<DadosCheckout> | null = null;

export async function obterDadosCheckout(forcar: boolean) {
  if (!forcar && cache && Date.now() - cache.em < VALIDADE_MS) return cache.dados;
  try {
    carregando ??= montarDadosCheckout().finally(() => (carregando = null));
    const dados = await carregando;
    cache = { em: Date.now(), dados };
    return dados;
  } catch (e) {
    if (cache) return cache.dados;
    throw e;
  }
}

// ---------- acesso das rotas ----------
/** Usuário do CRM com sessão aberta (ADMIN/GESTOR) ou null. Com acesso livre (só no computador): "local". */
export async function usuarioDaRequisicao(req: Request) {
  if (acessoLivre()) return "local";
  const cookie = req.headers.get("cookie")?.match(new RegExp(`(?:^|; )${COOKIE}=([^;]*)`))?.[1];
  const uid = await lerSessao(cookie);
  if (!uid || !(await usuarioComAcesso(uid).catch(() => false))) return null;
  return uid;
}

/** Escrita só do próprio dashboard (mesma origem). */
export function mesmaOrigem(req: Request) {
  const origem = req.headers.get("origin");
  if (!origem) return false;
  try {
    return new URL(origem).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

// ---------- venda manual ----------
const texto = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const opcional = (v: unknown, max = 200) => texto(v, max) || null;
const DATA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Confere e normaliza os campos do formulário. Devolve a venda ou a mensagem do erro. */
export function validarVenda(c: Record<string, unknown>): { venda: NovaVenda } | { erro: string } {
  const produto = PRODUTOS_CHECKOUT.find((p) => p.id === c.produto);
  if (!produto) return { erro: "Escolha o plano." };
  const nome = texto(c.nome, 120);
  if (nome.length < 3) return { erro: "Preencha o nome do comprador." };
  const email = texto(c.email, 160).toLowerCase();
  if (!EMAIL.test(email)) return { erro: "E-mail inválido." };
  const telefone = texto(c.telefone, 30).replace(/\D/g, "");
  if (telefone.length < 10 || telefone.length > 13) return { erro: "WhatsApp inválido (com DDD)." };
  const forma = c.forma === "cartao" ? "cartao" : c.forma === "pix" ? "pix" : null;
  if (!forma) return { erro: "Escolha a forma de pagamento." };
  const parcelas = forma === "pix" ? 1 : Number(c.parcelas);
  if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > 12) return { erro: "Parcelas entre 1 e 12." };
  // número do formulário (2349.5) ou texto em reais ("2.349,50")
  const bruto = typeof c.valor === "number" ? c.valor : Number(String(c.valor ?? "").replace(/\./g, "").replace(",", "."));
  const valor = Math.round(bruto * 100) / 100;
  if (!isFinite(valor) || valor <= 0 || valor > 100000) return { erro: "Valor inválido." };
  const status = STATUS.find((s) => s === c.status);
  if (!status) return { erro: "Escolha o status." };
  const criadoEm = texto(c.criadoEm, 19);
  if (!DATA_HORA.test(criadoEm)) return { erro: "Data da venda inválida." };
  const pagoEm = opcional(c.pagoEm, 19);
  if (pagoEm && !DATA_HORA.test(pagoEm)) return { erro: "Data do pagamento inválida." };
  const final = opcional(c.cartaoFinal, 4);
  if (final && !/^\d{4}$/.test(final)) return { erro: "Final do cartão: 4 dígitos." };

  let segundaPessoa: NovaVenda["segundaPessoa"] = null;
  if (produto.id === "semestral-casal") {
    const s = (c.segundaPessoa ?? {}) as Record<string, unknown>;
    const sn = texto(s.nome, 120);
    if (sn) {
      const se = texto(s.email, 160).toLowerCase();
      if (se && !EMAIL.test(se)) return { erro: "E-mail da 2ª pessoa inválido." };
      segundaPessoa = { nome: sn, email: se, telefone: texto(s.telefone, 30).replace(/\D/g, "") };
    }
  }

  return {
    venda: {
      produto: produto.id,
      nome,
      email,
      telefone,
      segundaPessoa,
      forma,
      parcelas,
      valor,
      status,
      criadoEm,
      pagoEm: status === "PAGO" || status === "ESTORNADO" ? (pagoEm ?? criadoEm) : null,
      codigo: opcional(c.codigo, 80),
      cartaoBandeira: forma === "cartao" ? opcional(c.cartaoBandeira, 30)?.toUpperCase() ?? null : null,
      cartaoFinal: forma === "cartao" ? final : null,
      utm: {
        source: opcional(c.utmSource),
        medium: opcional(c.utmMedium),
        campaign: opcional(c.utmCampaign),
        content: opcional(c.utmContent),
        term: opcional(c.utmTerm),
      },
      observacao: opcional(c.observacao, 1000),
    },
  };
}

/** Grava a venda manual em pedidos (marcada em parametros.manual) e limpa o cache. */
export async function inserirVenda(v: NovaVenda, usuario: string) {
  const sql = db();
  const produto = PRODUTOS_CHECKOUT.find((p) => p.id === v.produto)!;
  const em = (s: string | null) => (s ? sql`(${s}::text::timestamp at time zone ${FUSO})` : sql`null`);
  const [linha] = await sql<{ id: string }[]>`
    insert into ${sql(SCHEMA)}.pedidos
      (produto, produto_nome, forma, parcelas, valor, status, nome, email, telefone, segunda_pessoa,
       asaas_cobranca, cartao_bandeira, cartao_final, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
       parametros, aceite_em, pago_em, criado_em, atualizado_em)
    values
      (${produto.id}, ${produto.nome}, ${v.forma}, ${v.parcelas}, ${v.valor}, ${v.status}, ${v.nome}, ${v.email}, ${v.telefone},
       ${v.segundaPessoa ? sql.json(v.segundaPessoa) : null},
       ${v.codigo}, ${v.cartaoBandeira}, ${v.cartaoFinal},
       ${v.utm.source}, ${v.utm.medium}, ${v.utm.campaign}, ${v.utm.content}, ${v.utm.term},
       ${sql.json({ manual: "true", registrado_por: usuario, registrado_em: new Date().toISOString(), ...(v.observacao ? { observacao: v.observacao } : {}) })},
       ${em(v.criadoEm)}, ${em(v.pagoEm)}, ${em(v.criadoEm)}, now())
    returning id::text`;
  cache = null;
  return linha.id;
}

/** Exclui uma venda lançada à mão (as do checkout/Asaas nunca são excluídas por aqui). */
export async function excluirVendaManual(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const sql = db();
  const r = await sql`delete from ${sql(SCHEMA)}.pedidos where id = ${id} and parametros->>'manual' = 'true'`;
  cache = null;
  return r.count > 0;
}
