import type { Metadata } from "next";
import Link from "next/link";
import { PageNavbar } from "@/components/layout/PageNavbar";
import { PageFooter } from "@/components/layout/PageFooter";
import { GuardarIndicacao } from "@/components/loja/GuardarIndicacao";
import { listarCursos, totalAulas } from "@/lib/cursos";
import { brl, parcela } from "@/lib/loja/catalogo";
import { SITE_URL } from "@/data/autor";

export const metadata: Metadata = {
  title: { absolute: "Cursos de IA para empresas | AndersDev" },
  description:
    "Cursos práticos de inteligência artificial para donos e equipes de pequenas empresas: atendimento, automação, documentos e sistemas. 1ª aula grátis.",
  alternates: { canonical: `${SITE_URL}/cursos` },
};

export default function Page() {
  const cursos = listarCursos();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: cursos.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/cursos/${c.slug}`, name: c.titulo })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageNavbar links={[{ href: "/cursos/meus-cursos", label: "Meus cursos" }, { href: "/contratar", label: "Contratar projeto" }]} />
      <main id="main-content" className="max-w-[1100px] mx-auto px-4 sm:px-6 md:px-8 py-10 md:py-16" data-page-type="loja" data-cluster="cursos">
        <span className="text-xs font-bold tracking-[4px] text-brand uppercase">Cursos de IA</span>
        <h1 className="font-heading text-3xl md:text-5xl font-bold leading-tight mt-3 mb-4">Cursos de IA para usar na empresa amanhã cedo</h1>
        <p className="text-lg text-gray max-w-[760px] mb-10">
          Método, exercício e material pronto, sem jargão. Cada curso tem a primeira aula liberada para você experimentar,
          garantia de 7 dias, quiz e certificado. Acesso por 12 meses.
        </p>
        <ul className="grid md:grid-cols-2 gap-5">
          {cursos.map((c) => (
            <li key={c.slug} className="glass-card flex flex-col">
              <p className="text-[11px] font-bold tracking-[2px] uppercase text-gray mb-2">
                {c.nivel} · {c.cargaHoraria} · {totalAulas(c)} aulas
              </p>
              <h2 className="font-heading text-xl font-bold text-foreground mb-2">
                <Link href={`/cursos/${c.slug}`} className="no-underline text-foreground hover:text-brand">
                  {c.titulo}
                </Link>
              </h2>
              <p className="text-sm text-gray mb-4 flex-1">{c.subtitulo}</p>
              <p className="font-heading text-2xl font-bold text-foreground">{brl(c.preco)}</p>
              <p className="text-xs text-gray mb-4">Pix ou {parcela(c.preco)} no cartão</p>
              <div className="flex flex-wrap gap-3">
                <Link href={`/cursos/${c.slug}`} className="text-sm font-bold text-white bg-brand px-5 py-2.5 rounded-lg no-underline">
                  Ver o curso
                </Link>
                <Link href={`/cursos/${c.slug}/aula-gratis`} className="text-sm font-bold text-foreground border border-white/20 px-5 py-2.5 rounded-lg no-underline">
                  Assistir à aula grátis
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </main>
      <GuardarIndicacao />
      <PageFooter />
    </>
  );
}
