import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { CheckoutConsultoria } from "@/components/consultoria/checkout";
import { PRODUTOS, produtoPorId } from "@/lib/consultoria";

// Checkout interno de cada plano: /checkout/trimestral, /checkout/semestral, /checkout/anual, /checkout/semestral-casal.
// Fora do Google (página de pagamento). A cobrança via Asaas entra depois.

export const viewport: Viewport = { themeColor: "#0b0b0a" };

export function generateStaticParams() {
  return PRODUTOS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const produto = produtoPorId((await params).id);
  return {
    title: { absolute: produto ? `Checkout · Consultoria ${produto.nome}` : "Checkout" },
    robots: { index: false, follow: false },
  };
}

export default async function Checkout({ params }: { params: Promise<{ id: string }> }) {
  const produto = produtoPorId((await params).id);
  if (!produto) notFound();
  return <CheckoutConsultoria id={produto.id} />;
}
