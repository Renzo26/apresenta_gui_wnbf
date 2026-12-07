"use client";

import { LoaderCircle, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { NOME_STATUS, PRODUTOS_CHECKOUT, STATUS, type ProdutoCheckout, type Status } from "@/lib/checkout";
import { cn } from "@/lib/utils";

/** Agora em São Paulo, no formato do <input type="datetime-local">. */
const agoraSP = () => new Date().toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 16).replace(" ", "T");

const inicial = () => ({
  produto: "anual" as ProdutoCheckout,
  nome: "",
  email: "",
  telefone: "",
  segundaNome: "",
  segundaEmail: "",
  segundaTelefone: "",
  forma: "pix" as "pix" | "cartao",
  parcelas: "1",
  valor: String(PRODUTOS_CHECKOUT.find((p) => p.id === "anual")!.preco),
  status: "PAGO" as Status,
  criadoEm: agoraSP(),
  pagoEm: agoraSP(),
  codigo: "",
  cartaoBandeira: "",
  cartaoFinal: "",
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  utmContent: "",
  utmTerm: "",
  observacao: "",
});
type Campos = ReturnType<typeof inicial>;

/** Formulário de venda lançada à mão (venda pelo WhatsApp, link do Asaas, ajuste). Grava em pedidos. */
export function NovaVenda({ aberto, aoFechar, aoSalvar }: { aberto: boolean; aoFechar: () => void; aoSalvar: () => void }) {
  const [c, setC] = useState<Campos>(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const muda = <K extends keyof Campos>(k: K, v: Campos[K]) => setC((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !salvando && aoFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, aoFechar, salvando]);

  const pago = c.status === "PAGO" || c.status === "ESTORNADO";
  const casal = c.produto === "semestral-casal";

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      const r = await fetch("/api/checkout/vendas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...c,
          valor: Number(c.valor.replace(/\./g, "").replace(",", ".")),
          parcelas: c.forma === "pix" ? 1 : Number(c.parcelas),
          pagoEm: pago ? c.pagoEm : null,
          segundaPessoa: casal ? { nome: c.segundaNome, email: c.segundaEmail, telefone: c.segundaTelefone } : null,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro ?? "Não foi possível salvar");
      setC(inicial());
      aoSalvar();
      aoFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar");
    } finally {
      setSalvando(false);
    }
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {aberto && (
        <>
          <motion.div className="fixed inset-0 z-50 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !salvando && aoFechar()} />
          <motion.aside
            role="dialog"
            aria-modal
            aria-labelledby="nova-venda-titulo"
            data-lenis-prevent
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-linha bg-painel shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
          >
            <form onSubmit={salvar} className="flex min-h-0 flex-1 flex-col">
              <header className="flex items-start justify-between gap-3 border-b border-linha px-6 py-5">
                <div>
                  <h2 id="nova-venda-titulo" className="font-display text-2xl uppercase leading-none text-texto">
                    Nova venda
                  </h2>
                  <p className="mt-1.5 text-xs text-apagado">Venda feita fora do checkout (WhatsApp, link do Asaas, ajuste). Entra nos números e na lista marcada como manual.</p>
                </div>
                <button type="button" onClick={aoFechar} disabled={salvando} aria-label="Fechar" className="rounded-full border border-linha p-2 text-suave hover:text-texto">
                  <X className="size-4" />
                </button>
              </header>

              <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6">
                <Grupo titulo="Comprador">
                  <Campo rotulo="Nome completo" obrigatorio className="sm:col-span-2">
                    <input required minLength={3} value={c.nome} onChange={(e) => muda("nome", e.target.value)} className={ENTRADA} autoComplete="off" />
                  </Campo>
                  <Campo rotulo="E-mail" obrigatorio>
                    <input required type="email" value={c.email} onChange={(e) => muda("email", e.target.value)} className={ENTRADA} autoComplete="off" />
                  </Campo>
                  <Campo rotulo="WhatsApp (com DDD)" obrigatorio>
                    <input required inputMode="tel" placeholder="(11) 98765-4321" value={c.telefone} onChange={(e) => muda("telefone", e.target.value)} className={ENTRADA} />
                  </Campo>
                </Grupo>

                <Grupo titulo="Venda">
                  <Campo rotulo="Plano" obrigatorio>
                    <select
                      value={c.produto}
                      onChange={(e) => {
                        const p = PRODUTOS_CHECKOUT.find((x) => x.id === e.target.value)!;
                        setC((x) => ({ ...x, produto: p.id, valor: String(p.preco) }));
                      }}
                      className={ENTRADA}
                    >
                      {PRODUTOS_CHECKOUT.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Valor total (R$)" obrigatorio dica="Com juros, se houver">
                    <input required inputMode="decimal" value={c.valor} onChange={(e) => muda("valor", e.target.value)} className={cn(ENTRADA, "tabular")} />
                  </Campo>
                  <Campo rotulo="Status" obrigatorio>
                    <select value={c.status} onChange={(e) => muda("status", e.target.value as Status)} className={ENTRADA}>
                      {STATUS.map((s) => (
                        <option key={s} value={s}>
                          {NOME_STATUS[s]}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Data da venda" obrigatorio>
                    <input required type="datetime-local" value={c.criadoEm} onChange={(e) => muda("criadoEm", e.target.value)} className={ENTRADA} />
                  </Campo>
                  {pago && (
                    <Campo rotulo="Data do pagamento" dica="Em branco: a da venda">
                      <input type="datetime-local" value={c.pagoEm} onChange={(e) => muda("pagoEm", e.target.value)} className={ENTRADA} />
                    </Campo>
                  )}
                  <Campo rotulo="Código no Asaas" dica="pay_… ou ins_… (opcional)">
                    <input value={c.codigo} onChange={(e) => muda("codigo", e.target.value)} className={cn(ENTRADA, "font-mono")} />
                  </Campo>
                </Grupo>

                {casal && (
                  <Grupo titulo="2ª pessoa do casal">
                    <Campo rotulo="Nome" className="sm:col-span-2">
                      <input value={c.segundaNome} onChange={(e) => muda("segundaNome", e.target.value)} className={ENTRADA} autoComplete="off" />
                    </Campo>
                    <Campo rotulo="E-mail">
                      <input type="email" value={c.segundaEmail} onChange={(e) => muda("segundaEmail", e.target.value)} className={ENTRADA} autoComplete="off" />
                    </Campo>
                    <Campo rotulo="WhatsApp">
                      <input inputMode="tel" value={c.segundaTelefone} onChange={(e) => muda("segundaTelefone", e.target.value)} className={ENTRADA} />
                    </Campo>
                  </Grupo>
                )}

                <Grupo titulo="Pagamento">
                  <Campo rotulo="Forma" obrigatorio>
                    <select value={c.forma} onChange={(e) => muda("forma", e.target.value as "pix" | "cartao")} className={ENTRADA}>
                      <option value="pix">Pix</option>
                      <option value="cartao">Cartão de crédito</option>
                    </select>
                  </Campo>
                  {c.forma === "cartao" && (
                    <>
                      <Campo rotulo="Parcelas" obrigatorio>
                        <select value={c.parcelas} onChange={(e) => muda("parcelas", e.target.value)} className={ENTRADA}>
                          {Array.from({ length: 12 }, (_, i) => (
                            <option key={i + 1} value={i + 1}>
                              {i + 1}x
                            </option>
                          ))}
                        </select>
                      </Campo>
                      <Campo rotulo="Bandeira">
                        <input list="bandeiras" value={c.cartaoBandeira} onChange={(e) => muda("cartaoBandeira", e.target.value)} className={ENTRADA} />
                        <datalist id="bandeiras">
                          {["VISA", "MASTERCARD", "ELO", "AMEX", "HIPERCARD"].map((b) => (
                            <option key={b} value={b} />
                          ))}
                        </datalist>
                      </Campo>
                      <Campo rotulo="Final do cartão" dica="4 últimos dígitos">
                        <input inputMode="numeric" maxLength={4} pattern="\d{4}" value={c.cartaoFinal} onChange={(e) => muda("cartaoFinal", e.target.value.replace(/\D/g, ""))} className={cn(ENTRADA, "tabular")} />
                      </Campo>
                    </>
                  )}
                </Grupo>

                <Grupo titulo="Origem" dica="Opcional. Use para a venda contar na campanha certa em “De onde vêm”.">
                  <Campo rotulo="utm_source" dica="instagram, facebook…">
                    <input value={c.utmSource} onChange={(e) => muda("utmSource", e.target.value)} className={ENTRADA} />
                  </Campo>
                  <Campo rotulo="utm_medium" dica="bio, stories, reels, paid…">
                    <input value={c.utmMedium} onChange={(e) => muda("utmMedium", e.target.value)} className={ENTRADA} />
                  </Campo>
                  <Campo rotulo="utm_campaign">
                    <input value={c.utmCampaign} onChange={(e) => muda("utmCampaign", e.target.value)} className={ENTRADA} />
                  </Campo>
                  <Campo rotulo="utm_content">
                    <input value={c.utmContent} onChange={(e) => muda("utmContent", e.target.value)} className={ENTRADA} />
                  </Campo>
                  <Campo rotulo="utm_term" className="sm:col-span-2">
                    <input value={c.utmTerm} onChange={(e) => muda("utmTerm", e.target.value)} className={ENTRADA} />
                  </Campo>
                </Grupo>

                <Grupo titulo="Observação">
                  <Campo rotulo="Anotação interna" className="sm:col-span-2">
                    <textarea rows={3} maxLength={1000} value={c.observacao} onChange={(e) => muda("observacao", e.target.value)} className={cn(ENTRADA, "resize-y")} placeholder="Ex.: fechou pelo WhatsApp com a Ana, pagou por link do Asaas" />
                  </Campo>
                </Grupo>
              </div>

              <footer className="border-t border-linha px-6 py-4">
                {erro && (
                  <p role="alert" className="mb-3 rounded-2xl border border-erro/40 bg-erro/10 px-4 py-2.5 text-xs text-texto">
                    {erro}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button type="button" onClick={aoFechar} disabled={salvando} className="rounded-full border border-linha px-4 py-2.5 text-xs font-semibold text-suave hover:text-texto">
                    Cancelar
                  </button>
                  <button type="submit" disabled={salvando} className="inline-flex items-center gap-2 rounded-full bg-indigo px-5 py-2.5 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60">
                    {salvando && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}
                    Salvar venda
                  </button>
                </div>
              </footer>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

const ENTRADA =
  "w-full rounded-xl border border-linha bg-painel-2/50 px-3 py-2.5 text-sm text-texto outline-none placeholder:text-apagado focus:border-indigo-claro";

function Grupo({ titulo, dica, children }: { titulo: string; dica?: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-apagado">{titulo}</legend>
      {dica && <p className="mt-1 text-[0.7rem] text-apagado">{dica}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Campo({ rotulo, obrigatorio, dica, className, children }: { rotulo: string; obrigatorio?: boolean; dica?: string; className?: string; children: ReactNode }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-semibold text-suave">
        <span>
          {rotulo}
          {obrigatorio && <span className="text-bronze"> *</span>}
        </span>
        {dica && <span className="truncate text-[0.66rem] font-normal text-apagado">{dica}</span>}
      </span>
      {children}
    </label>
  );
}
