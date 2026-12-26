"use client";

import { AnimatePresence, motion } from "motion/react";
import { useLenis } from "lenis/react";
import { ArrowRight, Lock, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { lerContato, guardarContato, CONTATO_VAZIO, type Contato } from "@/lib/contato-checkout";
import { nomeVenda, produtoPorId, reais, salvarDados, valorParcela, type Produto } from "@/lib/consultoria";
import { mascaraTelefone, validar } from "@/lib/lead";
import { eventoPersonalizado, idsMeta, origem } from "@/lib/rastreio";
import { cn } from "@/lib/utils";

type Erros = Partial<Record<keyof Contato | "geral", string>>;

/**
 * Popup antes do checkout (consultoria e planilhas). Escuta os cliques nos links /checkout/<plano> da página,
 * segura o clique e pede nome, e-mail e WhatsApp (e a pessoa 2 nos planos em casal).
 * "Continuar" grava em /api/checkout/dados (o mesmo registro da etapa 1 do checkout, que o painel lê
 * como checkout abandonado) e abre o checkout já preenchido, direto na forma de pagamento.
 */
export function ConFormCheckout() {
  const [produto, setProduto] = useState<Produto | null>(null);
  const [c, setC] = useState<Contato>(CONTATO_VAZIO);
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);
  const lenis = useLenis();
  const router = useRouter();
  const primeiro = useRef<HTMLInputElement>(null);
  const casal = produto?.pessoas === 2;

  // intercepta os botões dos planos (cards, faixa do anual, rodapé)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="/checkout/"]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const p = produtoPorId(a.getAttribute("href")!.split("/")[2]?.split(/[?#]/)[0]);
      if (!p) return;
      e.preventDefault();
      // quem já preencheu neste navegador (aqui ou no formulário da Black) encontra os dados
      const salvo = lerContato();
      if (salvo) setC((x) => (x.nome ? x : { ...CONTATO_VAZIO, ...salvo.contato }));
      eventoPersonalizado("AbrirFormulario", {
        botao: (a.textContent?.trim().replace(/\s+/g, " ") || "Checkout").slice(0, 80),
        content_name: nomeVenda(p),
        campanha: origem().utm_campaign,
      });
      setErros({});
      setProduto(p);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // ao ir para o checkout, a página fica guardada escondida (o Next mantém a rota anterior): ao sair de cena
  // o popup fecha, para quem voltar encontrar a página limpa e não o "Abrindo o checkout…"
  useEffect(
    () => () => {
      setProduto(null);
      setEnviando(false);
    },
    [],
  );

  // ao abrir: trava o scroll e foca o primeiro campo vazio
  useEffect(() => {
    if (!produto) return;
    lenis?.stop();
    const t = setTimeout(() => {
      const vazio = document.querySelector<HTMLInputElement>("#fc-form input[data-campo]:placeholder-shown");
      (vazio ?? primeiro.current)?.focus();
    }, 250);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !enviando && setProduto(null);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      lenis?.start();
    };
  }, [produto, lenis, enviando]);

  const fechar = () => !enviando && setProduto(null);

  const mudar = (k: keyof Contato, v: string) => {
    setC((x) => ({ ...x, [k]: k === "telefone" || k === "telefone2" ? mascaraTelefone(v) : v }));
    if (erros[k] || erros.geral) setErros((e) => ({ ...e, [k]: undefined, geral: undefined }));
  };

  const validarTudo = (): Erros => {
    const e: Erros = { ...validar({ nome: c.nome, email: c.email, telefone: c.telefone }) };
    if (e.telefone) e.telefone = "Digite o WhatsApp com DDD.";
    if (casal) {
      const e2 = validar({ nome: c.nome2, email: c.email2, telefone: c.telefone2 });
      if (e2.nome) e.nome2 = e2.nome;
      if (e2.email) e.email2 = e2.email;
      else if (c.email2.trim().toLowerCase() === c.email.trim().toLowerCase()) e.email2 = "Use um e-mail diferente do seu.";
      if (e2.telefone) e.telefone2 = "Digite o WhatsApp com DDD.";
    }
    return e;
  };

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!produto || enviando) return;
    const e = validarTudo();
    setErros(e);
    const k = Object.keys(e)[0];
    if (k) return document.getElementById(`fc-${k}`)?.focus();

    setEnviando(true);
    const anterior = lerContato();
    const r = await salvarDados({
      checkout: anterior?.recente ? anterior.checkout : undefined,
      produto: produto.id,
      comprador: { nome: c.nome.trim(), email: c.email.trim(), telefone: c.telefone },
      segundaPessoa: casal ? { nome: c.nome2.trim(), email: c.email2.trim(), telefone: c.telefone2 } : undefined,
      utms: origem(),
      url: window.location.href,
      ...idsMeta(),
    });
    if (!r.ok) {
      setEnviando(false);
      const doServidor = (r.erros ?? {}) as Erros;
      setErros(Object.keys(doServidor).length ? doServidor : { geral: r.erro });
      return;
    }
    guardarContato({ contato: casal ? c : { ...c, nome2: "", email2: "", telefone2: "" }, checkout: r.checkout, produto: produto.id });
    router.push(`/checkout/${produto.id}`);
    // o popup fica aberto ("Abrindo o checkout…") até a página trocar
  };

  const campo = (k: keyof Contato, rotulo: string, extra: InputHTMLAttributes<HTMLInputElement> = {}, largura = "") => (
    <div className={largura}>
      <label htmlFor={`fc-${k}`} className="text-xs font-semibold uppercase tracking-[0.14em] text-bone/70">
        {rotulo}
      </label>
      <input
        id={`fc-${k}`}
        name={k}
        data-campo
        ref={k === "nome" ? primeiro : undefined}
        value={c[k]}
        onChange={(e) => mudar(k, e.target.value)}
        aria-invalid={Boolean(erros[k])}
        aria-describedby={erros[k] ? `fc-${k}-erro` : undefined}
        className={cn(
          "mt-1.5 w-full rounded-xl border bg-bone/[0.04] px-4 py-3.5 text-base text-bone outline-none transition-colors placeholder:text-bone/30 focus:border-ouro",
          erros[k] ? "border-red-400" : "border-bone/15",
        )}
        {...extra}
      />
      {erros[k] && (
        <p id={`fc-${k}-erro`} role="alert" className="mt-1 text-xs text-red-300">
          {erros[k]}
        </p>
      )}
    </div>
  );

  return (
    <AnimatePresence>
      {produto && (
        <motion.div
          key="form-checkout"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-carvao/80 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={fechar}
          data-lenis-prevent
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="fc-titulo"
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[100svh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-grafite p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-bone ring-1 ring-ouro/30 sm:rounded-[2rem] sm:p-8"
          >
            <button
              type="button"
              onClick={fechar}
              aria-label="Fechar"
              className="absolute right-4 top-4 grid size-10 place-items-center rounded-full text-bone/60 transition-colors hover:bg-bone/10 hover:text-bone"
            >
              <X className="size-5" />
            </button>

            <p className="text-[0.65rem] font-bold uppercase tracking-[0.24em] text-ouro">
              {nomeVenda(produto)}
              {casal ? " · 2 pessoas" : ""}
            </p>
            <h2 id="fc-titulo" className="mt-2 pr-8 font-display text-[2.2rem] uppercase leading-[0.95]">
              Seus dados <span className="font-serif normal-case italic text-ouro">para começar</span>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-bone/65">
              {reais(produto.preco)} no Pix ou {produto.semJuros}x de {reais(valorParcela(produto, produto.semJuros))} sem juros. No próximo passo, é só escolher como pagar.
            </p>

            <form id="fc-form" onSubmit={enviar} noValidate className="mt-6 space-y-4">
              {campo("nome", "Nome completo", { autoComplete: "name", placeholder: "Seu nome e sobrenome" })}
              {campo("email", "E-mail", { type: "email", inputMode: "email", autoComplete: "email", placeholder: "voce@email.com" })}
              {campo("telefone", "WhatsApp", { type: "tel", inputMode: "tel", autoComplete: "tel-national", placeholder: "(11) 99999-9999" })}

              {casal && (
                <div className="space-y-4 border-t border-bone/10 pt-5">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <Users className="size-4 text-ouro" aria-hidden /> Pessoa 2
                  </p>
                  {campo("nome2", "Nome completo", { autoComplete: "off", placeholder: "Nome e sobrenome" })}
                  {campo("email2", "E-mail", { type: "email", inputMode: "email", autoComplete: "off", placeholder: "email@exemplo.com" })}
                  {campo("telefone2", "WhatsApp", { type: "tel", inputMode: "tel", autoComplete: "off", placeholder: "(11) 99999-9999" })}
                </div>
              )}

              {erros.geral && (
                <p role="alert" className="rounded-xl bg-red-400/10 px-4 py-3 text-sm text-red-200">
                  {erros.geral}
                </p>
              )}

              <button
                type="submit"
                disabled={enviando}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-ouro py-4 text-sm font-extrabold uppercase tracking-[0.08em] text-white transition-colors hover:bg-ouro-deep disabled:opacity-70"
              >
                {enviando ? "Abrindo o checkout…" : "Continuar para o pagamento"}
                {!enviando && <ArrowRight className="size-4" aria-hidden />}
              </button>
              <p className="flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-bone/45">
                <Lock className="size-3" aria-hidden /> Seus dados são usados só para {produto.linha === "planilhas" ? "liberar o seu acesso" : "a sua consultoria"}.
              </p>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
