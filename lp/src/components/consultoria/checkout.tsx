"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, CreditCard, Lock, QrCode, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Logo } from "@/components/sections/header";
import {
  INCLUSO,
  bandeira,
  cartaoValido,
  cpfValido,
  mascaraCartao,
  mascaraCpf,
  mascaraValidade,
  pagar,
  produtoPorId,
  reais,
  validadeOk,
  type ProdutoId,
} from "@/lib/consultoria";
import { mascaraTelefone } from "@/lib/lead";
import { origem } from "@/lib/rastreio";
import { cn } from "@/lib/utils";

type Forma = "pix" | "cartao";
const VAZIO = { nome: "", email: "", telefone: "", cpf: "", nome2: "", email2: "", telefone2: "", numero: "", titular: "", validade: "", cvv: "" };
type Campos = typeof VAZIO;
type Erros = Partial<Record<keyof Campos | "aceite", string>>;

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const nomeOk = (v: string) => v.trim().split(/\s+/).filter(Boolean).length >= 2;
const telOk = (v: string) => [10, 11].includes(v.replace(/\D/g, "").length);

const MASCARAS: Partial<Record<keyof Campos, (s: string) => string>> = {
  telefone: mascaraTelefone,
  telefone2: mascaraTelefone,
  cpf: mascaraCpf,
  numero: mascaraCartao,
  validade: mascaraValidade,
  cvv: (s) => s.replace(/\D/g, "").slice(0, 4),
};

/**
 * Checkout interno de um plano (/checkout/<id>), no design da Black em azul: dados, forma de pagamento e resumo.
 * A cobrança (Asaas) entra depois em `pagar()` (src/lib/consultoria.ts). Os dados do cartão não saem do navegador.
 */
export function CheckoutConsultoria({ id }: { id: ProdutoId }) {
  const produto = produtoPorId(id)!;
  const casal = produto.pessoas === 2;

  const [c, setC] = useState<Campos>(VAZIO);
  const [forma, setForma] = useState<Forma>("pix");
  const [parcelas, setParcelas] = useState(produto.semJuros);
  const [aceite, setAceite] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<Forma | null>(null);

  const comJuros = forma === "cartao" && parcelas > produto.semJuros;
  const band = bandeira(c.numero);
  const opcoes = useMemo(
    () =>
      Array.from({ length: produto.maxParcelas }, (_, i) => {
        const n = i + 1;
        return { n, texto: n <= produto.semJuros ? `${n}x de ${reais(produto.preco / n)} sem juros` : `${n}x com juros (valor final na confirmação)` };
      }),
    [produto],
  );

  const mudar = (k: keyof Campos, v: string) => {
    setC((x) => ({ ...x, [k]: MASCARAS[k]?.(v) ?? v }));
    if (erros[k]) setErros((e) => ({ ...e, [k]: undefined }));
  };

  const validar = (): Erros => {
    const e: Erros = {};
    if (!nomeOk(c.nome)) e.nome = "Digite nome e sobrenome.";
    if (!emailOk(c.email)) e.email = "Digite um e-mail válido.";
    if (!telOk(c.telefone)) e.telefone = "Digite o WhatsApp com DDD.";
    if (!cpfValido(c.cpf)) e.cpf = "CPF inválido.";
    if (casal) {
      if (!nomeOk(c.nome2)) e.nome2 = "Digite nome e sobrenome.";
      if (!emailOk(c.email2)) e.email2 = "Digite um e-mail válido.";
      else if (c.email2.trim().toLowerCase() === c.email.trim().toLowerCase()) e.email2 = "Use um e-mail diferente do seu.";
      if (!telOk(c.telefone2)) e.telefone2 = "Digite o WhatsApp com DDD.";
    }
    if (forma === "cartao") {
      if (!cartaoValido(c.numero)) e.numero = "Confira o número do cartão.";
      if (!nomeOk(c.titular)) e.titular = "Como está impresso no cartão.";
      if (!validadeOk(c.validade)) e.validade = "Validade inválida.";
      const tam = band === "amex" ? 4 : 3;
      if (c.cvv.length !== tam) e.cvv = `${tam} dígitos.`;
    }
    if (!aceite) e.aceite = "É preciso aceitar os termos.";
    return e;
  };

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    if (enviando) return;
    const e = validar();
    setErros(e);
    const primeiro = Object.keys(e)[0];
    if (primeiro) {
      document.getElementById(`ck-${primeiro}`)?.focus();
      return;
    }
    setEnviando(true);
    const r = await pagar({
      produto: produto.id,
      forma,
      parcelas: forma === "pix" ? 1 : parcelas,
      comprador: { nome: c.nome.trim(), email: c.email.trim(), telefone: c.telefone, cpf: c.cpf },
      segundaPessoa: casal ? { nome: c.nome2.trim(), email: c.email2.trim(), telefone: c.telefone2 } : undefined,
      utms: origem(),
    });
    setEnviando(false);
    if (r.ok) {
      setFeito(forma);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else setErros({ aceite: r.erro });
  };

  const campo = (k: keyof Campos, rotulo: string, extra: InputHTMLAttributes<HTMLInputElement> = {}, largura = "") => (
    <div className={largura}>
      <label htmlFor={`ck-${k}`} className="text-xs font-semibold uppercase tracking-[0.14em] text-bone/70">
        {rotulo}
      </label>
      <input
        id={`ck-${k}`}
        name={k}
        value={c[k]}
        onChange={(e) => mudar(k, e.target.value)}
        aria-invalid={Boolean(erros[k])}
        aria-describedby={erros[k] ? `ck-${k}-erro` : undefined}
        className={cn(
          "mt-1.5 w-full rounded-xl border bg-bone/[0.04] px-4 py-3.5 text-base text-bone outline-none transition-colors placeholder:text-bone/30 focus:border-ouro",
          erros[k] ? "border-red-400" : "border-bone/15",
        )}
        {...extra}
      />
      {erros[k] && (
        <p id={`ck-${k}-erro`} role="alert" className="mt-1 text-xs text-red-300">
          {erros[k]}
        </p>
      )}
    </div>
  );

  return (
    <div className="tema-azul min-h-svh bg-carvao p-2.5 text-bone sm:p-4">
      <div className="grain relative isolate overflow-hidden rounded-[2rem] bg-grafite sm:rounded-[2.75rem]">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: "radial-gradient(50% 40% at 85% 0%, rgba(74,120,255,0.22) 0%, transparent 70%)" }} />

        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-10 sm:py-7">
          <Logo />
          <Link href="/consultoria#planos" className="flex items-center gap-2 text-sm font-semibold text-bone/70 transition-colors hover:text-bone">
            <ArrowLeft className="size-4" aria-hidden /> Ver os planos
          </Link>
        </header>

        <main className="mx-auto max-w-6xl px-5 pb-16 sm:px-10 sm:pb-24">
          <p className="flex items-center gap-3 text-[0.65rem] font-bold uppercase tracking-[0.28em] text-ouro sm:text-xs">
            <span className="h-px w-8 bg-current" /> Checkout seguro
          </p>
          <h1 className="mt-4 font-display text-[clamp(2.6rem,6vw,5rem)] uppercase leading-[0.9]">
            Consultoria <span className="font-serif normal-case italic text-ouro">{produto.nome.toLowerCase()}</span>
          </h1>

          <AnimatePresence mode="wait">
            {feito ? (
              <motion.div key="feito" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-10">
                <Confirmacao forma={feito} plano={produto.nome} total={produto.preco} aoVoltar={() => setFeito(null)} />
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={enviar} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-start">
                <div className="space-y-6 lg:col-span-7">
                  <Bloco numero="1" titulo={casal ? "Seus dados (pessoa 1)" : "Seus dados"}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {campo("nome", "Nome completo", { autoComplete: "name", placeholder: "Seu nome e sobrenome" }, "sm:col-span-2")}
                      {campo("email", "E-mail", { type: "email", inputMode: "email", autoComplete: "email", placeholder: "voce@email.com" })}
                      {campo("telefone", "WhatsApp", { type: "tel", inputMode: "tel", autoComplete: "tel-national", placeholder: "(11) 99999-9999" })}
                      {campo("cpf", "CPF", { inputMode: "numeric", placeholder: "000.000.000-00" })}
                    </div>
                  </Bloco>

                  {casal && (
                    <Bloco numero="2" titulo="Dados da pessoa 2" icone={<Users className="size-4 text-ouro" aria-hidden />}>
                      <p className="-mt-2 mb-4 text-sm text-bone/55">Cada um recebe a própria avaliação, treino e dieta. O pagamento é feito por você.</p>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {campo("nome2", "Nome completo", { autoComplete: "off", placeholder: "Nome e sobrenome" }, "sm:col-span-2")}
                        {campo("email2", "E-mail", { type: "email", inputMode: "email", autoComplete: "off", placeholder: "email@exemplo.com" })}
                        {campo("telefone2", "WhatsApp", { type: "tel", inputMode: "tel", autoComplete: "off", placeholder: "(11) 99999-9999" })}
                      </div>
                    </Bloco>
                  )}

                  <Bloco numero={casal ? "3" : "2"} titulo="Pagamento">
                    <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-3">
                      {(
                        [
                          ["pix", "Pix", "Aprovação na hora", QrCode],
                          ["cartao", "Cartão", `Até ${produto.semJuros}x sem juros`, CreditCard],
                        ] as const
                      ).map(([fid, nome, sub, Icone]) => (
                        <button
                          key={fid}
                          type="button"
                          role="radio"
                          aria-checked={forma === fid}
                          onClick={() => setForma(fid)}
                          className={cn(
                            "flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors",
                            forma === fid ? "border-ouro bg-ouro/15" : "border-bone/15 bg-bone/[0.03] hover:border-bone/35",
                          )}
                        >
                          <Icone className={cn("size-5 shrink-0", forma === fid ? "text-ouro" : "text-bone/50")} aria-hidden />
                          <span>
                            <span className="block text-sm font-bold">{nome}</span>
                            <span className="block text-xs text-bone/55">{sub}</span>
                          </span>
                        </button>
                      ))}
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      {forma === "pix" ? (
                        <motion.p key="pix" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-5 rounded-2xl bg-bone/[0.04] p-4 text-sm leading-relaxed text-bone/70">
                          Ao confirmar, aparecem o <strong className="text-bone">QR Code</strong> e o código <strong className="text-bone">copia e cola</strong>. A vaga é confirmada assim que o pagamento cai, em segundos.
                        </motion.p>
                      ) : (
                        <motion.div key="cartao" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-5 grid gap-4 sm:grid-cols-2">
                          <div className="relative sm:col-span-2">
                            {campo("numero", "Número do cartão", { inputMode: "numeric", autoComplete: "cc-number", placeholder: "0000 0000 0000 0000" })}
                            {band && (
                              <span className="pointer-events-none absolute right-3 top-[2.4rem] rounded-md bg-ouro px-2 py-0.5 text-[0.62rem] font-extrabold uppercase tracking-wider text-carvao">
                                {band}
                              </span>
                            )}
                          </div>
                          {campo("titular", "Nome no cartão", { autoComplete: "cc-name", placeholder: "Como está impresso" }, "sm:col-span-2")}
                          {campo("validade", "Validade", { inputMode: "numeric", autoComplete: "cc-exp", placeholder: "MM/AA" })}
                          {campo("cvv", "CVV", { inputMode: "numeric", autoComplete: "cc-csc", placeholder: band === "amex" ? "4 dígitos" : "3 dígitos" })}
                          <div className="sm:col-span-2">
                            <label htmlFor="ck-parcelas" className="text-xs font-semibold uppercase tracking-[0.14em] text-bone/70">
                              Parcelas
                            </label>
                            <select
                              id="ck-parcelas"
                              value={parcelas}
                              onChange={(e) => setParcelas(Number(e.target.value))}
                              className="mt-1.5 w-full appearance-none rounded-xl border border-bone/15 bg-bone/[0.04] px-4 py-3.5 text-base text-bone outline-none focus:border-ouro"
                            >
                              {opcoes.map((o) => (
                                <option key={o.n} value={o.n} className="bg-carvao">
                                  {o.texto}
                                </option>
                              ))}
                            </select>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Bloco>
                </div>

                {/* resumo: cartão azul, fixo ao lado no computador */}
                <aside className="lg:sticky lg:top-6 lg:col-span-5">
                  <div className="rounded-[2rem] bg-ouro p-6 text-carvao sm:p-8">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.2em] text-carvao/70">Resumo do pedido</p>
                      {produto.destaque && <span className="rounded-full bg-carvao px-3 py-1 text-[0.6rem] font-extrabold uppercase tracking-[0.16em] text-ouro">{produto.destaque}</span>}
                    </div>
                    <h2 className="mt-3 font-display text-[2.6rem] uppercase leading-none">{produto.nome}</h2>
                    <p className="mt-1 font-serif text-xl italic text-carvao/60">
                      {produto.meses} meses de acompanhamento{casal ? " · 2 pessoas" : ""}
                    </p>

                    <ul className="mt-5 grid gap-1.5 border-t border-carvao/15 pt-5 text-sm">
                      {[...INCLUSO.map((i) => i.titulo), ...(produto.exclusivo ? [produto.exclusivo] : [])].map((t) => (
                        <li key={t} className="flex gap-2.5">
                          <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-carvao text-ouro">
                            <Check className="size-2.5" strokeWidth={3} />
                          </span>
                          {t}
                        </li>
                      ))}
                    </ul>

                    <dl className="mt-6 space-y-2 border-t border-carvao/15 pt-5 text-sm">
                      {produto.de && (
                        <div className="flex justify-between text-carvao/60">
                          <dt>De</dt>
                          <dd className="line-through">{reais(produto.de)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <dt className="text-carvao/70">Forma</dt>
                        <dd className="font-bold">{forma === "pix" ? "Pix à vista" : `Cartão em ${parcelas}x${comJuros ? " com juros" : " sem juros"}`}</dd>
                      </div>
                      <div className="flex items-end justify-between pt-1">
                        <dt className="font-bold">Total</dt>
                        <dd className="text-right">
                          <span className="block font-display text-5xl leading-none">{reais(produto.preco)}</span>
                          {forma === "cartao" && !comJuros && parcelas > 1 && (
                            <span className="text-xs font-semibold text-carvao/70">
                              {parcelas}x de {reais(produto.preco / parcelas)}
                            </span>
                          )}
                          {comJuros && <span className="text-xs font-semibold text-carvao/70">+ juros do parcelamento</span>}
                        </dd>
                      </div>
                    </dl>

                    <label className="mt-6 flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-carvao/80">
                      <input
                        id="ck-aceite"
                        type="checkbox"
                        checked={aceite}
                        onChange={(e) => {
                          setAceite(e.target.checked);
                          setErros((x) => ({ ...x, aceite: undefined }));
                        }}
                        className="mt-0.5 size-4 shrink-0 accent-carvao"
                      />
                      Li e aceito os termos da consultoria e a política de privacidade. Sei que o acompanhamento começa após a avaliação.
                    </label>
                    {erros.aceite && (
                      <p role="alert" className="mt-2 text-xs font-bold text-red-800">
                        {erros.aceite}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={enviando}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-carvao py-4 text-sm font-extrabold uppercase tracking-[0.08em] text-ouro transition-colors hover:bg-grafite disabled:opacity-70"
                    >
                      <Lock className="size-4" aria-hidden />
                      {enviando ? "Processando…" : forma === "pix" ? `Gerar Pix de ${reais(produto.preco)}` : `Pagar ${reais(produto.preco)}`}
                    </button>
                    <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-carvao/65">
                      <ShieldCheck className="size-3.5" aria-hidden /> Pagamento processado pelo Asaas. Não guardamos os dados do cartão.
                    </p>
                  </div>
                </aside>
              </motion.form>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

function Bloco({ numero, titulo, icone, children }: { numero: string; titulo: string; icone?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="rounded-[2rem] bg-carvao p-5 ring-1 ring-bone/10 sm:p-7">
      <legend className="sr-only">{titulo}</legend>
      <p className="mb-5 flex items-center gap-3 font-display text-2xl uppercase tracking-wide" aria-hidden>
        <span className="grid size-9 place-items-center rounded-full bg-ouro font-display text-base text-carvao">{numero}</span>
        {titulo}
        {icone}
      </p>
      {children}
    </fieldset>
  );
}

/** Depois de confirmar. Por enquanto é demonstração: a cobrança entra com o Asaas. */
function Confirmacao({ forma, plano, total, aoVoltar }: { forma: Forma; plano: string; total: number; aoVoltar: () => void }) {
  return (
    <div className="grid gap-8 rounded-[2rem] bg-carvao p-6 ring-1 ring-bone/10 sm:p-10 lg:grid-cols-12 lg:items-center">
      <div className="lg:col-span-7">
        <span className="grid size-12 place-items-center rounded-full bg-ouro text-carvao">
          <Check className="size-6" strokeWidth={3} aria-hidden />
        </span>
        <h2 className="mt-5 font-display text-[clamp(2.4rem,5vw,3.6rem)] uppercase leading-none">
          {forma === "pix" ? "Pix gerado" : "Pedido recebido"} <span className="font-serif normal-case italic text-ouro">· {plano}</span>
        </h2>
        <p className="mt-4 max-w-lg leading-relaxed text-bone/70">
          {forma === "pix"
            ? `Pague ${reais(total)} pelo QR Code ou pelo código copia e cola. Assim que cair, você recebe a confirmação no e-mail e a equipe te chama no WhatsApp para a avaliação.`
            : "Assim que o pagamento for aprovado, você recebe a confirmação no e-mail e a equipe te chama no WhatsApp para a avaliação."}
        </p>
        <p className="mt-6 inline-block rounded-full border border-ouro/50 px-3 py-1 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-ouro">
          Demonstração: a cobrança via Asaas ainda não está ligada
        </p>
        <div>
          <button type="button" onClick={aoVoltar} className="mt-6 text-sm font-semibold text-bone/60 underline-offset-4 hover:text-bone hover:underline">
            Voltar ao checkout
          </button>
        </div>
      </div>
      {forma === "pix" && (
        <div className="lg:col-span-5">
          <div className="mx-auto grid aspect-square w-full max-w-[16rem] place-items-center rounded-2xl bg-bone p-6 text-center text-carvao/40">
            <span>
              <QrCode className="mx-auto size-16" aria-hidden />
              <span className="mt-3 block text-xs font-semibold uppercase tracking-[0.14em]">QR Code do Asaas</span>
            </span>
          </div>
          <button type="button" disabled className="mx-auto mt-4 block w-full max-w-[16rem] rounded-full border border-bone/20 py-3 text-xs font-bold uppercase tracking-[0.12em] text-bone/40">
            Copiar código Pix
          </button>
        </div>
      )}
    </div>
  );
}
