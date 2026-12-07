/**
 * Checkout interno da consultoria (/checkout/<plano> na página /consultoria, cobrado pelo Asaas).
 * Os números vêm de GET /api/checkout (src/lib/fonte-checkout.ts), que lê do schema das páginas:
 *  - checkouts: quem preencheu a etapa 1 (nome, e-mail, WhatsApp), pague ou não;
 *  - pedidos: cada tentativa de pagamento (Pix ou cartão) e o status que o webhook do Asaas atualiza.
 * Tipos e regras aqui servem ao servidor e à tela.
 */
import type { ISO } from "@/lib/dados";

/** Produtos do checkout: ordem fixa = ordem das cores das séries. */
export const PRODUTOS_CHECKOUT = [
  { id: "trimestral", nome: "Trimestral", preco: 899 },
  { id: "semestral", nome: "Semestral", preco: 1349 },
  { id: "anual", nome: "Anual", preco: 2349 },
  { id: "semestral-casal", nome: "Semestral em casal", preco: 2158 },
] as const;
export type ProdutoCheckout = (typeof PRODUTOS_CHECKOUT)[number]["id"];

export const STATUS = ["PAGO", "PENDENTE", "RECUSADO", "EXPIRADO", "CANCELADO", "ESTORNADO"] as const;
export type Status = (typeof STATUS)[number];
export const NOME_STATUS: Record<Status, string> = {
  PAGO: "Pago",
  PENDENTE: "Aguardando",
  RECUSADO: "Recusado",
  EXPIRADO: "Expirado",
  CANCELADO: "Cancelado",
  ESTORNADO: "Estornado",
};

export type Forma = "pix" | "cartao";

export type Utm = { source: string | null; medium: string | null; campaign: string | null; content: string | null; term: string | null };

export type Pedido = {
  id: string;
  /** Código da cobrança no Asaas (pay_...), do parcelamento, ou o início do id do pedido. */
  codigo: string;
  produto: string;
  produtoNome: string;
  forma: Forma;
  parcelas: number;
  valor: number;
  status: Status;
  nome: string;
  email: string;
  telefone: string;
  segundaPessoa: string | null;
  cartao: string | null;
  erro: string | null;
  utm: Utm;
  checkout: string | null;
  /** Lançada à mão no dashboard (venda fora do checkout, ajuste etc.). */
  manual: boolean;
  observacao: string | null;
  /** Data e hora em São Paulo (AAAA-MM-DDTHH:MM:SS). */
  criadoEm: string;
  pagoEm: string | null;
};

export type Checkout = {
  id: string;
  produto: string;
  produtoNome: string;
  nome: string;
  email: string;
  telefone: string;
  utm: Utm;
  criadoEm: string;
};

/** Venda lançada à mão pelo dashboard (POST /api/checkout/vendas). Datas em São Paulo (AAAA-MM-DDTHH:MM). */
export type NovaVenda = {
  produto: ProdutoCheckout;
  nome: string;
  email: string;
  telefone: string;
  segundaPessoa: { nome: string; email: string; telefone: string } | null;
  forma: Forma;
  parcelas: number;
  valor: number;
  status: Status;
  criadoEm: string;
  pagoEm: string | null;
  codigo: string | null;
  cartaoBandeira: string | null;
  cartaoFinal: string | null;
  utm: Utm;
  observacao: string | null;
};

export type DadosCheckout = {
  atualizadoEm: string;
  /** Últimos 90 dias até hoje (São Paulo). */
  dias: ISO[];
  pedidos: Pedido[];
  checkouts: Checkout[];
};

export const diaDe = (dataHora: string): ISO => dataHora.slice(0, 10);

/** Origem do checkout pelas UTMs (mesma lógica das páginas: bio = link_in_bio ou medium bio). */
export function origemDe(u: Utm) {
  const fonte = (u.source ?? "").toLowerCase();
  const meio = (u.medium ?? "").toLowerCase();
  if (u.content === "link_in_bio" || meio === "bio") return "Instagram · Bio";
  if (u.campaign) return u.campaign;
  if (meio === "stories") return "Instagram · Stories";
  if (meio === "reels") return "Instagram · Reels";
  if (fonte || meio) return fonte || meio;
  return "Direto";
}

/** "(11) 98765-4321" a partir dos dígitos. */
export function telefoneBonito(t: string) {
  const d = t.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}

export const linkWhatsapp = (telefone: string, texto: string) => {
  const d = telefone.replace(/\D/g, "");
  return `https://wa.me/${d.startsWith("55") ? d : `55${d}`}?text=${encodeURIComponent(texto)}`;
};

/** "30/11/2026 16:56" */
export const dataHora = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)} ${s.slice(11, 16)}`;
