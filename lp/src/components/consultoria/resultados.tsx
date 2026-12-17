"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Quote } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { useRef } from "react";
// os mesmos alunos e a mesma ordem da página da consultoria (delamadridteam.com/consultoria)
import aluno1Antes from "@/assets/resultados/aluno1-antes.jpg";
import aluno1Depois from "@/assets/resultados/aluno1-depois.jpg";
import aluno2Antes from "@/assets/resultados/aluno2-antes.jpg";
import aluno2Depois from "@/assets/resultados/aluno2-depois.jpg";
import aluno5Antes from "@/assets/resultados/aluno5-antes.jpg";
import aluno5Depois from "@/assets/resultados/aluno5-depois.jpg";
import aluno6Antes from "@/assets/resultados/aluno6-antes.jpg";
import aluno6Depois from "@/assets/resultados/aluno6-depois.jpg";
// cópias sem as faixas pretas de cima e de baixo das fotos originais
import aluno3Antes from "@/assets/aluno-antes-bf.jpg";
import aluno3Depois from "@/assets/aluno-depois-bf.jpg";
import warleyAntes from "@/assets/warley-antes.jpg";
import warleyDepois from "@/assets/warley-depois.jpg";
// aluna da Black: montagens prontas (fevereiro x dezembro de 2024), exibidas inteiras
import aluna7FrenteCostas from "@/assets/resultados/aluna7-frente-costas.jpg";
import aluna7Perfil from "@/assets/resultados/aluna7-perfil.jpg";
import aluna8 from "@/assets/resultados/aluna8.jpg";
// alunas da Black: fotos recortadas das montagens do Canva (sem a tela do app)
import aluna9Antes from "@/assets/resultados/aluna9-antes.jpg";
import aluna9Depois from "@/assets/resultados/aluna9-depois.jpg";
import aluna10Antes from "@/assets/resultados/aluna10-antes.jpg";
import aluna10Depois from "@/assets/resultados/aluna10-depois.jpg";
// mais alunos: artes de antes/depois do Instagram, recortadas só na parte das fotos (com nome e selo)
import stPedroTeodoro from "@/assets/resultados/stories/pedro-teodoro.jpg";
import stRubensGomes from "@/assets/resultados/stories/rubens-gomes.jpg";
import stJorgeRodriguez from "@/assets/resultados/stories/jorge-rodriguez.jpg";
import stMarcianoMarquez from "@/assets/resultados/stories/marciano-marquez.jpg";
import stJoaoGabriel1 from "@/assets/resultados/stories/joao-gabriel-1.jpg";
import stRubenOzono from "@/assets/resultados/stories/ruben-ozono.jpg";
import stJoaoGabriel2 from "@/assets/resultados/stories/joao-gabriel-2.jpg";
import stVanessaRezende from "@/assets/resultados/stories/vanessa-rezende.jpg";
import stJohanna from "@/assets/resultados/stories/johanna.jpg";
import stLeoMachado from "@/assets/resultados/stories/leo-machado.jpg";
import stPriscila1 from "@/assets/resultados/stories/priscila-1.jpg";
import stPedroStafford from "@/assets/resultados/stories/pedro-stafford.jpg";
import stVinicius1 from "@/assets/resultados/stories/vinicius-1.jpg";
import stPriscila2 from "@/assets/resultados/stories/priscila-2.jpg";
import stMatheusLobo from "@/assets/resultados/stories/matheus-lobo.jpg";
import stVinicius2 from "@/assets/resultados/stories/vinicius-2.jpg";
import { Eyebrow } from "@/components/ui/eyebrow";
import { SplitReveal } from "@/components/ui/split-reveal";
import { DEPOIMENTOS_COMPLETOS } from "@/lib/content";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const FOTOS: [StaticImageData, StaticImageData][] = [
  [aluno1Antes, aluno1Depois],
  [aluno2Antes, aluno2Depois],
  [aluno3Antes, aluno3Depois],
  [warleyAntes, warleyDepois],
  [aluno5Antes, aluno5Depois],
  [aluno6Antes, aluno6Depois],
];

/** Casos em destaque (montagens prontas com as datas): a primeira linha da seção. */
const DESTAQUES: { titulo: string; periodo: string; texto: string; fotos: { img: StaticImageData; alt: string }[] }[] = [
  {
    titulo: "10 meses",
    periodo: "de fevereiro a dezembro de 2024",
    texto: "A mesma aluna, nos mesmos ângulos: frente, costas e perfil em fevereiro e em dezembro de 2024.",
    fotos: [
      { img: aluna7FrenteCostas, alt: "Aluna da consultoria de frente e de costas: fevereiro e dezembro de 2024" },
      { img: aluna7Perfil, alt: "Aluna da consultoria de perfil: fevereiro e dezembro de 2024" },
    ],
  },
  {
    titulo: "16 meses",
    periodo: "de dezembro de 2021 a abril de 2023",
    texto: "Mais massa muscular e abdômen à mostra, com treino e dieta ajustados ao longo do acompanhamento.",
    fotos: [{ img: aluna8, alt: "Aluna da consultoria em dezembro de 2021 e em abril de 2023" }],
  },
];

/** Casos só desta página (os de DEPOIMENTOS_COMPLETOS são os mesmos da página da consultoria). */
const EXTRAS_BF: ((typeof DEPOIMENTOS_COMPLETOS)[number] & { antes: StaticImageData; depois: StaticImageData })[] = [
  {
    resultado: "59,7 → 59,85",
    rotulo: "kg na balança",
    texto: "Praticamente o mesmo peso e um corpo bem diferente: mais definição na cintura, no abdômen e nas pernas.",
    antes: aluna10Antes,
    depois: aluna10Depois,
  },
  {
    resultado: "Evolução",
    rotulo: "de costas",
    texto: "Costas e cintura mais secas, com treino e dieta ajustados à rotina dela.",
    antes: aluna9Antes,
    depois: aluna9Depois,
  },
];

const RESULTADOS = [...EXTRAS_BF, ...DEPOIMENTOS_COMPLETOS.map((d, i) => ({ ...d, antes: FOTOS[i][0], depois: FOTOS[i][1] }))];
/** Galeria abaixo dos cards: antes e depois de mais alunos (a arte já traz o nome e os rótulos). */
const GALERIA: { img: StaticImageData; nome: string }[] = [
  { img: stPedroTeodoro, nome: "Pedro Teodoro" },
  { img: stRubensGomes, nome: "Rubens Gomes" },
  { img: stJorgeRodriguez, nome: "Jorge Rodriguez" },
  { img: stMarcianoMarquez, nome: "Marciano Marquez" },
  { img: stJoaoGabriel1, nome: "João Gabriel" },
  { img: stRubenOzono, nome: "Rubén Ozono" },
  { img: stJoaoGabriel2, nome: "João Gabriel" },
  { img: stVanessaRezende, nome: "Vanessa Rezende" },
  { img: stJohanna, nome: "Johanna" },
  { img: stLeoMachado, nome: "Leo Machado" },
  { img: stPriscila1, nome: "Priscila P." },
  { img: stPedroStafford, nome: "Pedro Stafford" },
  { img: stVinicius1, nome: "Vinicius O." },
  { img: stPriscila2, nome: "Priscila P." },
  { img: stMatheusLobo, nome: "Matheus Lobo" },
  { img: stVinicius2, nome: "Vinicius O." },
];

/** Grade de 3 colunas (6 trilhas no lg): se a última linha ficar com 2 cards, ela vai para o centro. */
const SOBRA = RESULTADOS.length % 3;

/** Resultados como na página da consultoria: um card por aluno com antes/depois (foto inteira), resultado e depoimento. */
export function ConResultados() {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".res-card").forEach((el, i) => {
          gsap.from(el, { y: 60, autoAlpha: 0, duration: 1, ease: "expo.out", delay: (i % 3) * 0.1, scrollTrigger: { trigger: el, start: "top 88%" } });
        });
      });
    },
    { scope: ref },
  );

  return (
    <div className="p-2.5 sm:p-4">
      <section id="resultados" ref={ref} className="grain relative rounded-[2rem] bg-ouro px-6 py-16 text-carvao sm:rounded-[2.75rem] sm:px-10 sm:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <Eyebrow index="04" className="text-carvao/70">
                Evolução real
              </Eyebrow>
              <SplitReveal className="mt-6 font-display text-[clamp(2.6rem,5.2vw,4.8rem)] uppercase leading-[0.92]">
                Resultados dos <span className="font-serif normal-case italic">nossos alunos</span>
              </SplitReveal>
            </div>
            <div className="lg:col-span-5 lg:justify-self-end">
              <p className="max-w-md text-[1.05rem] leading-relaxed text-carvao/80">
                Veja a transformação de pessoas comuns que tiveram o nosso acompanhamento e mudaram seus corpos.
              </p>
              <p className="mt-4 inline-flex rounded-full border border-carvao/30 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-carvao">
                Resultados individuais variam de pessoa para pessoa
              </p>
            </div>
          </div>

          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:gap-5">
            {DESTAQUES.map((d) => (
              <li
                key={d.titulo + d.periodo}
                className={`res-card flex flex-col overflow-hidden rounded-[1.75rem] bg-carvao text-bone sm:col-span-2 ${
                  d.fotos.length > 1 ? "lg:col-span-4" : "sm:grid sm:grid-cols-2 sm:items-center lg:col-span-2 lg:flex lg:items-stretch"
                }`}
              >
                <div className={`grid gap-1.5 p-1.5 ${d.fotos.length > 1 ? "sm:grid-cols-2" : ""}`}>
                  {d.fotos.map((f) => (
                    <div key={f.alt} className="relative aspect-square overflow-hidden rounded-[1.25rem] bg-grafite">
                      <Image src={f.img} alt={f.alt} fill placeholder="blur" sizes="(min-width: 1024px) 420px, (min-width: 640px) 45vw, 95vw" className="object-cover" />
                    </div>
                  ))}
                </div>
                <div className="flex flex-1 flex-col justify-center p-5 pt-4 sm:p-6 sm:pt-5">
                  <p className="font-display text-4xl leading-none text-ouro">{d.titulo}</p>
                  <p className="mt-2 text-xs font-bold uppercase tracking-[0.14em] text-bone/70">{d.periodo}</p>
                  <p className="mt-4 text-[0.95rem] leading-relaxed text-bone/80">{d.texto}</p>
                </div>
              </li>
            ))}
            {RESULTADOS.map((r, i) => (
              <li
                key={i}
                className={`res-card flex flex-col overflow-hidden rounded-[1.75rem] bg-carvao text-bone lg:col-span-2 ${
                  SOBRA === 2 && i === RESULTADOS.length - 2 ? "lg:col-start-2" : ""
                }`}
              >
                {/* fotos inteiras: cada uma no mesmo quadro, sem recorte; o espaço que sobra é a própria foto desfocada */}
                <div className="grid grid-cols-2 gap-1.5 p-1.5">
                  {[
                    { img: r.antes, rotulo: "Antes" },
                    { img: r.depois, rotulo: "Depois" },
                  ].map((f) => (
                    <div key={f.rotulo} className="relative aspect-[3/4] overflow-hidden rounded-[1.25rem] bg-grafite">
                      {/* fundo: a mesma foto desfocada preenche o quadro (mesmo arquivo, não baixa de novo) */}
                      <Image
                        src={f.img}
                        alt=""
                        aria-hidden
                        fill
                        sizes="(min-width: 1024px) 200px, (min-width: 640px) 25vw, 45vw"
                        className="scale-125 object-cover opacity-70 blur-xl"
                      />
                      <Image
                        src={f.img}
                        alt={`${r.nome ?? "Aluno da consultoria"}: foto de ${f.rotulo.toLowerCase()}`}
                        fill
                        placeholder="blur"
                        sizes="(min-width: 1024px) 200px, (min-width: 640px) 25vw, 45vw"
                        className="object-contain"
                      />
                      <span
                        className={`absolute left-2 top-2 rounded-full px-2.5 py-1 text-[0.6rem] font-extrabold uppercase tracking-[0.18em] ${
                          f.rotulo === "Depois" ? "bg-ouro text-carvao" : "bg-carvao/70 text-bone backdrop-blur"
                        }`}
                      >
                        {f.rotulo}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-1 flex-col p-5 pt-4 sm:p-6 sm:pt-5">
                  <p className="flex items-baseline gap-2">
                    <span className="font-display text-4xl leading-none text-ouro">{r.resultado}</span>
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-bone/70">{r.rotulo}</span>
                  </p>
                  <p className="mt-4 flex gap-3 text-[0.95rem] leading-relaxed text-bone/80">
                    <Quote className="mt-1 size-4 shrink-0 text-ouro" strokeWidth={1.6} />
                    <span>“{r.texto}”</span>
                  </p>
                  {r.nome && <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-bone/50">{r.nome}</p>}
                </div>
              </li>
            ))}
          </ul>

          <h3 className="mt-16 text-center font-display text-[clamp(1.8rem,3.4vw,2.8rem)] uppercase leading-none">
            Mais <span className="font-serif normal-case italic">resultados</span>
          </h3>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {GALERIA.map((g, i) => (
              <li key={i} className="res-card overflow-hidden rounded-[1.25rem] bg-carvao sm:rounded-[1.5rem]">
                <Image
                  src={g.img}
                  alt={`${g.nome}: antes e depois na consultoria`}
                  placeholder="blur"
                  sizes="(min-width: 1024px) 300px, 48vw"
                  className="h-auto w-full"
                />
              </li>
            ))}
          </ul>
          <p className="mt-8 text-center text-sm text-carvao/80">
            Resultados individuais variam de pessoa para pessoa, conforme o ponto de partida, a rotina e a constância de cada um.
          </p>
        </div>
      </section>
    </div>
  );
}
