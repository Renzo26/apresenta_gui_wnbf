import type { Metadata, Viewport } from "next";
import { PaginaPlanilhas } from "@/components/planilhas/pagina";
import { PERFIL } from "@/lib/content";
import { FAQ_PLANILHAS, PRODUTOS_PLANILHAS, RESUMO_PLANILHAS } from "@/lib/planilhas";

// Página de venda das Planilhas Jayme De Lamadrid 2027 (3 pacotes). Os botões levam ao checkout interno /checkout/<id>.

export const viewport: Viewport = { themeColor: "#0b0b0a" };

export const metadata: Metadata = {
  title: { absolute: `Planilhas Jayme De Lamadrid 2027 | Programas de treino para naturais` },
  description: RESUMO_PLANILHAS,
  alternates: { canonical: "/planilhas" },
  openGraph: { type: "website", locale: "pt_BR", url: "/planilhas", title: "Planilhas Jayme De Lamadrid 2027", description: RESUMO_PLANILHAS },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Product",
      name: "Planilhas Jayme De Lamadrid 2027",
      description: RESUMO_PLANILHAS,
      brand: { "@type": "Brand", name: PERFIL.marca },
      offers: PRODUTOS_PLANILHAS.map((p) => ({
        "@type": "Offer",
        name: p.nome,
        price: p.preco.toFixed(2),
        priceCurrency: "BRL",
        availability: "https://schema.org/InStock",
        url: `/checkout/${p.id}`,
      })),
    },
    { "@type": "FAQPage", mainEntity: FAQ_PLANILHAS.map((f) => ({ "@type": "Question", name: f.p, acceptedAnswer: { "@type": "Answer", text: f.r } })) },
  ],
};

export default function Planilhas() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PaginaPlanilhas />
    </>
  );
}
