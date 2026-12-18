// Contato digitado no popup da /consultoria, guardado neste navegador para o checkout abrir preenchido.
// Só nome, e-mail e WhatsApp (e a pessoa 2 no casal): CPF e cartão nunca ficam aqui.
import type { ProdutoId } from "@/lib/consultoria";

const CHAVE = "dlm-checkout";
/** formulário da Black Friday (components/black-friday/lead-form): também serve para preencher */
const CHAVE_LEAD = "dlm-lead";
/** até quando o registro gravado no banco é reaproveitado (e o checkout abre direto no pagamento) */
const VALIDADE_MS = 6 * 60 * 60 * 1000;

export const CONTATO_VAZIO = { nome: "", email: "", telefone: "", nome2: "", email2: "", telefone2: "" };
export type Contato = typeof CONTATO_VAZIO;

type Guardado = { contato: Contato; checkout?: string; produto?: ProdutoId; em?: number };
export type ContatoLido = Guardado & { /** gravado há pouco: o id do checkout ainda vale */ recente: boolean };

const texto = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");

export function lerContato(): ContatoLido | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) {
      const g = JSON.parse(bruto) as Partial<Guardado>;
      const contato = Object.fromEntries(Object.keys(CONTATO_VAZIO).map((k) => [k, texto(g.contato?.[k as keyof Contato])])) as Contato;
      const recente = typeof g.em === "number" && Date.now() - g.em < VALIDADE_MS;
      return { contato, checkout: typeof g.checkout === "string" ? g.checkout : undefined, produto: g.produto, em: g.em, recente };
    }
    const lead = localStorage.getItem(CHAVE_LEAD);
    if (lead) {
      const l = JSON.parse(lead) as Record<string, unknown>;
      return { contato: { ...CONTATO_VAZIO, nome: texto(l.nome), email: texto(l.email), telefone: texto(l.telefone) }, recente: false };
    }
  } catch {}
  return null;
}

export function guardarContato(g: Omit<Guardado, "em">) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...g, em: Date.now() }));
  } catch {}
}
