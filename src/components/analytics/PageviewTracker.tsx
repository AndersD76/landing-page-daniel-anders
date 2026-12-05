"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { enviarPageview } from "@/lib/attribution";
import { rotaMedida } from "@/lib/telemetria/filtro";

/**
 * Dispara o pageview da coleta própria a cada navegação real:
 * - só depois de a página terminar de carregar (evento load);
 * - página pré-renderizada pelo navegador (prerender a partir do buscador) só
 *   conta quando a pessoa de fato abre a aba;
 * - só quando muda o CAMINHO: as ferramentas gravam o estado na URL com
 *   history.replaceState, e trocar a query da própria página não é visita nova;
 * - o prefetch do Next não passa por aqui (baixa o payload, não monta a página);
 * - o painel /admin fica de fora.
 *
 * Não depende do aviso de cookies: o número da sessão é aleatório, fica no
 * sessionStorage da aba e some quando ela é fechada. O servidor ainda separa
 * robô (user-agent) antes de contar.
 */
export function PageviewTracker() {
  const pathname = usePathname();
  const ultimo = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || !rotaMedida(pathname) || ultimo.current === pathname) return;
    let cancelado = false;

    const enviar = () => {
      if (cancelado || ultimo.current === pathname) return;
      ultimo.current = pathname;
      enviarPageview(`${pathname}${window.location.search}`);
    };
    const aposCarregar = () => {
      if (document.readyState === "complete") enviar();
      else window.addEventListener("load", enviar, { once: true });
    };

    const doc = document as Document & { prerendering?: boolean };
    if (doc.prerendering) document.addEventListener("prerenderingchange", aposCarregar, { once: true });
    else aposCarregar();

    return () => {
      cancelado = true;
      window.removeEventListener("load", enviar);
      document.removeEventListener("prerenderingchange", aposCarregar);
    };
  }, [pathname]);

  return null;
}
