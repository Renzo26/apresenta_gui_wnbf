"use client";

import { AnimatePresence, motion } from "motion/react";
import { useLenis } from "lenis/react";
import { Lock, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CTA } from "@/lib/content";
import { mascaraTelefone, registrarLead, validar, type Campos } from "@/lib/lead";
import { codigoCampanha, evento, eventoPersonalizado, linkComCodigo, origem } from "@/lib/rastreio";
import { cn } from "@/lib/utils";

const GUARDADO = "dlm-lead"; // a mesma chave do formulário da Black: quem já respondeu encontra preenchido
const VAZIO: Campos = { nome: "", email: "", telefone: "" };

/** Produto do botão, pelo link do WhatsApp (os três destinos de lib/content). */
function produtoDoLink(href: string) {
  if (href === CTA.planilhas) return "Planilhas de treino 2027";
  if (href === CTA.livro) return "Livro digital";
  return "Consultoria";
}

/**
 * Formulário antes do WhatsApp, na página inicial. Escuta os cliques em qualquer link wa.me da página,
 * segura o clique, pede nome, e-mail e WhatsApp, grava o lead (POST /api/leads → paginas.leads) e só então
 * abre o WhatsApp com a mensagem do botão (e o código #SITE-campanha quando a visita veio de campanha).
 */
export function LeadFormSite() {
  const [destino, setDestino] = useState<{ href: string; botao: string; produto: string } | null>(null);
  const [campos, setCampos] = useState<Campos>(VAZIO);
  const [erros, setErros] = useState<Partial<Record<keyof Campos, string>>>({});
  const lenis = useLenis();
  const primeiro = useRef<HTMLInputElement>(null);

  // intercepta os links do WhatsApp (header, hero, cards, método, rodapé, CTA fixo, dúvidas)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="https://wa.me/"]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      try {
        const salvo = localStorage.getItem(GUARDADO);
        if (salvo) setCampos((c) => (c.nome ? c : { ...VAZIO, ...JSON.parse(salvo) }));
      } catch {}
      const botao = (a.textContent?.trim().replace(/\s+/g, " ") || "WhatsApp").slice(0, 80);
      const produto = produtoDoLink(a.href);
      eventoPersonalizado("AbrirFormulario", { botao, content_name: produto, campanha: origem().utm_campaign });
      setErros({});
      setDestino({ href: a.href, botao, produto });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // ao abrir: trava o scroll e foca o primeiro campo
  useEffect(() => {
    if (!destino) return;
    lenis?.stop();
    const t = setTimeout(() => primeiro.current?.focus(), 250);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDestino(null);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      lenis?.start();
    };
  }, [destino, lenis]);

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!destino) return;
    const encontrados = validar(campos);
    if (encontrados.telefone) encontrados.telefone = "Digite o WhatsApp com DDD.";
    setErros(encontrados);
    const k = Object.keys(encontrados)[0];
    if (k) return document.getElementById(`ls-${k}`)?.focus();

    const utms = origem();
    // não espera: o WhatsApp abre no mesmo clique (senão vira pop-up bloqueado)
    void registrarLead({
      ...campos,
      nome: campos.nome.trim(),
      email: campos.email.trim(),
      origem: destino.botao,
      pagina: window.location.pathname,
      utms,
      referrer: document.referrer,
      url: window.location.href,
      produto: destino.produto,
      categoria: "Site",
      empresa: e.currentTarget.querySelector<HTMLInputElement>('input[name="empresa"]')?.value,
    });
    try {
      localStorage.setItem(GUARDADO, JSON.stringify(campos));
    } catch {}

    // mesmo código e evento que o rastreio põe nos links do site (o clique original foi segurado aqui)
    const campanha = codigoCampanha(utms);
    evento("Contact", { content_name: destino.botao, pagina: window.location.pathname, campanha, utm_source: utms.utm_source, utm_medium: utms.utm_medium, utm_content: utms.utm_content });
    window.open(linkComCodigo(destino.href, campanha !== "direto" ? `#SITE-${campanha}` : ""), "_blank", "noopener");
    setDestino(null);
  };

  const campo = (nome: keyof Campos) => ({
    id: `ls-${nome}`,
    name: nome,
    value: campos[nome],
    "aria-invalid": Boolean(erros[nome]),
    "aria-describedby": erros[nome] ? `ls-${nome}-erro` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = nome === "telefone" ? mascaraTelefone(e.target.value) : e.target.value;
      setCampos((c) => ({ ...c, [nome]: v }));
      if (erros[nome]) setErros((er) => ({ ...er, [nome]: undefined }));
    },
    className: cn(
      "mt-1.5 w-full rounded-xl border bg-white px-4 py-3.5 text-base text-night outline-none transition-colors placeholder:text-ink/35 focus:border-indigo",
      erros[nome] ? "border-red-500" : "border-night/15",
    ),
  });

  return (
    <AnimatePresence>
      {destino && (
        <motion.div
          key="lead-site"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-night/75 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={() => setDestino(null)}
          data-lenis-prevent
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ls-titulo"
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[100svh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-bone p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-night shadow-2xl sm:rounded-[2rem] sm:p-8"
          >
            <button
              type="button"
              onClick={() => setDestino(null)}
              aria-label="Fechar"
              className="absolute right-4 top-4 grid size-10 place-items-center rounded-full text-night/55 transition-colors hover:bg-night/5 hover:text-night"
            >
              <X className="size-5" />
            </button>

            <p className="text-[0.65rem] font-bold uppercase tracking-[0.24em] text-indigo">{destino.produto}</p>
            <h2 id="ls-titulo" className="mt-2 pr-8 font-display text-[2.2rem] uppercase leading-[0.95]">
              Falta pouco <span className="font-serif normal-case italic text-indigo">para conversar</span>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/65">Preencha seus dados e a equipe continua o atendimento com você no WhatsApp.</p>

            <form onSubmit={enviar} noValidate className="mt-6 space-y-4">
              {/* armadilha para robôs: invisível para pessoas e leitores de tela */}
              <input type="text" name="empresa" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
              <div>
                <label htmlFor="ls-nome" className="text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                  Nome completo
                </label>
                <input ref={primeiro} type="text" autoComplete="name" placeholder="Seu nome e sobrenome" {...campo("nome")} />
                <Erro id="ls-nome-erro" texto={erros.nome} />
              </div>
              <div>
                <label htmlFor="ls-email" className="text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                  E-mail
                </label>
                <input type="email" inputMode="email" autoComplete="email" placeholder="voce@email.com" {...campo("email")} />
                <Erro id="ls-email-erro" texto={erros.email} />
              </div>
              <div>
                <label htmlFor="ls-telefone" className="text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                  WhatsApp
                </label>
                <input type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(11) 99999-9999" {...campo("telefone")} />
                <Erro id="ls-telefone-erro" texto={erros.telefone} />
              </div>

              <button
                type="submit"
                className="mt-2 w-full rounded-full bg-indigo py-4 text-sm font-extrabold uppercase tracking-[0.08em] text-bone transition-colors hover:bg-night"
              >
                Continuar no WhatsApp
              </button>
              <p className="flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-ink/50">
                <Lock className="size-3" aria-hidden /> Seus dados são usados só para o seu atendimento.
              </p>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Erro({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-red-600">
      {texto}
    </p>
  );
}
