// Cliente da API do Asaas (gateway do checkout da consultoria). SÓ NO SERVIDOR: a chave nunca vai ao navegador.
// Mesmo modelo do checkout do WNBF: cria o cliente, cria a cobrança (Pix ou cartão) e o webhook confirma o pagamento.
//
// Variáveis (Easypanel):
//   ASAAS_API_KEY        chave da API (Asaas > Integrações > Chaves de API). Sem ela, o checkout responde "indisponível".
//   ASAAS_BASE_URL       https://api-sandbox.asaas.com/v3 (teste) ou https://api.asaas.com/v3 (produção)
//   ASAAS_WEBHOOK_TOKEN  token que você define no webhook do Asaas; ele volta no header asaas-access-token

export class ErroAsaas extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
  }
}

const base = () => (process.env.ASAAS_BASE_URL || "https://api-sandbox.asaas.com/v3").replace(/\/+$/, "");
/** Só a chave: o Easypanel às vezes cola a linha de baixo numa variável (ver tokenLimpo em meta-capi). */
// A chave começa com "$": no Easypanel ela vai entre aspas simples (senão o Compose a trata como variável).
// Se as aspas chegarem até aqui, são removidas.
const chave = () =>
  (process.env.ASAAS_API_KEY ?? "")
    .trim()
    .split(/\s/)[0]
    .replace(/^['"]|['"]$/g, "");

export const asaasConfigurado = () => Boolean(chave());

async function pedir<T = Record<string, unknown>>(metodo: "GET" | "POST", caminho: string, corpo?: unknown): Promise<T> {
  if (!asaasConfigurado()) throw new ErroAsaas("Pagamento indisponível no momento.", 503);
  let r: Response;
  try {
    r = await fetch(`${base()}${caminho}`, {
      method: metodo,
      headers: { access_token: chave(), "Content-Type": "application/json", "User-Agent": "DLM-Checkout/1.0" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch (e) {
    console.error("[asaas] sem conexão:", metodo, caminho, e instanceof Error ? e.name : e);
    throw new ErroAsaas("Não conseguimos falar com o provedor de pagamento. Tente de novo.");
  }
  const dados = (await r.json().catch(() => null)) as (T & { errors?: { description?: string }[] }) | null;
  if (!r.ok) {
    // o Asaas devolve {"errors":[{"code":"...","description":"..."}]}: a descrição é segura para mostrar
    const desc = dados?.errors?.[0]?.description || "Pagamento recusado pelo provedor.";
    console.warn("[asaas]", metodo, caminho, r.status, desc);
    throw new ErroAsaas(desc, r.status < 500 ? 400 : 502);
  }
  if (!dados) throw new ErroAsaas("Resposta inválida do provedor de pagamento.");
  return dados;
}

/** Status de cobrança que contam como pago / ainda em andamento. */
export const PAGOS = new Set(["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"]);
export const EM_ANDAMENTO = new Set(["PENDING", "AWAITING_RISK_ANALYSIS"]);

export type Cobranca = { id: string; status: string; installment?: string | null; invoiceUrl?: string };

export async function criarCliente(c: { nome: string; cpf: string; email: string; telefone: string; cep?: string; numero?: string }) {
  const corpo = {
    name: c.nome,
    cpfCnpj: c.cpf,
    email: c.email,
    mobilePhone: c.telefone,
    postalCode: c.cep || undefined,
    addressNumber: c.numero || undefined,
    // a confirmação vai pela equipe no WhatsApp; sem isso o Asaas manda e-mail/SMS de cobrança ao cliente
    notificationDisabled: true,
  };
  return (await pedir<{ id: string }>("POST", "/customers", corpo)).id;
}

const hoje = (dias = 0) => {
  // data em Brasília (o Asaas valida dueDate no fuso dele)
  const d = new Date(Date.now() + dias * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
};

export function cobrarPix(c: { cliente: string; valor: number; descricao: string; referencia: string }) {
  return pedir<Cobranca>("POST", "/payments", {
    customer: c.cliente,
    billingType: "PIX",
    value: c.valor,
    dueDate: hoje(1),
    description: c.descricao,
    externalReference: c.referencia,
  });
}

export type QrPix = { encodedImage: string; payload: string; expirationDate?: string };
export const qrPix = (cobranca: string) => pedir<QrPix>("GET", `/payments/${cobranca}/pixQrCode`);

export type Cartao = { titular: string; numero: string; mes: string; ano: string; cvv: string };
export type Titular = { nome: string; email: string; cpf: string; cep: string; numero: string; telefone: string };

export function cobrarCartao(c: {
  cliente: string;
  total: number;
  parcelas: number;
  descricao: string;
  referencia: string;
  cartao: Cartao;
  titular: Titular;
  ip: string;
}) {
  return pedir<Cobranca>("POST", "/payments", {
    customer: c.cliente,
    billingType: "CREDIT_CARD",
    dueDate: hoje(),
    description: c.descricao,
    externalReference: c.referencia,
    // parcelado: o Asaas divide o totalValue em parcelas iguais (a 1ª absorve o centavo da divisão)
    ...(c.parcelas > 1 ? { installmentCount: c.parcelas, totalValue: c.total } : { value: c.total }),
    creditCard: { holderName: c.cartao.titular, number: c.cartao.numero, expiryMonth: c.cartao.mes, expiryYear: c.cartao.ano, ccv: c.cartao.cvv },
    creditCardHolderInfo: {
      name: c.titular.nome,
      email: c.titular.email,
      cpfCnpj: c.titular.cpf,
      postalCode: c.titular.cep,
      addressNumber: c.titular.numero,
      mobilePhone: c.titular.telefone,
    },
    remoteIp: c.ip,
  });
}

export const consultarCobranca = (id: string) => pedir<Cobranca>("GET", `/payments/${id}`);
