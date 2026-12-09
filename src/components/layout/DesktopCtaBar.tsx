"use client";

import { useEffect, useState } from "react";


export function DesktopCtaBar() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`desktop-cta-global fixed bottom-6 left-1/2 -translate-x-1/2 z-[500] hidden md:flex items-center gap-3 bg-surface-black/90 backdrop-blur-xl border border-white/10 rounded-full px-2 py-2 shadow-lg transition-all duration-300 ${
        visible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-4 pointer-events-none"
      }`}
    >
      <a
        href="/calculadora-site"
        className="text-xs font-bold text-white bg-brand px-5 py-2.5 rounded-full no-underline tracking-wide hover:bg-brand-bright transition-colors"
        data-track="desktop_bar_calculator"
      >
        CALCULAR PROJETO
      </a>
      <a
        href="/contratar"
        className="text-xs font-bold text-gray-300 px-4 py-2.5 rounded-full no-underline tracking-wide hover:text-white transition-colors"
        data-track="cta_produto_clicado"
      >
        CONTRATAR
      </a>
      <a
        href="/cursos"
        className="text-xs font-bold text-gray-300 px-4 py-2.5 rounded-full no-underline tracking-wide hover:text-white transition-colors"
        data-track="cta_produto_clicado"
      >
        CURSOS DE IA
      </a>
    </div>
  );
}
