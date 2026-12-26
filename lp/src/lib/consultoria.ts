// Página /consultoria e checkout interno /checkout/[id].
// Mudou um preço ou uma regra de parcelamento? Mude só aqui: página, checkout e dados estruturados leem deste arquivo.
// A cobrança é do Asaas: o navegador chama `pagar()` (fim do arquivo) → /api/checkout, que recalcula o preço aqui
// (nunca confia no valor do navegador) e cria a cobrança. O webhook /api/webhooks/asaas confirma o pagamento.
import { INCLUSO_BF } from "@/lib/black-friday";
import { PERFIL, whatsappUrl } from "@/lib/content";
import { PRODUTOS_PLANILHAS, PRODUTO_TESTE, type IdPlanilhas } from "@/lib/planilhas";

export type ProdutoId = "trimestral" | "semestral" | "anual" | "semestral-casal" | "anual-casal" | IdPlanilhas;

export type Produto = {
  /** vai na URL do checkout: /checkout/<id> */
  id: ProdutoId;
  nome: string;
  meses: number;
  pessoas: 1 | 2;
  /** preço total à vista */
  preco: number;
  /** preço de referência riscado, quando houver */
  de?: number;
  /** parcelas sem juros no cartão */
  semJuros: number;
  /** máximo de parcelas no cartão (acima de `semJuros`, com juros) */
  maxParcelas: number;
  destaque?: string;
  /** item que só este plano tem */
  exclusivo?: string;
  /** preço ainda não confirmado pelo cliente: a página fica fora do Google enquanto houver algum */
  provisorio?: boolean;
  /** "planilhas" = pacote de planilhas (página /planilhas); sem o campo = plano da consultoria */
  linha?: "planilhas";
  /** juros ao mês acima de `semJuros`; sem o campo vale JUROS_AO_MES */
  juros?: number;
  /** o que aparece no resumo do checkout (sem o campo: os itens da consultoria) */
  inclui?: string[];
  /** linha embaixo do nome no checkout (sem o campo: "N meses de acompanhamento") */
  subtitulo?: string;
  /** compra de teste: fica fora do Pixel e da API de Conversões da Meta */
  teste?: true;
};

export const PARCELAS_SEM_JUROS = 3;
/**
 * Juros ao mês no cartão acima de `semJuros` (tabela Price, como as maquininhas).
 * TODO: confirmar com o cliente a taxa que ele quer repassar (a taxa do Asaas no parcelado gira em 3–4%).
 */
export const JUROS_AO_MES = 0.0299;

export const PRODUTOS: Produto[] = [
  { id: "trimestral", nome: "Trimestral", meses: 3, pessoas: 1, preco: 899, semJuros: 3, maxParcelas: 3 },
  { id: "semestral", nome: "Semestral", meses: 6, pessoas: 1, preco: 1349, semJuros: 3, maxParcelas: 6 },
  {
    id: "anual",
    nome: "Anual",
    meses: 12,
    pessoas: 1,
    preco: 2349,
    semJuros: 3,
    maxParcelas: 10,
    destaque: "Melhor custo-benefício",
    // ligação marcada na 1ª semana da consultoria, de 20 a 30 minutos (confirmado pelo cliente)
    exclusivo: "Ligação ao vivo de alinhamento (20 a 30 min, na 1ª semana)",
  },
  // planos em casal (preços confirmados pelo cliente em 07/12/2026): "de" = dois planos individuais
  {
    id: "semestral-casal",
    nome: "Semestral em casal",
    meses: 6,
    pessoas: 2,
    preco: 2300,
    de: 2698,
    semJuros: 3,
    maxParcelas: 6,
    destaque: "Para 2 pessoas",
  },
  {
    id: "anual-casal",
    nome: "Anual em casal",
    meses: 12,
    pessoas: 2,
    preco: 4200,
    de: 4698,
    semJuros: 3,
    maxParcelas: 10,
    destaque: "Para 2 pessoas",
    exclusivo: "Ligação ao vivo de alinhamento (20 a 30 min, na 1ª semana)",
  },
];

/** Tudo o que o checkout /checkout/<id> vende: os planos da consultoria e os pacotes de planilhas. */
export const PRODUTOS_CHECKOUT: Produto[] = [...PRODUTOS, ...PRODUTOS_PLANILHAS, PRODUTO_TESTE];
export const produtoPorId = (id: string | null | undefined) => PRODUTOS_CHECKOUT.find((p) => p.id === id);
/** "Consultoria Anual" / "Planilhas Pacote Homens": nome na cobrança, no Pixel e no aviso da venda. */
export const nomeVenda = (p: { nome: string; linha?: string }) => `${p.linha === "planilhas" ? "Planilhas" : "Consultoria"} ${p.nome}`;
export const linkCheckout = (p: Produto) => `/checkout/${p.id}`;
export const temPrecoProvisorio = PRODUTOS.some((p) => p.provisorio);

/** O que vem em todos os planos (o mesmo da página da consultoria e da Black). */
export const INCLUSO = INCLUSO_BF;

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
/** "R$ 1.349,00" */
export const reais = (v: number) => brl.format(v).replace(/ /g, " ");
/** Só o número: "449,67". */
export const valor = (v: number) => reais(v).replace("R$ ", "");
export const parcela = (p: Produto) => p.preco / p.semJuros;

const centavos = (v: number) => Math.round(v * 100) / 100;
/** Valor de cada parcela no cartão em `n` vezes: divisão simples até `semJuros`, tabela Price acima disso. */
export function valorParcela(p: Produto, n: number) {
  if (n <= p.semJuros) return centavos(p.preco / n);
  const i = p.juros ?? JUROS_AO_MES;
  return centavos((p.preco * i) / (1 - (1 + i) ** -n));
}
/** Total cobrado no cartão em `n` vezes (é o mesmo cálculo no navegador e no servidor). */
export const totalCartao = (p: Produto, n: number) => (n <= p.semJuros ? p.preco : centavos(valorParcela(p, n) * n));
/** por mês e por pessoa */
export const porMes = (p: Produto) => p.preco / p.meses / p.pessoas;

export const CTA_CONSULTORIA = whatsappUrl("Olá! Quero saber mais sobre a consultoria.");
/** Botão secundário para quem ainda tem dúvida antes de escolher o plano. */
export const CTA_DUVIDA = whatsappUrl("Olá! Tenho uma dúvida antes de escolher o plano da consultoria.");

/** Credenciais do Jayme: hero, faixa e checkout. */
export const AUTORIDADE = ["1º campeão brasileiro da WNBF", "Autor de A Musculação para Naturais", "+14 mil alunos"];

/** "R$ 2.349 à vista ou 3x de R$ 783 sem juros (equivale a R$ 195,75 por mês)": preço sem margem para expectativa errada. */
export const precoExplicito = (p: Produto) =>
  `${reais(p.preco)} à vista ou ${p.semJuros}x de ${reais(parcela(p))} sem juros (equivale a ${reais(porMes(p))} por mês${p.pessoas === 2 ? " por pessoa" : ""})`;

/**
 * Garantia/reembolso definida pelo cliente: 7 dias contados da ENTREGA do plano (treino e dieta), não da data da compra.
 * É mais do que a lei pede (art. 49 do CDC conta da compra). TODO: o advogado/contador ainda deve validar o texto.
 */
export const GARANTIA = {
  titulo: "7 dias de garantia",
  texto:
    "Recebeu o seu treino e a sua dieta e não era o que você esperava? Você tem 7 dias a partir da entrega do plano (não da data da compra) para desistir e receber 100% do valor de volta, sem precisar explicar o motivo. É só chamar a equipe no WhatsApp.",
};

export const FAQ_CONSULTORIA = [
  {
    p: "Quanto custa a consultoria do Jayme De Lamadrid?",
    r: `${PRODUTOS.map((p) => `${p.nome}: ${precoExplicito(p)}`).join(". ")}. À vista no Pix ou parcelado no cartão.`,
  },
  {
    p: "Posso parcelar?",
    r: `Sim. Todos os planos saem em até ${PARCELAS_SEM_JUROS}x sem juros no cartão. Os semestrais (individual e em casal) também em até 6x e os anuais em até 10x, com juros. No Pix o pagamento é à vista.`,
  },
  {
    p: "Como funcionam os planos em casal?",
    r: "São dois planos, um para cada pessoa, por um valor menor do que dois planos separados: o semestral em casal e o anual em casal. Cada um tem a própria avaliação, o próprio treino e a própria dieta, e os dois falam com a equipe no WhatsApp.",
  },
  {
    p: "Qual plano compensa mais?",
    r: "O anual: é o menor valor por mês de acompanhamento e ainda vem com uma ligação de alinhamento ao vivo com o Jayme, exclusiva desse plano. Ela é marcada durante a primeira semana da consultoria e dura de 20 a 30 minutos.",
  },
  {
    p: "O que está incluso na consultoria?",
    r: "Avaliação completa, treino e planejamento alimentar individualizados entregues em 3 a 5 dias úteis, suporte diário pelo WhatsApp com o Jayme e a equipe, e reavaliação todo mês com ajustes no plano.",
  },
  {
    p: "Quando começa o acompanhamento?",
    r: "Logo depois do pagamento a equipe te chama no WhatsApp e envia a avaliação. Com ela respondida, o treino e a dieta chegam em 3 a 5 dias úteis.",
  },
  {
    p: "A dieta é restritiva? Vou precisar de suplementos?",
    r: "Não. O plano é adaptado à sua rotina e ao que você gosta de comer, e suplemento só é indicado quando existe uma necessidade real.",
  },
  {
    p: "E se eu me arrepender da compra?",
    r: `${GARANTIA.texto} Como o prazo só começa quando o plano chega, você vê o seu treino e a sua dieta antes de decidir.`,
  },
  {
    p: "O pagamento é seguro?",
    r: "Sim. O pagamento é processado pelo Asaas, instituição de pagamento regulada pelo Banco Central. Os dados do cartão vão direto para eles e não ficam com a gente.",
  },
];

export const RESUMO_CONSULTORIA = `Consultoria online de treino e dieta de ${PERFIL.nome} (${PERFIL.marca}), primeiro brasileiro campeão da WNBF. Planos trimestral, semestral, anual e em casal (semestral e anual), em até ${PARCELAS_SEM_JUROS}x sem juros.`;

// ---------- campos do checkout ----------

const digitos = (v: string) => v.replace(/\D/g, "");

/** 000.000.000-00 */
export function mascaraCpf(v: string) {
  const d = digitos(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

export function cpfValido(v: string) {
  const d = digitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

/** 0000 0000 0000 0000 (Amex: 0000 000000 00000) */
export function mascaraCartao(v: string) {
  const d = digitos(v).slice(0, 19);
  if (/^3[47]/.test(d)) return d.slice(0, 15).replace(/^(\d{4})(\d{0,6})(\d{0,5}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join(" "));
  return d.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export type Bandeira = "visa" | "mastercard" | "amex" | "elo" | "hipercard" | null;
export function bandeira(v: string): Bandeira {
  const d = digitos(v);
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d)) return "elo";
  if (/^(606282|3841)/.test(d)) return "hipercard";
  if (/^4/.test(d)) return "visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "mastercard";
  if (/^3[47]/.test(d)) return "amex";
  return null;
}

/** Algoritmo de Luhn: pega erro de digitação antes de mandar ao Asaas. */
export function cartaoValido(v: string) {
  const d = digitos(v);
  if (d.length < 13 || d.length > 19) return false;
  let soma = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    soma += n;
  }
  return soma % 10 === 0;
}

/** MM/AA */
export function mascaraValidade(v: string) {
  const d = digitos(v).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export function validadeOk(v: string, hoje = new Date()) {
  const m = /^(\d{2})\/(\d{2})$/.exec(v);
  if (!m) return false;
  const mes = Number(m[1]);
  const ano = 2000 + Number(m[2]);
  if (mes < 1 || mes > 12) return false;
  return new Date(ano, mes, 1) > hoje && ano <= hoje.getFullYear() + 20;
}

// ---------- pagamento ----------

/** Etapa 1 do checkout: dados da pessoa, gravados ao clicar em "Continuar" (sem CPF). */
export type DadosCheckout = {
  /** id recebido no primeiro envio: voltar e corrigir atualiza o mesmo registro */
  checkout?: string;
  produto: ProdutoId;
  comprador: { nome: string; email: string; telefone: string };
  segundaPessoa?: { nome: string; email: string; telefone: string };
  utms: Record<string, string>;
  url?: string;
  fbp?: string;
  fbc?: string;
};

export type ResultadoDados = { ok: true; checkout: string } | { ok: false; erro: string; erros?: Record<string, string> };

/** Grava os dados da etapa 1 em /api/checkout/dados e devolve o id do checkout. */
export async function salvarDados(dados: DadosCheckout): Promise<ResultadoDados> {
  try {
    const r = await fetch("/api/checkout/dados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    });
    const d = await r.json().catch(() => null);
    if (r.ok && d?.checkout) return { ok: true, checkout: d.checkout };
    return { ok: false, erro: d?.erro ?? "Não foi possível salvar seus dados. Tente de novo.", erros: d?.erros };
  } catch {
    return { ok: false, erro: "Sem conexão. Confira a internet e tente de novo." };
  }
}

export type Pedido = {
  /** id do checkout da etapa 1 */
  checkout?: string;
  produto: ProdutoId;
  forma: "pix" | "cartao";
  parcelas: number;
  comprador: { nome: string; email: string; telefone: string; cpf: string };
  segundaPessoa?: { nome: string; email: string; telefone: string };
  /** só no cartão: o Asaas pede CEP e número do endereço do titular na análise antifraude */
  cartao?: { numero: string; titular: string; validade: string; cvv: string; cep: string; numeroEndereco: string };
  aceite: boolean;
  utms: Record<string, string>;
  url?: string;
  fbp?: string;
  fbc?: string;
};

export type StatusPedido = "PENDENTE" | "PAGO" | "RECUSADO" | "EXPIRADO" | "CANCELADO" | "ESTORNADO";
export type Pix = { qr: string; copiaECola: string; expiraEm?: string };
export type ResultadoPagamento =
  | { ok: true; pedido: string; status: StatusPedido; forma: "pix" | "cartao"; total: number; parcelas: number; pix?: Pix }
  | { ok: false; erro: string; erros?: Record<string, string> };

/**
 * Manda o pedido para /api/checkout. `chave` é a mesma enquanto a pessoa não muda nada no formulário:
 * dois cliques (ou a rede caindo e ela tentando de novo) não geram duas cobranças.
 */
export async function pagar(pedido: Pedido, chave: string): Promise<ResultadoPagamento> {
  try {
    const r = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": chave },
      body: JSON.stringify(pedido),
    });
    const dados = await r.json().catch(() => null);
    if (r.ok && dados?.pedido) return { ok: true, ...dados };
    return { ok: false, erro: dados?.erro ?? "Não foi possível concluir o pagamento. Tente de novo.", erros: dados?.erros };
  } catch {
    return { ok: false, erro: "Sem conexão. Confira a internet e tente de novo." };
  }
}

/** Situação do pedido (o Pix é pago fora do site: a tela pergunta até o webhook do Asaas confirmar). */
export async function situacao(pedido: string): Promise<StatusPedido | null> {
  try {
    const r = await fetch(`/api/checkout/${pedido}`, { cache: "no-store" });
    return r.ok ? ((await r.json()).status as StatusPedido) : null;
  } catch {
    return null;
  }
}
