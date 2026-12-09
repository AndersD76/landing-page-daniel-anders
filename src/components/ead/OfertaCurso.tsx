import Link from "next/link";
import type { Oferta } from "@/lib/ead/aula-gratis";

/**
 * Oferta do curso completo no fim da aula grátis (ação ad-aula-gratis).
 * Tudo que aparece aqui vem de `ofertaDoCurso` (JSON do curso + catálogo da
 * loja): preço, parcelas, garantia, módulos e resultados. Nada escrito à mão.
 */
export function OfertaCurso({ oferta, concluiu, bloqueada }: { oferta: Oferta; concluiu: boolean; bloqueada?: string | null }) {
  const titulo = bloqueada
    ? "Esta aula faz parte do curso completo"
    : concluiu
      ? "Aula grátis concluída. O curso completo continua daqui"
      : "O curso completo continua daqui";

  return (
    <section
      id="oferta-curso"
      aria-labelledby="oferta-curso-titulo"
      className="glass-card border border-brand/40 my-10"
    >
      <p className="text-xs font-bold tracking-[3px] text-brand uppercase mb-2">Curso completo</p>
      <h2 id="oferta-curso-titulo" className="font-heading text-xl md:text-2xl font-bold text-foreground mb-2">
        {titulo}
      </h2>
      {bloqueada && (
        <p className="text-sm text-gray mb-3">
          A aula <strong className="text-foreground">{bloqueada}</strong> é liberada com a compra do curso.
        </p>
      )}
      <p className="text-sm text-gray leading-relaxed mb-5">
        {oferta.titulo}: {oferta.totalAulas} aulas em {oferta.modulos.length} módulos ({oferta.cargaHoraria}), com quiz,
        prova final e certificado.
      </p>

      <div className="grid gap-6 md:grid-cols-2 mb-6">
        <div>
          <p className="text-sm font-bold text-foreground mb-2">Módulos</p>
          <ol className="space-y-1.5 text-sm text-gray list-decimal pl-5">
            {oferta.modulos.map((m) => (
              <li key={m.titulo} className="leading-relaxed">
                {m.titulo} <span className="text-gray-600">({m.aulas} {m.aulas === 1 ? "aula" : "aulas"})</span>
              </li>
            ))}
          </ol>
        </div>
        {oferta.resultados.length > 0 && (
          <div>
            <p className="text-sm font-bold text-foreground mb-2">Ao final, você consegue</p>
            <ul className="space-y-1.5">
              {oferta.resultados.map((r) => (
                <li key={r} className="flex gap-2.5 text-sm text-gray leading-relaxed">
                  <span aria-hidden="true" className="text-brand font-bold">✓</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-t border-white/[0.06] pt-5">
        <div className="flex-1">
          <p className="font-heading text-3xl font-bold text-foreground">{oferta.precoTexto}</p>
          <p className="text-sm text-gray">
            à vista no Pix ou {oferta.parcelaTexto} no cartão. Acesso por 12 meses, garantia de {oferta.garantiaDias} dias.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <Link
            href={oferta.comprarHref}
            data-track="cta_produto_clicado"
            data-track-source="oferta-aula-gratis"
            className="block text-center text-sm font-bold text-white bg-brand px-6 py-3.5 rounded-lg no-underline hover:bg-brand-bright"
          >
            Comprar o curso completo
          </Link>
          <Link href={oferta.cursoHref} className="text-sm text-gray hover:text-brand text-center no-underline">
            Ver a página do curso
          </Link>
        </div>
      </div>
      <p className="text-xs text-gray mt-4">
        Na compra, use o mesmo e-mail e a mesma senha desta conta: as aulas liberam nela, sem cadastro novo.
      </p>
    </section>
  );
}
