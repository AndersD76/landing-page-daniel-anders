
export function MobileCtaBar() {
  return (
    <>
      {/* Espacador pra barra fixa nao cobrir o fim da pagina */}
      <div className="mobile-cta-global h-16 md:hidden" aria-hidden="true" />

      <div className="mobile-cta-global fixed bottom-0 inset-x-0 z-[600] md:hidden bg-surface-black/95 backdrop-blur-md border-t border-white/10 px-3 py-2.5 flex items-center gap-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
        <a
          href="/contratar"
          className="flex-1 text-center text-xs font-bold text-white bg-brand px-4 py-3 rounded-full no-underline tracking-wide"
          data-track="cta_produto_clicado"
        >
          CONTRATAR
        </a>
        <a
          href="/cursos"
          className="flex-1 text-center text-xs font-bold text-white border border-white/20 px-4 py-3 rounded-full no-underline tracking-wide"
          data-track="cta_produto_clicado"
        >
          CURSOS DE IA
        </a>
      </div>
    </>
  );
}
