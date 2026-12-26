"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { Award, BookOpen, Check, Download, MessageCircle, Plus, ShieldCheck, Users } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { useState, type ReactNode } from "react";
import jaymeMedalha from "@/assets/jayme-medalha.jpg";
import jaymeTreino from "@/assets/jayme-treino.jpg";
import pdfCapa from "@/assets/planilhas/pdf-capa.webp";
import pdfTreino from "@/assets/planilhas/pdf-treino.webp";
import portalRegistro from "@/assets/planilhas/portal-registro.webp";
import portalSemana from "@/assets/planilhas/portal-semana.webp";
import { ConFormCheckout } from "@/components/consultoria/form-checkout";
import { Logo } from "@/components/sections/header";
import { Marquee } from "@/components/sections/marquee";
import { Eyebrow } from "@/components/ui/eyebrow";
import { MagneticButton } from "@/components/ui/magnetic-button";
import { linkCheckout, reais, valorParcela, totalCartao, type Produto } from "@/lib/consultoria";
import { CONTACT, PERFIL, whatsappUrl } from "@/lib/content";
import {
  ACESSO_PLANILHAS,
  COMO_FUNCIONA,
  DENTRO_DO_PROGRAMA,
  FAQ_PLANILHAS,
  GARANTIA_PLANILHAS,
  JUROS_PLANILHAS_TEXTO,
  MAX_PARCELAS_PLANILHAS,
  PARCELAS_SEM_JUROS_PLANILHAS,
  PRODUTOS_PLANILHAS,
} from "@/lib/planilhas";
import { cn } from "@/lib/utils";

const CTA_DUVIDA = whatsappUrl("Olá! Tenho uma dúvida sobre as planilhas de treino.");
const [HOMENS, MULHERES, COMPLETO] = PRODUTOS_PLANILHAS;
const MENOR = Math.min(...PRODUTOS_PLANILHAS.map((p) => p.preco));
const BOTAO: Record<string, string> = { [HOMENS.id]: "Quero o masculino", [MULHERES.id]: "Quero o feminino", [COMPLETO.id]: "Quero todas" };

const FAIXA = ["Lançamento 50% OFF", "Planilhas Jayme De Lamadrid 2027", "Feminino e masculino", "3 ou 4 dias por semana", `${PARCELAS_SEM_JUROS_PLANILHAS}x sem juros`, "PDF para baixar"];

const entra = { initial: { opacity: 0, y: 28 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const } };

/**
 * /planilhas: venda dos 3 pacotes das Planilhas Jayme De Lamadrid 2027, no tema azul da /consultoria.
 * Os botões dos pacotes são links /checkout/<id>: o popup de dados (ConFormCheckout) segura o clique,
 * grava o contato e abre o checkout do Asaas já preenchido. A compra paga libera os programas na área de membros.
 */
export function PaginaPlanilhas() {
  return (
    <div id="inicio" className="tema-azul bg-carvao text-bone">
      <Cabecalho />
      <main>
        <Hero />
        <div className="overflow-hidden py-4 sm:py-6">
          <Marquee itens={FAIXA} className="bg-ouro text-carvao" simboloCls="text-carvao/60" />
        </div>
        <Painel claro id="pacotes">
          <Pacotes />
        </Painel>
        <PorDentro />
        <Painel claro id="duvidas">
          <Sobre />
          <Duvidas />
        </Painel>
      </main>
      <Rodape />
      <CtaFixo />
      <ConFormCheckout />
    </div>
  );
}

function Cabecalho() {
  return (
    <header className="absolute inset-x-0 top-0 z-30 px-5 pt-5 sm:px-10 sm:pt-8">
      <nav aria-label="Principal" className="mx-auto flex max-w-7xl items-center justify-between">
        <Logo />
        <div className="flex items-center gap-6">
          <a href="#por-dentro" className="hidden text-sm font-medium text-bone/75 hover:text-bone md:inline">
            Por dentro
          </a>
          <a href="#duvidas" className="hidden text-sm font-medium text-bone/75 hover:text-bone md:inline">
            Dúvidas
          </a>
          <a href="#pacotes" className="rounded-full bg-ouro px-5 py-2 text-sm font-bold text-carvao transition-colors hover:bg-bone">
            Ver os pacotes
          </a>
        </div>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="p-2.5 sm:p-4">
      <div className="grain relative isolate overflow-hidden rounded-[2rem] bg-[radial-gradient(80%_70%_at_75%_10%,#1d3aa8_0%,#10154a_45%,#0b0b0a_100%)] px-6 pb-14 pt-28 sm:rounded-[2.75rem] sm:px-10 sm:pb-20 sm:pt-36">
        <div className="mx-auto grid max-w-7xl items-end gap-10 lg:grid-cols-12">
          <motion.div {...entra} className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full bg-ouro px-3.5 py-1.5 text-[0.7rem] font-extrabold uppercase tracking-[0.18em] text-carvao">
              Lançamento · 50% OFF
            </p>
            <h1 className="mt-6 font-display text-[clamp(3rem,8vw,6.6rem)] uppercase leading-[0.9]">
              Planilhas Jayme De Lamadrid <span className="font-serif normal-case italic text-ouro">2027</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-bone/75">
              Os programas de treino do Jayme prontos para você treinar por conta própria: 6 mesociclos de progressão, o treino do dia e o registro das suas cargas no
              portal, e o PDF de cada programa para baixar.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <MagneticButton href="#pacotes" variant="compra" className="px-8 py-5">
                Escolher meu pacote
              </MagneticButton>
              <p className="text-sm text-bone/65">
                A partir de <strong className="text-bone">{reais(MENOR)}</strong> ou {PARCELAS_SEM_JUROS_PLANILHAS}x de {reais(MENOR / PARCELAS_SEM_JUROS_PLANILHAS)} sem juros
              </p>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-bone/70">
              {[
                [Award, "1º campeão brasileiro WNBF"],
                [BookOpen, "Autor de A Musculação para Naturais"],
                [Users, "+14 mil alunos"],
              ].map(([Icone, t]) => {
                const I = Icone as typeof Award;
                return (
                  <li key={t as string} className="flex items-center gap-2">
                    <I className="size-4 text-ouro" aria-hidden /> {t as string}
                  </li>
                );
              })}
            </ul>
          </motion.div>

          <motion.div {...entra} transition={{ ...entra.transition, delay: 0.15 }} className="relative mx-auto w-full max-w-md lg:col-span-5">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] ring-1 ring-bone/10">
              <Image src={jaymeTreino} alt="Jayme De Lamadrid treinando" fill preload placeholder="blur" sizes="(min-width: 1024px) 440px, 90vw" className="object-cover object-[50%_20%]" />
              <div className="absolute inset-0 bg-gradient-to-t from-carvao/80 via-transparent to-transparent" />
            </div>
            <div className="absolute -bottom-6 -left-4 w-36 rotate-[-6deg] overflow-hidden rounded-xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-bone/20 sm:-left-10 sm:w-44">
              <Image src={pdfCapa} alt="Capa do PDF da planilha Masculino 3 dias" placeholder="blur" sizes="180px" className="h-auto w-full" />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function Pacotes() {
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <motion.div {...entra} className="lg:col-span-7">
          <Eyebrow index="01">Escolha seu pacote</Eyebrow>
          <h2 className="mt-6 font-display text-[clamp(2.6rem,6vw,5rem)] uppercase leading-[0.92] text-carvao">
            3 e 4 dias no mesmo pacote. <span className="font-serif normal-case italic text-ouro-deep">Pelo preço de lançamento.</span>
          </h2>
        </motion.div>
        <p className="max-w-md text-[1.05rem] leading-relaxed text-ink/70 lg:col-span-5 lg:justify-self-end">
          No Pix à vista ou no cartão em até {PARCELAS_SEM_JUROS_PLANILHAS}x sem juros (até {MAX_PARCELAS_PLANILHAS}x com juros de {JUROS_PLANILHAS_TEXTO} ao mês). O botão leva ao
          pagamento seguro, aqui mesmo no site.
        </p>
      </div>

      <div className="mt-14 grid gap-4 lg:grid-cols-3">
        <CardPacote produto={HOMENS} />
        <CardPacote produto={MULHERES} />
        <CardPacote produto={COMPLETO} destaque />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Aviso icone={<Download className="size-5" aria-hidden />} titulo={ACESSO_PLANILHAS.titulo} texto={ACESSO_PLANILHAS.texto} />
        <Aviso icone={<ShieldCheck className="size-5" aria-hidden />} titulo={GARANTIA_PLANILHAS.titulo} texto={GARANTIA_PLANILHAS.texto} />
      </div>
    </>
  );
}

function CardPacote({ produto: p, destaque = false }: { produto: Produto & { programas: string[] }; destaque?: boolean }) {
  return (
    <motion.article
      {...entra}
      whileHover={{ y: -6 }}
      className={cn("relative flex flex-col rounded-[2rem] p-6 sm:p-8", destaque ? "bg-ouro text-carvao" : "bg-carvao text-bone")}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-[clamp(2.2rem,3.2vw,2.8rem)] uppercase leading-none">{p.nome}</h3>
        {p.destaque && <span className="shrink-0 rounded-full bg-carvao px-3 py-1 text-[0.6rem] font-extrabold uppercase tracking-[0.16em] text-ouro">{p.destaque}</span>}
      </div>
      <ul className={cn("mt-4 space-y-1 text-sm font-semibold", destaque ? "text-carvao/80" : "text-bone/75")}>
        {p.programas.map((nome) => (
          <li key={nome}>· {nome}</li>
        ))}
      </ul>

      <div className="mt-6">
        <p className={cn("text-sm", destaque ? "text-carvao/70" : "text-bone/55")}>
          De <s>{reais(p.de!)}</s> por
        </p>
        <p className="mt-1 flex items-start font-display leading-none">
          <span className="mr-2 mt-2 text-3xl">{p.semJuros}x</span>
          <span className="mr-1 mt-1.5 text-xl">R$</span>
          <span className="text-[clamp(3.2rem,10vw,4rem)]">{reais(valorParcela(p, p.semJuros)).replace("R$ ", "")}</span>
          <span className="ml-2 self-end pb-1.5 text-xs font-bold uppercase tracking-[0.14em]">sem juros</span>
        </p>
        <p className={cn("mt-3 text-[0.95rem] font-semibold", destaque ? "text-carvao" : "text-bone")}>
          Ou {reais(p.preco)} à vista no Pix
          <span className={cn("block text-sm font-normal", destaque ? "text-carvao/70" : "text-bone/60")}>
            ou até {p.maxParcelas}x de {reais(valorParcela(p, p.maxParcelas))} (total {reais(totalCartao(p, p.maxParcelas))})
          </span>
        </p>
      </div>

      <ul className={cn("mt-6 space-y-2 border-t pt-5 text-sm leading-snug", destaque ? "border-carvao/15 text-carvao/85" : "border-bone/15 text-bone/80")}>
        {(p.inclui ?? []).slice(1).map((t) => (
          <li key={t} className="flex gap-2.5">
            <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full", destaque ? "bg-carvao text-ouro" : "bg-ouro text-carvao")}>
              <Check className="size-2.5" strokeWidth={3} />
            </span>
            {t}
          </li>
        ))}
      </ul>
      <div className="flex-1" />
      <MagneticButton href={linkCheckout(p)} variant={destaque ? "carvao" : "compra"} className="mt-8 w-full">
        {BOTAO[p.id]}
      </MagneticButton>
    </motion.article>
  );
}

function Aviso({ icone, titulo, texto }: { icone: ReactNode; titulo: string; texto: string }) {
  return (
    <div className="flex gap-4 rounded-[2rem] bg-white p-6 text-carvao ring-1 ring-carvao/10 sm:p-7">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ouro text-white">{icone}</span>
      <div>
        <p className="font-display text-2xl uppercase leading-none">{titulo}</p>
        <p className="mt-2 text-sm leading-relaxed text-carvao/70">{texto}</p>
      </div>
    </div>
  );
}

function PorDentro() {
  return (
    <section id="por-dentro" className="scroll-mt-6 px-6 py-20 sm:px-10 sm:py-28">
      <div className="mx-auto max-w-7xl">
        <motion.div {...entra} className="max-w-3xl">
          <Eyebrow index="02" className="text-ouro">
            Por dentro
          </Eyebrow>
          <h2 className="mt-6 font-display text-[clamp(2.6rem,6vw,5rem)] uppercase leading-[0.92]">
            Um ano de treino <span className="font-serif normal-case italic text-ouro">planejado semana a semana.</span>
          </h2>
        </motion.div>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {DENTRO_DO_PROGRAMA.map((d) => (
            <motion.div key={d.titulo} {...entra} className="rounded-[2rem] bg-grafite p-6 ring-1 ring-bone/10 sm:p-7">
              <p className="font-display text-6xl leading-none text-ouro">{d.numero}</p>
              <p className="mt-2 font-display text-2xl uppercase">{d.titulo}</p>
              <p className="mt-3 text-sm leading-relaxed text-bone/65">{d.texto}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-16 grid items-center gap-12 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:col-span-6">
            <Celular src={portalSemana} alt="Portal: semana do mesociclo e os treinos da semana" />
            <Celular src={portalRegistro} alt="Portal: registro de carga, repetições e RIR de cada série" className="mt-12" />
          </div>
          <ul className="grid gap-6 lg:col-span-6">
            {COMO_FUNCIONA.map((c, i) => (
              <motion.li key={c.titulo} {...entra} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ouro font-display text-lg text-carvao">{i + 1}</span>
                <div>
                  <p className="font-display text-2xl uppercase leading-none">{c.titulo}</p>
                  <p className="mt-2 leading-relaxed text-bone/65">{c.texto}</p>
                </div>
              </motion.li>
            ))}
          </ul>
        </div>

        <div className="mt-16 grid items-center gap-10 rounded-[2rem] bg-grafite p-6 ring-1 ring-bone/10 sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-display text-[clamp(2rem,4vw,3rem)] uppercase leading-none">
              O PDF de cada programa. <span className="font-serif normal-case italic text-ouro">Seu para sempre.</span>
            </p>
            <p className="mt-4 leading-relaxed text-bone/65">
              Todos os mesociclos, os treinos com séries, repetições e RIR, a biblioteca de exercícios com as alternativas e os links dos vídeos. Baixe direto da área de
              membros e guarde no celular ou imprima.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:col-span-7">
            {[
              [pdfCapa, "Capa do PDF"],
              [pdfTreino, "Página de treino do PDF, com séries, repetições e RIR"],
            ].map(([src, alt]) => (
              <Image key={alt as string} src={src as StaticImageData} alt={alt as string} placeholder="blur" sizes="(min-width: 1024px) 340px, 45vw" className="h-auto w-full rounded-xl shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Celular({ src, alt, className }: { src: StaticImageData; alt: string; className?: string }) {
  return (
    <motion.div {...entra} className={cn("overflow-hidden rounded-[2rem] border-[6px] border-grafite bg-white shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-bone/15", className)}>
      <Image src={src} alt={alt} placeholder="blur" sizes="(min-width: 1024px) 280px, 45vw" className="h-auto w-full" />
    </motion.div>
  );
}

function Sobre() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-12">
      <motion.div {...entra} className="relative aspect-[4/5] overflow-hidden rounded-[2rem] lg:col-span-5">
        <Image src={jaymeMedalha} alt="Jayme De Lamadrid com a medalha WNBF PRO" fill placeholder="blur" sizes="(min-width: 1024px) 440px, 90vw" className="object-cover object-[50%_22%]" />
      </motion.div>
      <motion.div {...entra} className="lg:col-span-6 lg:col-start-7">
        <Eyebrow index="03">Quem criou</Eyebrow>
        <h2 className="mt-6 font-display text-[clamp(2.6rem,5vw,4.4rem)] uppercase leading-[0.92] text-carvao">
          {PERFIL.nome}
        </h2>
        <p className="mt-5 leading-relaxed text-ink/70">
          Primeiro brasileiro campeão da WNBF, a federação internacional de fisiculturismo natural, e autor de A Musculação para Naturais. São os mesmos princípios que o
          Jayme usa com os mais de 14 mil alunos, organizados em programas prontos para você seguir.
        </p>
      </motion.div>
    </div>
  );
}

function Duvidas() {
  const [aberta, setAberta] = useState<number | null>(0);
  return (
    <div className="mt-24 grid gap-12 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <Eyebrow index="04">Dúvidas</Eyebrow>
        <h2 className="mt-6 font-display text-[clamp(2.6rem,5vw,4.4rem)] uppercase leading-[0.92] text-carvao">
          Antes de <span className="font-serif normal-case italic text-ouro-deep">começar</span>
        </h2>
        <p className="mt-6 max-w-xs leading-relaxed text-ink/65">
          Ficou alguma dúvida?{" "}
          <a href={CTA_DUVIDA} target="_blank" rel="noopener noreferrer" className="font-semibold text-carvao underline decoration-ouro decoration-2 underline-offset-4">
            Chame a equipe no WhatsApp
          </a>
          .
        </p>
      </div>
      <ul className="lg:col-span-7 lg:col-start-6">
        {FAQ_PLANILHAS.map((f, i) => {
          const open = aberta === i;
          return (
            <li key={f.p} className="border-b border-carvao/12 first:border-t">
              <button type="button" onClick={() => setAberta(open ? null : i)} aria-expanded={open} aria-controls={`faq-${i}`} className="flex w-full items-center justify-between gap-6 py-6 text-left">
                <span className="font-display text-xl uppercase tracking-wide text-carvao sm:text-2xl">{f.p}</span>
                <motion.span animate={{ rotate: open ? 45 : 0 }} className="grid size-10 shrink-0 place-items-center rounded-full text-carvao ring-1 ring-carvao/20">
                  <Plus className="size-4" />
                </motion.span>
              </button>
              {/* a resposta fica sempre no HTML (Google, Ctrl+F); fechada, só some da tela */}
              <div
                id={`faq-${i}`}
                role="region"
                aria-hidden={!open}
                className={cn("grid transition-[grid-template-rows,opacity] duration-500", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}
              >
                <div className="overflow-hidden">
                  <p className="max-w-xl pb-6 leading-relaxed text-ink/70">{f.r}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Rodape() {
  return (
    <footer className="p-2.5 pt-0 sm:p-4 sm:pt-0">
      <div className="grain relative overflow-hidden rounded-[2rem] bg-[radial-gradient(90%_70%_at_20%_0%,#142a7a_0%,#1b1b1a_50%,#0b0b0a_100%)] px-6 pt-16 sm:rounded-[2.75rem] sm:px-10 sm:pt-24">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <h2 className="font-display text-[clamp(2.8rem,7vw,6rem)] uppercase leading-[0.9] lg:col-span-7">
              Comece o mesociclo 1 <span className="font-serif normal-case italic text-ouro">ainda esta semana.</span>
            </h2>
            <div className="flex flex-col gap-3 lg:col-span-5 lg:items-end">
              {[COMPLETO, HOMENS, MULHERES].map((p, i) => (
                <MagneticButton key={p.id} href={linkCheckout(p)} variant={i === 0 ? "compra" : "outline-light"} className="w-full whitespace-nowrap lg:w-96">
                  {p.nome} · {reais(p.preco)}
                </MagneticButton>
              ))}
            </div>
          </div>
          <div className="mt-16 grid gap-5 border-t border-bone/15 py-8 text-sm text-bone/65 sm:grid-cols-3">
            <a href={CTA_DUVIDA} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 hover:text-bone">
              <MessageCircle className="size-4" /> {CONTACT.phoneDisplay}
            </a>
            <p className="sm:text-center">Planilhas de treino para naturais</p>
            <p className="sm:text-right">© {PERFIL.marca}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** No celular, o botão dos pacotes fica à mão depois do topo. */
function CtaFixo() {
  const { scrollY } = useScroll();
  const [visivel, setVisivel] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    const fim = document.documentElement.scrollHeight - window.innerHeight - 600;
    setVisivel(y > window.innerHeight * 0.85 && y < fim);
  });
  return (
    <AnimatePresence>
      {visivel && (
        <motion.div initial={{ y: 120 }} animate={{ y: 0 }} exit={{ y: 120 }} transition={{ type: "spring", stiffness: 260, damping: 28 }} className="fixed inset-x-3 bottom-3 z-40 pb-[env(safe-area-inset-bottom)] lg:hidden">
          <a href="#pacotes" className="flex items-center justify-between rounded-full bg-ouro px-6 py-4 text-carvao shadow-[0_20px_50px_-15px_rgba(0,0,0,0.7)]">
            <span className="text-sm font-extrabold uppercase tracking-[0.08em]">Ver os pacotes</span>
            <span className="text-sm font-bold">a partir de {reais(MENOR)}</span>
          </a>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Painel({ children, claro = false, id }: { children: ReactNode; claro?: boolean; id?: string }) {
  return (
    <section id={id} className="scroll-mt-4 px-2.5 sm:px-4">
      <div className={cn("grain relative rounded-[2rem] px-6 py-20 sm:rounded-[2.75rem] sm:px-10 sm:py-28", claro ? "bg-bone text-ink" : "bg-grafite")}>
        <div className="mx-auto max-w-7xl">{children}</div>
      </div>
    </section>
  );
}
