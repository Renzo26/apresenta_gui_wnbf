import type { Metadata, Viewport } from "next";
import { PaginaConsultoria } from "@/components/consultoria/pagina";
import { FAQ_CONSULTORIA, PRODUTOS, RESUMO_CONSULTORIA, temPrecoProvisorio } from "@/lib/consultoria";
import { PERFIL } from "@/lib/content";

// Página de venda da consultoria (design da Black em azul). Os planos levam ao checkout interno /checkout/<id>.
// Enquanto houver preço provisório (provisorio: true em PRODUTOS), fica fora do Google.

export const viewport: Viewport = { themeColor: "#0b0b0a" };

export const metadata: Metadata = {
  title: { absolute: `Consultoria online de treino e dieta com ${PERFIL.nome}` },
  description: RESUMO_CONSULTORIA,
  alternates: { canonical: "/consultoria" },
  robots: temPrecoProvisorio ? { index: false, follow: true } : undefined,
  openGraph: { type: "website", locale: "pt_BR", url: "/consultoria", title: `Consultoria com ${PERFIL.nome}`, description: RESUMO_CONSULTORIA },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Product",
      name: `Consultoria online de treino e dieta · ${PERFIL.marca}`,
      description: RESUMO_CONSULTORIA,
      brand: { "@type": "Brand", name: PERFIL.marca },
      offers: PRODUTOS.map((p) => ({ "@type": "Offer", name: p.nome, price: p.preco.toFixed(2), priceCurrency: "BRL", availability: "https://schema.org/InStock", url: `/checkout/${p.id}` })),
    },
    { "@type": "FAQPage", mainEntity: FAQ_CONSULTORIA.map((f) => ({ "@type": "Question", name: f.p, acceptedAnswer: { "@type": "Answer", text: f.r } })) },
  ],
};

export default function Consultoria() {
  return <PaginaConsultoria jsonLd={jsonLd} />;
}
