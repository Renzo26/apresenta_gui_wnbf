import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { CheckoutConsultoria } from "@/components/consultoria/checkout";
import { PRODUTOS_CHECKOUT, nomeVenda, produtoPorId } from "@/lib/consultoria";

// Checkout interno de cada plano: /checkout/trimestral, /checkout/semestral, /checkout/anual, /checkout/semestral-casal, /checkout/anual-casal,
// e dos pacotes de planilhas: /checkout/planilhas-homens, /checkout/planilhas-mulheres, /checkout/planilhas-completo.
// Fora do Google (página de pagamento). Cobrança pelo Asaas: /api/checkout e o webhook /api/webhooks/asaas.

export const viewport: Viewport = { themeColor: "#0b0b0a" };

export function generateStaticParams() {
  return PRODUTOS_CHECKOUT.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const produto = produtoPorId((await params).id);
  return {
    title: { absolute: produto ? `Checkout · ${nomeVenda(produto)}` : "Checkout" },
    robots: { index: false, follow: false },
  };
}

// Sem Suspense de propósito: plano inexistente precisa responder 404 de verdade (dentro de um Suspense o
// notFound() chega com a resposta já em 200). Os checkouts saem prontos do build (generateStaticParams).
export const instant = false;

export default async function Checkout({ params }: { params: Promise<{ id: string }> }) {
  const produto = produtoPorId((await params).id);
  if (!produto) notFound();
  return <CheckoutConsultoria id={produto.id} />;
}
