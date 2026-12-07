"use client";

import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Eyebrow } from "@/components/ui/eyebrow";
import { SplitReveal } from "@/components/ui/split-reveal";
import { CTA_DUVIDA, FAQ_CONSULTORIA } from "@/lib/consultoria";


/** Perguntas frequentes da consultoria (mesmo acordeão da Black). */
export function ConDuvidas() {
  const [aberta, setAberta] = useState<number | null>(0);

  return (
    <section id="duvidas" className="px-6 pb-24 pt-8 sm:px-10 sm:pb-32">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Eyebrow index="06">Dúvidas</Eyebrow>
          <SplitReveal className="mt-6 font-display text-[clamp(2.8rem,5vw,4.6rem)] uppercase leading-[0.92] text-carvao">
            Antes de <span className="font-serif normal-case italic text-ouro-deep">garantir</span>
          </SplitReveal>
          <p className="mt-6 max-w-xs leading-relaxed text-ink/65">
            Toque em cada pergunta para ver a resposta. Ficou alguma dúvida?{" "}
            <a href={CTA_DUVIDA} target="_blank" rel="noopener noreferrer" className="font-semibold text-carvao underline decoration-ouro decoration-2 underline-offset-4 hover:decoration-carvao">
              Chame a equipe no WhatsApp
            </a>
            .
          </p>
        </div>

        <ul className="lg:col-span-7 lg:col-start-6">
          {FAQ_CONSULTORIA.map((f, i) => {
            const open = aberta === i;
            return (
              <li key={f.p} className="border-b border-carvao/12 first:border-t">
                <button
                  type="button"
                  onClick={() => setAberta(open ? null : i)}
                  aria-expanded={open}
                  aria-controls={`faq-${i}`}
                  className="group flex w-full items-center justify-between gap-6 py-6 text-left"
                >
                  <span className="font-display text-xl uppercase tracking-wide text-carvao sm:text-2xl">{f.p}</span>
                  <motion.span
                    animate={{ rotate: open ? 45 : 0, backgroundColor: open ? "#4a78ff" : "rgba(11,11,10,0)" }}
                    transition={{ type: "spring", stiffness: 300, damping: 22 }}
                    className="grid size-10 shrink-0 place-items-center rounded-full text-carvao ring-1 ring-carvao/20"
                  >
                    <Plus className="size-4" />
                  </motion.span>
                </button>
                {/* a resposta fica sempre no HTML (Google, Ctrl+F); fechada, só some da tela */}
                <div
                  id={`faq-${i}`}
                  role="region"
                  aria-hidden={!open}
                  className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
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
    </section>
  );
}
