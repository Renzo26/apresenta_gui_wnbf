"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { codigoCampanha, evento, eventoPersonalizado, guardarOrigem, linkComCodigo, origem, pageView } from "@/lib/rastreio";

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

/**
 * Meta Pixel + origem da campanha, em todas as páginas.
 * - guarda as UTMs da visita (ver lib/rastreio);
 * - PageView a cada troca de página;
 * - em qualquer link do WhatsApp, acrescenta "#campanha" na mensagem (se a visita veio de campanha) e envia o evento Contact;
 * - em qualquer link de plano (/checkout/<plano>), envia o evento EscolherPlano.
 * Todos levam a origem (campanha, utm_source, utm_content): dá para ver no Gerenciador de Eventos qual Reels/bio/story converte.
 *   Na Black Friday o clique é segurado pelo formulário (defaultPrevented), que faz isso por conta própria.
 */
export function Rastreio() {
  const pathname = usePathname();
  const primeira = useRef(true);

  useEffect(() => {
    guardarOrigem();
    if (primeira.current) {
      primeira.current = false; // o PageView da primeira página vai no script abaixo
      return;
    }
    pageView();
  }, [pathname]);

  useEffect(() => {
    // fase de bolha: roda depois do formulário da Black Friday (fase de captura) e antes do navegador abrir o link
    const onClick = (e: MouseEvent) => {
      const alvo = e.target as HTMLElement | null;
      const o = origem();
      const deOnde = { pagina: window.location.pathname, campanha: codigoCampanha(o), utm_source: o.utm_source, utm_medium: o.utm_medium, utm_content: o.utm_content };

      const plano = alvo?.closest<HTMLAnchorElement>('a[href^="/checkout/"]');
      if (plano) {
        eventoPersonalizado("EscolherPlano", { plano: plano.getAttribute("href")!.split("/")[2], ...deOnde });
        return;
      }

      const a = alvo?.closest<HTMLAnchorElement>('a[href^="https://wa.me/"]');
      if (!a || e.defaultPrevented) return;
      const campanha = deOnde.campanha;
      // o linktree sempre leva o código (o CRM mostra que o lead veio dele); nas outras páginas, só com campanha
      if (window.location.pathname.startsWith("/linktree")) a.href = linkComCodigo(a.href, `#LINKTREE-${campanha}`);
      else if (campanha !== "direto") a.href = linkComCodigo(a.href, `#SITE-${campanha}`);
      evento("Contact", { content_name: a.textContent?.trim().replace(/\s+/g, " ").slice(0, 80), ...deOnde });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (!PIXEL_ID) return null;
  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL_ID}');fbq('track','PageView');`}
    </Script>
  );
}
