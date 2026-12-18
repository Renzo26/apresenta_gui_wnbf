import { ConDuvidas } from "@/components/consultoria/duvidas";
import { ConFooter } from "@/components/consultoria/footer";
import { ConFormCheckout } from "@/components/consultoria/form-checkout";
import { ConHeader } from "@/components/consultoria/header";
import { ConHero } from "@/components/consultoria/hero";
import { ConIntro } from "@/components/consultoria/intro";
import { ConMetodo } from "@/components/consultoria/metodo";
import { ConPlanos } from "@/components/consultoria/planos";
import { ConResultados } from "@/components/consultoria/resultados";
import { ConSobre } from "@/components/consultoria/sobre";
import { ConStatement } from "@/components/consultoria/statement";
import { ConStickyCta } from "@/components/consultoria/sticky-cta";
import { Marquee } from "@/components/sections/marquee";
import { PARCELAS_SEM_JUROS } from "@/lib/consultoria";

const FAIXA = ["Consultoria DLM", "1º campeão brasileiro WNBF", "Treino e dieta individualizados", `${PARCELAS_SEM_JUROS}x sem juros`, "100% natural", "+14 mil alunos"];

/**
 * /consultoria: a mesma composição da página da Black (hero, painel claro, seção escura, resultados, painel claro, rodapé),
 * em azul, preto e branco (.tema-azul). Os botões dos planos abrem o popup de dados (ConFormCheckout), que grava
 * o contato e leva ao checkout interno /checkout/<id> já preenchido.
 */
export function PaginaConsultoria({ jsonLd }: { jsonLd?: object }) {
  return (
    <div className="tema-azul bg-carvao">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
      <ConIntro />
      <ConHeader />
      <main>
        <ConHero />

        <div className="overflow-hidden py-4 sm:py-6">
          <Marquee itens={FAIXA} className="bg-ouro text-carvao" simboloCls="text-carvao/60" />
        </div>

        <div className="px-2.5 sm:px-4">
          <div className="grain relative overflow-hidden rounded-[2rem] bg-bone sm:rounded-[2.75rem]">
            <ConPlanos />
            <ConStatement />
          </div>
        </div>

        <ConMetodo />
        <ConResultados />

        <div className="px-2.5 pb-2.5 sm:px-4 sm:pb-4">
          <div className="grain relative rounded-[2rem] bg-bone sm:rounded-[2.75rem]">
            <ConSobre />
            <ConDuvidas />
          </div>
        </div>
      </main>
      <ConFooter />
      <ConStickyCta />
      <ConFormCheckout />
    </div>
  );
}
