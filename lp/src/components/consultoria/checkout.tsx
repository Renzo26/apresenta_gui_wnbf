"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Clock, Copy, CreditCard, Lock, Pencil, QrCode, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Logo } from "@/components/sections/header";
import {
  GARANTIA,
  INCLUSO,
  bandeira,
  cartaoValido,
  cpfValido,
  mascaraCartao,
  mascaraCpf,
  mascaraValidade,
  nomeVenda,
  pagar,
  produtoPorId,
  reais,
  salvarDados,
  situacao,
  totalCartao,
  validadeOk,
  valorParcela,
  type Produto,
  type ProdutoId,
  type ResultadoPagamento,
  type StatusPedido,
} from "@/lib/consultoria";
import { ACESSO_PLANILHAS, GARANTIA_PLANILHAS } from "@/lib/planilhas";
import { lerContato } from "@/lib/contato-checkout";
import { mascaraTelefone } from "@/lib/lead";
import { codigoCampanha, evento, idsMeta, novoEventId, origem } from "@/lib/rastreio";
import { cn } from "@/lib/utils";

type Forma = "pix" | "cartao";

/** O que muda na tela entre um plano da consultoria e um pacote de planilhas. */
function textosDe(p: Produto) {
  if (p.linha === "planilhas")
    return {
      titulo: "Planilhas",
      voltar: { href: "/planilhas#pacotes", texto: "Ver os pacotes" },
      subtitulo: p.subtitulo ?? "",
      inclui: p.inclui ?? [],
      pix: "O acesso à área de membros é liberado assim que o pagamento cai, em segundos.",
      aceite: `Li e aceito os termos de uso e a política de privacidade. Sei que o acesso ao portal vale ${p.teste ? "7 dias" : `${p.meses} meses`} e que os PDFs que eu baixar são meus para sempre.`,
      garantia: GARANTIA_PLANILHAS,
      nota: p.teste ? null : ACESSO_PLANILHAS.titulo,
    };
  return {
    titulo: "Consultoria",
    voltar: { href: "/consultoria#planos", texto: "Ver os planos" },
    subtitulo: `${p.meses} meses de acompanhamento${p.pessoas === 2 ? " · 2 pessoas" : ""}`,
    inclui: [...INCLUSO.map((i) => i.titulo), ...(p.exclusivo ? [p.exclusivo] : [])],
    pix: "A vaga é confirmada assim que o pagamento cai, em segundos.",
    aceite: "Li e aceito os termos da consultoria e a política de privacidade. Sei que o acompanhamento começa após a avaliação.",
    garantia: GARANTIA,
    nota: null,
  };
}
const VAZIO = { nome: "", email: "", telefone: "", cpf: "", nome2: "", email2: "", telefone2: "", numero: "", titular: "", validade: "", cvv: "", cep: "", numeroEndereco: "" };
type Campos = typeof VAZIO;
type Erros = Partial<Record<keyof Campos | "aceite" | "parcelas", string>>;
type Feito = Extract<ResultadoPagamento, { ok: true }>;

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
  cep: (s) => s.replace(/\D/g, "").slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2"),
  numeroEndereco: (s) => s.slice(0, 20),
};

/**
 * Checkout interno de um plano (/checkout/<id>), no design da Black em azul, em 2 etapas:
 * 1) dados da pessoa: "Continuar" grava em /api/checkout/dados (fica o contato de quem não paga);
 * 2) forma de pagamento, CPF e cartão: `pagar()` manda para /api/checkout, que cobra no Asaas.
 * Quem vem do popup da /consultoria (ConFormCheckout) já gravou a etapa 1: o checkout abre preenchido, na etapa 2.
 * O CPF e o cartão vão só para o Asaas, nada disso fica gravado.
 */
export function CheckoutConsultoria({ id }: { id: ProdutoId }) {
  const produto = produtoPorId(id)!;
  const casal = produto.pessoas === 2;
  const tx = textosDe(produto);

  const [c, setC] = useState<Campos>(VAZIO);
  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [checkout, setCheckout] = useState<string>();
  const [forma, setForma] = useState<Forma>("pix");
  const [parcelas, setParcelas] = useState(produto.semJuros);
  const [aceite, setAceite] = useState(false);
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<Feito | null>(null);
  // mesma chave enquanto nada muda no formulário: clique duplo ou nova tentativa após queda de rede não cobram 2x
  const chave = useRef("");

  const comJuros = forma === "cartao" && parcelas > produto.semJuros;
  const total = forma === "pix" ? produto.preco : totalCartao(produto, parcelas);

  useEffect(() => {
    const o = origem();
    evento("InitiateCheckout", {
      value: produto.preco,
      currency: "BRL",
      content_name: nomeVenda(produto),
      campanha: codigoCampanha(o),
      utm_source: o.utm_source,
      utm_content: o.utm_content,
    });

    // contato do popup da /consultoria (ou de uma visita anterior) neste navegador
    const salvo = lerContato();
    if (!salvo) return;
    const k = salvo.contato;
    const preenchido = { ...k, ...(casal ? {} : { nome2: "", email2: "", telefone2: "" }) };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura do armazenamento do navegador ao abrir (a página sai pronta do build)
    setC((x) => (x.nome ? x : { ...x, ...preenchido }));
    // gravado há pouco, para este plano e completo: pula direto para o pagamento
    const completo = nomeOk(k.nome) && emailOk(k.email) && telOk(k.telefone) && (!casal || (nomeOk(k.nome2) && emailOk(k.email2) && telOk(k.telefone2)));
    if (salvo.recente && salvo.checkout && salvo.produto === produto.id && completo) {
      setCheckout(salvo.checkout);
      setEtapa(2);
      evento("AddPaymentInfo", { value: produto.preco, currency: "BRL", content_name: nomeVenda(produto) });
    }
  }, [produto, casal]);
  const band = bandeira(c.numero);
  const opcoes = Array.from({ length: produto.maxParcelas }, (_, i) => {
    const n = i + 1;
    const cada = reais(valorParcela(produto, n));
    return { n, texto: n <= produto.semJuros ? `${n}x de ${cada} sem juros` : `${n}x de ${cada} (total ${reais(totalCartao(produto, n))})` };
  });

  const mudar = (k: keyof Campos, v: string) => {
    chave.current = "";
    setC((x) => ({ ...x, [k]: MASCARAS[k]?.(v) ?? v }));
    if (erros[k]) setErros((e) => ({ ...e, [k]: undefined }));
  };

  const validarDados = (): Erros => {
    const e: Erros = {};
    if (!nomeOk(c.nome)) e.nome = "Digite nome e sobrenome.";
    if (!emailOk(c.email)) e.email = "Digite um e-mail válido.";
    if (!telOk(c.telefone)) e.telefone = "Digite o WhatsApp com DDD.";
    if (casal) {
      if (!nomeOk(c.nome2)) e.nome2 = "Digite nome e sobrenome.";
      if (!emailOk(c.email2)) e.email2 = "Digite um e-mail válido.";
      else if (c.email2.trim().toLowerCase() === c.email.trim().toLowerCase()) e.email2 = "Use um e-mail diferente do seu.";
      if (!telOk(c.telefone2)) e.telefone2 = "Digite o WhatsApp com DDD.";
    }
    return e;
  };

  const validarPagamento = (): Erros => {
    const e: Erros = {};
    if (!cpfValido(c.cpf)) e.cpf = "CPF inválido.";
    if (forma === "cartao") {
      if (!cartaoValido(c.numero)) e.numero = "Confira o número do cartão.";
      if (!nomeOk(c.titular)) e.titular = "Como está impresso no cartão.";
      if (!validadeOk(c.validade)) e.validade = "Validade inválida.";
      const tam = band === "amex" ? 4 : 3;
      if (c.cvv.length !== tam) e.cvv = `${tam} dígitos.`;
      if (c.cep.replace(/\D/g, "").length !== 8) e.cep = "CEP inválido.";
      if (!c.numeroEndereco.trim()) e.numeroEndereco = "Número da casa ou prédio.";
    }
    if (!aceite) e.aceite = "É preciso aceitar os termos.";
    return e;
  };

  const focar = (e: Erros) => {
    const primeiro = Object.keys(e)[0];
    if (primeiro) document.getElementById(`ck-${primeiro}`)?.focus();
    return Boolean(primeiro);
  };

  const topo = () => document.getElementById("ck-etapas")?.scrollIntoView({ behavior: "smooth", block: "start" });

  // etapa 1: grava os dados e vai para o pagamento
  const continuar = async () => {
    const e = validarDados();
    setErros(e);
    if (focar(e)) return;
    setEnviando(true);
    const r = await salvarDados({
      checkout,
      produto: produto.id,
      comprador: { nome: c.nome.trim(), email: c.email.trim(), telefone: c.telefone },
      segundaPessoa: casal ? { nome: c.nome2.trim(), email: c.email2.trim(), telefone: c.telefone2 } : undefined,
      utms: origem(),
      url: window.location.href,
      ...idsMeta(),
    });
    setEnviando(false);
    if (!r.ok) {
      const doServidor = (r.erros ?? {}) as Erros;
      setErros({ ...doServidor, nome: Object.keys(doServidor).length ? doServidor.nome : r.erro });
      focar(Object.keys(doServidor).length ? doServidor : { nome: r.erro });
      return;
    }
    setCheckout(r.checkout);
    evento("AddPaymentInfo", { value: produto.preco, currency: "BRL", content_name: nomeVenda(produto) });
    setEtapa(2);
    topo();
  };

  const voltarDados = () => {
    setErros({});
    setEtapa(1);
    topo();
  };

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    if (enviando) return;
    if (etapa === 1) return continuar();
    const d = validarDados();
    if (Object.keys(d).length) {
      setEtapa(1);
      setErros(d);
      return;
    }
    const e = validarPagamento();
    setErros(e);
    if (focar(e)) return;
    setEnviando(true);
    chave.current ||= novoEventId();
    const r = await pagar(
      {
        checkout,
        produto: produto.id,
        forma,
        parcelas: forma === "pix" ? 1 : parcelas,
        comprador: { nome: c.nome.trim(), email: c.email.trim(), telefone: c.telefone, cpf: c.cpf },
        segundaPessoa: casal ? { nome: c.nome2.trim(), email: c.email2.trim(), telefone: c.telefone2 } : undefined,
        cartao: forma === "cartao" ? { numero: c.numero, titular: c.titular.trim(), validade: c.validade, cvv: c.cvv, cep: c.cep, numeroEndereco: c.numeroEndereco.trim() } : undefined,
        aceite,
        utms: origem(),
        url: window.location.href,
        ...idsMeta(),
      },
      chave.current,
    );
    setEnviando(false);
    if (r.ok) {
      setC((x) => ({ ...x, numero: "", validade: "", cvv: "" })); // o cartão não fica na tela
      setFeito(r);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      chave.current = ""; // recusado: a próxima tentativa é um pedido novo
      const doServidor = (r.erros ?? {}) as Erros;
      const deDados = (["nome", "email", "telefone", "nome2", "email2", "telefone2"] as const).some((k) => doServidor[k]);
      if (deDados) setEtapa(1);
      setErros({ ...doServidor, aceite: Object.keys(doServidor).length ? doServidor.aceite : r.erro });
      setTimeout(() => focar(doServidor), 0);
    }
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
          <Link href={tx.voltar.href} className="flex items-center gap-2 text-sm font-semibold text-bone/70 transition-colors hover:text-bone">
            <ArrowLeft className="size-4" aria-hidden /> {tx.voltar.texto}
          </Link>
        </header>

        <main className="mx-auto max-w-6xl px-5 pb-16 sm:px-10 sm:pb-24">
          <p className="flex items-center gap-3 text-[0.65rem] font-bold uppercase tracking-[0.28em] text-ouro sm:text-xs">
            <span className="h-px w-8 bg-current" /> Checkout seguro
          </p>
          <h1 className="mt-4 font-display text-[clamp(2.6rem,6vw,5rem)] uppercase leading-[0.9]">
            {tx.titulo} <span className="font-serif normal-case italic text-ouro">{produto.nome.toLowerCase()}</span>
          </h1>

          <AnimatePresence mode="wait">
            {feito ? (
              <motion.div key="feito" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-10">
                <Confirmacao feito={feito} produto={produto} email={c.email.trim()} aoVoltar={() => setFeito(null)} />
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={enviar} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-start">
                <div className="min-w-0 space-y-6 lg:col-span-7">
                  <Etapas atual={etapa} aoVoltar={voltarDados} />

                  {etapa === 1 ? (
                    <>
                      <Bloco numero="1" titulo={casal ? "Seus dados (pessoa 1)" : "Seus dados"}>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {campo("nome", "Nome completo", { autoComplete: "name", placeholder: "Seu nome e sobrenome" }, "sm:col-span-2")}
                          {campo("email", "E-mail", { type: "email", inputMode: "email", autoComplete: "email", placeholder: "voce@email.com" })}
                          {campo("telefone", "WhatsApp", { type: "tel", inputMode: "tel", autoComplete: "tel-national", placeholder: "(11) 99999-9999" })}
                        </div>
                      </Bloco>

                      {casal && (
                        <Bloco titulo="Dados da pessoa 2" icone={<Users className="size-4 text-ouro" aria-hidden />}>
                          <p className="-mt-2 mb-4 text-sm text-bone/55">Cada um recebe a própria avaliação, treino e dieta. O pagamento é feito por você.</p>
                          <div className="grid gap-4 sm:grid-cols-2">
                            {campo("nome2", "Nome completo", { autoComplete: "off", placeholder: "Nome e sobrenome" }, "sm:col-span-2")}
                            {campo("email2", "E-mail", { type: "email", inputMode: "email", autoComplete: "off", placeholder: "email@exemplo.com" })}
                            {campo("telefone2", "WhatsApp", { type: "tel", inputMode: "tel", autoComplete: "off", placeholder: "(11) 99999-9999" })}
                          </div>
                        </Bloco>
                      )}
                    </>
                  ) : (
                    <>
                      {/* dados já salvos, em uma linha, com atalho para corrigir */}
                      <div className="flex items-start justify-between gap-4 rounded-[2rem] bg-carvao p-5 ring-1 ring-bone/10 sm:px-7">
                        <div className="min-w-0 text-sm">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-bone/50">Seus dados</p>
                          <p className="mt-1.5 truncate font-bold">{c.nome.trim()}</p>
                          <p className="truncate text-bone/60">{c.email.trim()}</p>
                          <p className="text-bone/60">{c.telefone}</p>
                          {casal && <p className="mt-1 truncate text-bone/60">Pessoa 2: {c.nome2.trim()}</p>}
                        </div>
                        <button type="button" onClick={voltarDados} className="flex shrink-0 items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-ouro hover:text-bone">
                          <Pencil className="size-3.5" aria-hidden /> Alterar
                        </button>
                      </div>

                      <Bloco numero="2" titulo="Pagamento">
                        <div className="mb-5">{campo("cpf", "CPF de quem paga", { inputMode: "numeric", autoComplete: "off", placeholder: "000.000.000-00" })}</div>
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
                              onClick={() => {
                                chave.current = "";
                                setForma(fid);
                              }}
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
                              Ao confirmar, aparecem o <strong className="text-bone">QR Code</strong> e o código <strong className="text-bone">copia e cola</strong>. {tx.pix}
                            </motion.p>
                          ) : (
                            <motion.div key="cartao" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-5 grid gap-4 sm:grid-cols-2">
                              <div className="relative sm:col-span-2">
                                {campo("numero", "Número do cartão", { inputMode: "numeric", autoComplete: "cc-number", placeholder: "0000 0000 0000 0000" })}
                                {band && (
                                  <span className="pointer-events-none absolute right-3 top-[2.4rem] rounded-md bg-ouro px-2 py-0.5 text-[0.62rem] font-extrabold uppercase tracking-wider text-white">
                                    {band}
                                  </span>
                                )}
                              </div>
                              {campo("titular", "Nome no cartão", { autoComplete: "cc-name", placeholder: "Como está impresso" }, "sm:col-span-2")}
                              {campo("validade", "Validade", { inputMode: "numeric", autoComplete: "cc-exp", placeholder: "MM/AA" })}
                              {campo("cvv", "CVV", { inputMode: "numeric", autoComplete: "cc-csc", placeholder: band === "amex" ? "4 dígitos" : "3 dígitos" })}
                              {campo("cep", "CEP do titular", { inputMode: "numeric", autoComplete: "postal-code", placeholder: "00000-000" })}
                              {campo("numeroEndereco", "Número do endereço", { autoComplete: "address-line2", placeholder: "Ex.: 120" })}
                              <div className="sm:col-span-2">
                                <label htmlFor="ck-parcelas" className="text-xs font-semibold uppercase tracking-[0.14em] text-bone/70">
                                  Parcelas
                                </label>
                                <select
                                  id="ck-parcelas"
                                  value={parcelas}
                                  onChange={(e) => {
                                    chave.current = "";
                                    setParcelas(Number(e.target.value));
                                  }}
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
                    </>
                  )}
                </div>

                {/* resumo: cartão branco, fixo ao lado no computador */}
                <aside className="min-w-0 lg:sticky lg:top-6 lg:col-span-5">
                  <div className="rounded-[2rem] bg-white p-6 text-carvao shadow-[0_24px_60px_-30px_rgba(0,0,0,0.6)] sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.2em] text-carvao/55">Resumo do pedido</p>
                      {produto.destaque && <span className="shrink-0 whitespace-nowrap rounded-full bg-ouro px-3 py-1 text-[0.6rem] font-extrabold uppercase tracking-[0.12em] text-white">{produto.destaque}</span>}
                    </div>
                    <h2 className="mt-3 font-display text-[2.6rem] uppercase leading-none">{produto.nome}</h2>
                    <p className="mt-1 font-serif text-xl italic text-ouro">{tx.subtitulo}</p>

                    <ul className="mt-5 grid gap-1.5 border-t border-carvao/10 pt-5 text-sm text-carvao/80">
                      {tx.inclui.map((t) => (
                        <li key={t} className="flex gap-2.5">
                          <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-ouro text-white">
                            <Check className="size-2.5" strokeWidth={3} />
                          </span>
                          {t}
                        </li>
                      ))}
                    </ul>
                    {tx.nota && <p className="mt-4 rounded-xl bg-ouro/10 px-3.5 py-2.5 text-xs font-bold text-carvao">{tx.nota}</p>}

                    <dl className="mt-6 space-y-2 border-t border-carvao/10 pt-5 text-sm">
                      {produto.de && (
                        <div className="flex justify-between text-carvao/50">
                          <dt>De</dt>
                          <dd className="line-through">{reais(produto.de)}</dd>
                        </div>
                      )}
                      {etapa === 2 && (
                        <div className="flex justify-between">
                          <dt className="text-carvao/60">Forma</dt>
                          <dd className="font-bold">{forma === "pix" ? "Pix à vista" : `Cartão em ${parcelas}x${comJuros ? " com juros" : " sem juros"}`}</dd>
                        </div>
                      )}
                      <div className="flex items-end justify-between pt-1">
                        <dt className="font-bold">Total</dt>
                        <dd className="text-right">
                          <span className="block font-display text-5xl leading-none">{reais(total)}</span>
                        </dd>
                      </div>
                      <div className="text-right">
                        <dd>
                          {etapa === 1 ? (
                            <span className="text-xs font-semibold text-carvao/60">
                              no Pix ou em até {produto.semJuros}x de {reais(valorParcela(produto, produto.semJuros))} sem juros
                            </span>
                          ) : (
                            forma === "cartao" &&
                            parcelas > 1 && (
                              <span className="text-xs font-semibold text-carvao/60">
                                {parcelas}x de {reais(valorParcela(produto, parcelas))}
                                {comJuros ? " com juros" : " sem juros"}
                              </span>
                            )
                          )}
                        </dd>
                      </div>
                    </dl>

                    {etapa === 2 && (
                      <>
                        <label className="mt-6 flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-carvao/70">
                          <input
                            id="ck-aceite"
                            type="checkbox"
                            checked={aceite}
                            onChange={(e) => {
                              setAceite(e.target.checked);
                              setErros((x) => ({ ...x, aceite: undefined }));
                            }}
                            className="mt-0.5 size-4 shrink-0 accent-ouro"
                          />
                          {tx.aceite}
                        </label>
                        {erros.aceite && (
                          <p role="alert" className="mt-2 text-xs font-bold text-red-600">
                            {erros.aceite}
                          </p>
                        )}
                      </>
                    )}

                    <button
                      type="submit"
                      disabled={enviando}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-ouro px-5 py-4 text-[0.8rem] font-extrabold uppercase tracking-[0.05em] text-white sm:text-sm sm:tracking-[0.08em] transition-colors hover:bg-ouro-deep disabled:opacity-70"
                    >
                      {etapa === 1 ? (
                        <>
                          {enviando ? (
                            "Salvando…"
                          ) : (
                            <>
                              <span className="sm:hidden">Ir para o pagamento</span>
                              <span className="hidden sm:inline">Continuar para o pagamento</span>
                            </>
                          )}
                          {!enviando && <ArrowRight className="size-4" aria-hidden />}
                        </>
                      ) : (
                        <>
                          <Lock className="size-4" aria-hidden />
                          {enviando ? "Processando…" : forma === "pix" ? `Gerar Pix de ${reais(total)}` : `Pagar ${reais(total)}`}
                        </>
                      )}
                    </button>
                    <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-carvao/55">
                      <Lock className="size-3.5" aria-hidden /> Pagamento processado pelo Asaas. Não guardamos os dados do cartão.
                    </p>
                    <div className="mt-5 flex gap-3 rounded-2xl bg-ouro/10 p-4 text-left">
                      <ShieldCheck className="mt-0.5 size-5 shrink-0 text-ouro" aria-hidden />
                      <p className="text-xs leading-relaxed text-carvao/75">
                        <strong className="block text-sm text-carvao">{tx.garantia.titulo}</strong>
                        {tx.garantia.texto}
                      </p>
                    </div>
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

/** Indicador das 2 etapas; a etapa 1 já concluída volta para os dados. */
function Etapas({ atual, aoVoltar }: { atual: 1 | 2; aoVoltar: () => void }) {
  const itens = [
    [1, "Seus dados"],
    [2, "Pagamento"],
  ] as const;
  return (
    <ol id="ck-etapas" className="flex scroll-mt-6 items-center gap-3 text-xs font-bold uppercase tracking-[0.14em]" aria-label="Etapas do checkout">
      {itens.map(([n, nome], i) => {
        const feita = n < atual;
        const ativa = n === atual;
        const conteudo = (
          <>
            <span className={cn("grid size-7 place-items-center rounded-full text-[0.7rem]", ativa || feita ? "bg-ouro text-white" : "bg-bone/10 text-bone/50")}>
              {feita ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : n}
            </span>
            <span className={ativa ? "text-bone" : "text-bone/50"}>{nome}</span>
          </>
        );
        return (
          <li key={n} className="flex items-center gap-3" aria-current={ativa ? "step" : undefined}>
            {i > 0 && <span className="h-px w-8 bg-bone/20 sm:w-14" aria-hidden />}
            {feita ? (
              <button type="button" onClick={aoVoltar} className="flex items-center gap-2 hover:text-bone">
                {conteudo}
              </button>
            ) : (
              <span className="flex items-center gap-2">{conteudo}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Bloco({ numero, titulo, icone, children }: { numero?: string; titulo: string; icone?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="rounded-[2rem] bg-carvao p-5 ring-1 ring-bone/10 sm:p-7">
      <legend className="sr-only">{titulo}</legend>
      <p className="mb-5 flex items-center gap-3 font-display text-2xl uppercase tracking-wide" aria-hidden>
        {numero && <span className="grid size-9 place-items-center rounded-full bg-ouro font-display text-base text-white">{numero}</span>}
        {titulo}
        {icone}
      </p>
      {children}
    </fieldset>
  );
}

/**
 * Depois de pagar. Pix: mostra o QR e o copia e cola e pergunta ao servidor a cada 4 s até o pagamento cair.
 * Cartão: aprovado na hora ou em análise (o Asaas confirma depois). Pago → Purchase no Pixel com o id do pedido
 * (o servidor manda o mesmo pela API de Conversões e a Meta conta uma vez só).
 */
function Confirmacao({ feito, produto, email, aoVoltar }: { feito: Feito; produto: Produto; email: string; aoVoltar: () => void }) {
  const plano = produto.nome;
  const planilhas = produto.linha === "planilhas";
  const [status, setStatus] = useState<StatusPedido>(feito.status);
  const [copiado, setCopiado] = useState(false);
  const contou = useRef(false);

  useEffect(() => {
    if (status !== "PENDENTE") return;
    const t = setInterval(async () => {
      const s = await situacao(feito.pedido);
      if (s && s !== "PENDENTE") setStatus(s);
    }, 4000);
    return () => clearInterval(t);
  }, [status, feito.pedido]);

  useEffect(() => {
    if (status !== "PAGO" || contou.current) return;
    contou.current = true;
    if (produto.teste) return;
    evento("Purchase", { value: feito.total, currency: "BRL", content_name: nomeVenda(produto) }, feito.pedido);
  }, [status, feito, produto]);

  const copiar = async () => {
    if (!feito.pix?.copiaECola) return;
    await navigator.clipboard?.writeText(feito.pix.copiaECola).catch(() => {});
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };

  const pago = status === "PAGO";
  const falhou = status === "EXPIRADO" || status === "RECUSADO" || status === "CANCELADO";
  const pixAberto = feito.forma === "pix" && status === "PENDENTE";
  const titulo = pago ? "Pagamento aprovado" : falhou ? (status === "EXPIRADO" ? "Pix expirou" : "Pagamento não aprovado") : pixAberto ? "Pague com Pix" : "Pagamento em análise";

  return (
    <div className="grid gap-8 rounded-[2rem] bg-carvao p-6 ring-1 ring-bone/10 sm:p-10 lg:grid-cols-12 lg:items-center">
      <div className={cn("min-w-0", pixAberto ? "lg:col-span-7" : "lg:col-span-12")}>
        <span className={cn("grid size-12 place-items-center rounded-full", pago ? "bg-ouro text-carvao" : "bg-bone/10 text-ouro")}>
          {pago ? <Check className="size-6" strokeWidth={3} aria-hidden /> : <Clock className="size-6" aria-hidden />}
        </span>
        <h2 className="mt-5 font-display text-[clamp(2.4rem,5vw,3.6rem)] uppercase leading-none" aria-live="polite">
          {titulo} <span className="font-serif normal-case italic text-ouro">· {plano}</span>
        </h2>
        <p className="mt-4 max-w-lg leading-relaxed text-bone/70">
          {pago
            ? planilhas
              ? `Seu acesso está garantido. O login e a senha da área de membros aparecem aqui embaixo e também vão para o e-mail ${email || "cadastrado"} (confira o spam).`
              : "Sua vaga está garantida. Em instantes a equipe te chama no WhatsApp para enviar a avaliação e começar o acompanhamento. Seu acesso à área de membros aparece aqui embaixo."
            : falhou
              ? "Nenhum valor foi cobrado. Volte ao checkout para gerar um novo pagamento ou tente outro cartão."
              : pixAberto
                ? `Abra o app do seu banco e pague ${reais(feito.total)} pelo QR Code ou pelo código copia e cola. Esta tela confirma sozinha assim que o pagamento cair.`
                : `O Asaas está analisando o pagamento, o que costuma levar poucos minutos. Esta tela atualiza sozinha e ${planilhas ? "o acesso chega no seu e-mail" : "a equipe te chama no WhatsApp"} assim que for aprovado.`}
        </p>
        {pago && <AcessoAgora pedido={feito.pedido} email={email} />}
        {!pago && !falhou && (
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-ouro/50 px-3 py-1 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-ouro">
            <span className="size-1.5 animate-pulse rounded-full bg-ouro" /> Aguardando confirmação
          </p>
        )}
        {falhou && (
          <div>
            <button type="button" onClick={aoVoltar} className="mt-6 rounded-full bg-ouro px-6 py-3 text-xs font-extrabold uppercase tracking-[0.12em] text-carvao">
              Voltar ao checkout
            </button>
          </div>
        )}
      </div>
      {pixAberto && (
        <div className="lg:col-span-5">
          <div className="mx-auto grid aspect-square w-full max-w-[16rem] place-items-center overflow-hidden rounded-2xl bg-white p-3">
            {feito.pix?.qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- imagem base64 gerada pelo Asaas
              <img src={feito.pix.qr} alt="QR Code do Pix" className="size-full" />
            ) : (
              <QrCode className="size-16 text-carvao/30" aria-hidden />
            )}
          </div>
          {feito.pix?.copiaECola && (
            <button
              type="button"
              onClick={copiar}
              className="mx-auto mt-4 flex w-full max-w-[16rem] items-center justify-center gap-2 rounded-full bg-ouro py-3 text-xs font-extrabold uppercase tracking-[0.12em] text-carvao"
            >
              {copiado ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copiado ? "Código copiado" : "Copiar código Pix"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

type AcessoNaTela = { estado: "preparando" } | { estado: "pronto"; email: string; senha: string | null } | { estado: "indisponivel" };

const AREA_MEMBROS = "/area-de-membros/entrar";
const ESPERA_MAX_MS = 3 * 60_000;

/**
 * Login e senha provisória da área de membros, na hora. A área cria a conta em até 1 minuto depois do pagamento;
 * esta caixa pergunta a cada 4 s até a conta ficar pronta (no máximo 3 min; depois disso, fica o aviso do e-mail).
 */
function AcessoAgora({ pedido, email }: { pedido: string; email: string }) {
  const [acesso, setAcesso] = useState<AcessoNaTela>({ estado: "preparando" });
  const [desistiu, setDesistiu] = useState(false);

  useEffect(() => {
    if (acesso.estado !== "preparando") return;
    const inicio = Date.now();
    let parar = false;
    const perguntar = async () => {
      try {
        const r = await fetch(`/api/checkout/${pedido}/acesso`, { cache: "no-store" });
        const a = (await r.json()) as AcessoNaTela;
        if (!parar && a.estado !== "preparando") setAcesso(a);
      } catch {
        // tenta de novo na próxima
      }
      if (!parar && Date.now() - inicio > ESPERA_MAX_MS) setDesistiu(true);
    };
    perguntar();
    const t = setInterval(perguntar, 4000);
    return () => {
      parar = true;
      clearInterval(t);
    };
  }, [pedido, acesso.estado]);

  if (acesso.estado === "indisponivel") return null;

  if (acesso.estado === "preparando") {
    return (
      <div className="mt-6 max-w-lg rounded-2xl bg-bone/5 p-5 ring-1 ring-bone/10" aria-live="polite">
        <p className="flex items-center gap-2 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-ouro">
          <span className="size-1.5 animate-pulse rounded-full bg-ouro" />
          {desistiu ? "Seu acesso vai pelo e-mail" : "Preparando seu acesso (até 1 minuto)"}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-bone/60">
          {desistiu
            ? `O login e a senha provisória chegam em ${email || "seu e-mail"} em alguns minutos. Confira também o spam.`
            : "Não feche esta tela: o login e a senha da área de membros aparecem aqui."}
        </p>
      </div>
    );
  }


  return (
    <div className="mt-6 max-w-lg rounded-2xl bg-bone/5 p-4 ring-1 ring-ouro/40 sm:p-5" aria-live="polite">
      <p className="flex items-center gap-2 font-display text-2xl uppercase tracking-wide">
        <Lock className="size-5 text-ouro" aria-hidden /> Seu acesso
      </p>
      <div className="mt-4 grid grid-cols-1 gap-2">
        <LinhaCopiavel rotulo="Login (e-mail)" valor={acesso.email} />
        {acesso.senha && <LinhaCopiavel rotulo="Senha provisória" valor={acesso.senha} />}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-bone/60">
        {acesso.senha
          ? "No primeiro acesso você cria a sua senha. Anote ou tire um print: ela também foi para o seu e-mail."
          : "Você já tinha conta: entre com a senha que você já usa. Esqueceu? Use “Esqueci minha senha” na tela de entrada."}
      </p>
      <a
        href={AREA_MEMBROS}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-ouro px-6 py-3 text-xs font-extrabold uppercase tracking-[0.12em] text-carvao"
      >
        Entrar na área de membros <ArrowRight className="size-4" aria-hidden />
      </a>
    </div>
  );
}

function LinhaCopiavel({ rotulo, valor }: { rotulo: string; valor: string }) {
  const [copiou, setCopiou] = useState(false);
  const copiar = async () => {
    await navigator.clipboard?.writeText(valor).catch(() => {});
    setCopiou(true);
    setTimeout(() => setCopiou(false), 2000);
  };
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-black/40 px-3 py-3 sm:px-4">
      <div className="min-w-0">
        <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-bone/50">{rotulo}</p>
        <p className="break-all font-mono text-sm text-bone sm:text-base">{valor}</p>
      </div>
      <button
        type="button"
        onClick={copiar}
        className="flex shrink-0 items-center gap-1.5 rounded-full border border-bone/20 px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-bone/80 hover:border-ouro hover:text-ouro"
        aria-label={`Copiar ${rotulo.toLowerCase()}`}
      >
        {copiou ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
        <span className="hidden sm:inline">{copiou ? "Copiado" : "Copiar"}</span>
      </button>
    </div>
  );
}
