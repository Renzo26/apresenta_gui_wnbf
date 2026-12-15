"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Check, MessageCircle, ShieldCheck, Users } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { useRef } from "react";
import medalha from "@/assets/jayme-medalha.jpg";
import { Eyebrow } from "@/components/ui/eyebrow";
import { MagneticButton } from "@/components/ui/magnetic-button";
import { SplitReveal } from "@/components/ui/split-reveal";
import { CTA_DUVIDA, GARANTIA, INCLUSO, PARCELAS_SEM_JUROS, PRODUTOS, linkCheckout, parcela, porMes, reais, valor, type Produto } from "@/lib/consultoria";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const [trimestral, semestral, anual, ...casais] = PRODUTOS;

/**
 * Planos (mesmo layout da Black): o anual em destaque, grande e com foto; semestral e trimestral empilhados ao lado;
 * os planos em casal (semestral e anual) numa faixa larga embaixo. Cada botão leva ao checkout interno /checkout/<id>.
 */
export function ConPlanos() {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const st = { trigger: ".planos-grid", start: "top 80%" };
        gsap.from(".plano", { y: 90, rotate: (i) => (i === 0 ? -2 : 2), autoAlpha: 0, duration: 1.2, ease: "expo.out", stagger: 0.12, scrollTrigger: st });
        gsap.from(".plano-preco", { yPercent: 70, duration: 1, ease: "expo.out", stagger: 0.12, delay: 0.35, scrollTrigger: st });
        gsap.fromTo(
          ".plano-foto",
          { yPercent: -8 },
          { yPercent: 8, ease: "none", scrollTrigger: { trigger: ".planos-grid", start: "top bottom", end: "bottom top", scrub: true } },
        );
      });
    },
    { scope: ref },
  );

  return (
    <section id="planos" ref={ref} className="relative scroll-mt-24 px-6 pb-20 pt-20 sm:px-10 sm:pb-28 sm:pt-28">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Eyebrow index="01">Escolha seu plano</Eyebrow>
            <SplitReveal className="mt-6 font-display text-[clamp(2.8rem,6vw,5.5rem)] uppercase leading-[0.92] text-carvao">
              Sozinho ou em casal. <span className="font-serif normal-case italic text-ouro-deep">O mesmo acompanhamento.</span>
            </SplitReveal>
          </div>
          <p className="max-w-md text-[1.05rem] leading-relaxed text-ink/70 lg:col-span-5 lg:justify-self-end">
            No Pix à vista ou em {PARCELAS_SEM_JUROS}x sem juros no cartão (os semestrais também em até 6x e os anuais em até 10x, com juros). O botão leva ao pagamento seguro, aqui mesmo no site.
          </p>
        </div>

        <div className="planos-grid mt-14 grid gap-4 lg:grid-cols-12">
          {/* anual: o destaque */}
          <motion.article
            whileHover={{ y: -6 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="plano relative isolate grid overflow-hidden rounded-[2rem] bg-ouro text-carvao sm:grid-cols-[1.25fr_1fr] lg:col-span-7 lg:row-span-2"
          >
            <div className="flex flex-col p-6 sm:p-9">
              <span className="self-start rounded-full bg-carvao px-3 py-1 text-[0.65rem] font-extrabold uppercase tracking-[0.18em] text-ouro">{anual.destaque}</span>
              <h3 className="mt-4 font-display text-[clamp(2.8rem,5vw,4.2rem)] uppercase leading-none">
                {anual.nome} <span className="font-serif text-[0.6em] normal-case italic text-carvao/50">12 meses</span>
              </h3>
              <Preco produto={anual} className="mt-5" />
              <Checks itens={outrasFormas(anual)} className="mt-5" />
              <Incluso produto={anual} className="mt-6" />
              <div className="flex-1" />
              <MagneticButton href={linkCheckout(anual)} variant="compra" className="mt-8 w-full sm:w-auto sm:self-start">
                Quero o anual
              </MagneticButton>
            </div>

            {/* foto: some no fundo azul pela esquerda */}
            <div className="relative hidden min-h-[22rem] overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_40%)] sm:block">
              <div className="plano-foto absolute -inset-y-[10%] inset-x-0">
                <Image src={medalha} alt="Jayme De Lamadrid com a medalha WNBF PRO" fill placeholder="blur" sizes="(min-width: 1024px) 360px, 40vw" className="object-cover object-[50%_22%]" />
              </div>
            </div>
          </motion.article>

          {[semestral, trimestral].map((p) => (
            <CardMenor key={p.id} produto={p} />
          ))}

          {/* casal: faixa larga embaixo */}
          <motion.article
            whileHover={{ y: -6 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="plano relative grid gap-6 overflow-hidden rounded-[2rem] bg-carvao p-6 text-bone ring-1 ring-ouro/40 sm:p-8 lg:col-span-12 lg:grid-cols-12 lg:gap-10"
          >
            <div className="lg:col-span-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ouro px-3 py-1 text-[0.65rem] font-extrabold uppercase tracking-[0.18em] text-carvao">
                <Users className="size-3.5" aria-hidden /> Para 2 pessoas
              </span>
              <h3 className="mt-4 font-display text-[clamp(2.2rem,3.6vw,3.2rem)] uppercase leading-none">Em casal</h3>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-bone/65">
                Dois planos, um para cada um, para treinar e evoluir juntos, por menos do que dois planos separados. Cada pessoa tem a própria avaliação, treino e dieta.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
              {casais.map((p) => (
                <div key={p.id} className="flex flex-col rounded-[1.5rem] bg-bone/[0.05] p-5 ring-1 ring-bone/10 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-display text-[clamp(1.7rem,2.4vw,2.1rem)] uppercase leading-none">{p.nome}</h4>
                    <span className="font-serif text-2xl italic text-bone/40">{p.meses} meses</span>
                  </div>
                  <Preco produto={p} escuro className="mt-4" />
                  <Checks itens={outrasFormas(p)} escuro className="mt-5" />
                  {p.exclusivo && <p className="mt-4 text-sm font-bold text-ouro">+ {p.exclusivo}</p>}
                  <div className="flex-1" />
                  <MagneticButton href={linkCheckout(p)} variant="compra" className="mt-6 w-full sm:w-auto sm:self-start">
                    {p.meses === 12 ? "Quero o anual em casal" : "Quero o semestral em casal"}
                  </MagneticButton>
                </div>
              ))}
            </div>
          </motion.article>
        </div>

        <GarantiaEDuvida />
      </div>
    </section>
  );
}

function CardMenor({ produto: p }: { produto: Produto }) {
  return (
    <motion.article
      whileHover={{ y: -6 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="plano relative flex flex-col justify-between gap-6 rounded-[2rem] bg-carvao p-6 text-bone sm:p-8 lg:col-span-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-[clamp(2.2rem,3.4vw,2.9rem)] uppercase leading-none">{p.nome}</h3>
        <span className="font-serif text-3xl italic text-bone/40">{p.meses} meses</span>
      </div>
      <div>
        <Preco produto={p} escuro />
        <Checks itens={outrasFormas(p)} escuro className="mt-5" />
      </div>
      <Incluso produto={p} escuro />
      <MagneticButton href={linkCheckout(p)} variant="compra" className="w-full sm:w-auto sm:self-start">
        Quero esse
      </MagneticButton>
    </motion.article>
  );
}

/** O que vem no plano: os itens de todos os planos e o exclusivo (só no anual). */
function Incluso({ produto: p, escuro = false, className = "" }: { produto: Produto; escuro?: boolean; className?: string }) {
  return (
    <div className={`border-t pt-5 ${escuro ? "border-bone/15" : "border-carvao/15"} ${className}`}>
      <p className={`text-[0.65rem] font-extrabold uppercase tracking-[0.2em] ${escuro ? "text-bone/50" : "text-carvao/60"}`}>Incluso</p>
      <ul className={`mt-2 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2 ${escuro ? "text-bone/85" : ""}`}>
        {INCLUSO.map((i) => (
          <li key={i.titulo}>{i.titulo}</li>
        ))}
      </ul>
      {p.exclusivo && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold">
          <span className="rounded-full bg-carvao px-2.5 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-[0.16em] text-ouro">Só no anual</span>+ {p.exclusivo}
        </p>
      )}
    </div>
  );
}

function Preco({ produto: p, escuro = false, className = "" }: { produto: Produto; escuro?: boolean; className?: string }) {
  return (
    <div className={className}>
      {p.de && (
        <p className={`text-sm ${escuro ? "text-bone/55" : "text-carvao/70"}`}>
          De <s>{reais(p.de)}</s> por
        </p>
      )}
      <div className="mt-1 overflow-hidden">
        <p className="plano-preco flex items-start font-display leading-none">
          <span className={escuro ? "mr-2 mt-2 text-3xl" : "mr-2 mt-2.5 text-4xl"}>{p.semJuros}x</span>
          <span className="mr-1 mt-1.5 text-xl">R$</span>
          <span className={escuro ? "text-[clamp(3rem,11vw,3.8rem)]" : "text-[clamp(3.6rem,14vw,5.4rem)]"}>{valor(parcela(p))}</span>
          <span className="ml-2 self-end pb-1.5 text-xs font-bold uppercase tracking-[0.14em]">sem juros</span>
        </p>
      </div>
      {/* total e equivalente mensal sempre juntos das parcelas: o "por mês" nunca aparece sozinho */}
      <p className={`mt-3 text-[0.95rem] font-semibold ${escuro ? "text-bone" : "text-carvao"}`}>
        Total {reais(p.preco)}
        <span className={`font-normal ${escuro ? "text-bone/60" : "text-carvao/70"}`}>
          {" "}
          · equivale a {reais(porMes(p))} por mês{p.pessoas === 2 ? " por pessoa" : ""}
        </span>
      </p>
    </div>
  );
}

/** As outras formas de pagar: à vista no Pix e, se o plano tiver, o parcelamento com juros. */
const outrasFormas = (p: Produto) => [`Ou ${reais(p.preco)} à vista no Pix`, ...(p.maxParcelas > p.semJuros ? [`Ou em até ${p.maxParcelas}x com juros no cartão`] : [])];

/** Garantia (direito de arrependimento) e o atalho para quem ainda tem dúvida, logo abaixo dos planos. */
function GarantiaEDuvida() {
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-12">
      <div className="flex gap-4 rounded-[2rem] bg-white p-6 text-carvao ring-1 ring-carvao/10 sm:p-7 lg:col-span-8">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ouro text-white">
          <ShieldCheck className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-display text-2xl uppercase leading-none">{GARANTIA.titulo}</p>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-carvao/70">{GARANTIA.texto}</p>
        </div>
      </div>
      <a
        href={CTA_DUVIDA}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-4 rounded-[2rem] bg-carvao p-6 text-bone transition-colors hover:bg-grafite sm:p-7 lg:col-span-4"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#25D366] text-carvao">
          <MessageCircle className="size-5" aria-hidden />
        </span>
        <span>
          <span className="block font-display text-2xl uppercase leading-none">Ainda com dúvida?</span>
          <span className="mt-1.5 block text-sm text-bone/65">Fale com a equipe no WhatsApp antes de escolher.</span>
        </span>
      </a>
    </div>
  );
}

function Checks({ itens, escuro = false, className = "" }: { itens: string[]; escuro?: boolean; className?: string }) {
  return (
    <ul className={`space-y-2 text-[0.95rem] leading-snug ${escuro ? "text-bone/80" : "text-carvao/85"} ${className}`}>
      {itens.map((t) => (
        <li key={t} className="flex gap-2.5">
          <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${escuro ? "bg-ouro text-carvao" : "bg-carvao text-ouro"}`}>
            <Check className="size-3" strokeWidth={3} />
          </span>
          {t}
        </li>
      ))}
    </ul>
  );
}
