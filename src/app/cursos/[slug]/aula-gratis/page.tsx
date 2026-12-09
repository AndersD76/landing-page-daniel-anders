import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DOMPurify from "isomorphic-dompurify";
import { PageNavbar } from "@/components/layout/PageNavbar";
import { PageFooter } from "@/components/layout/PageFooter";
import { CaixaPreco } from "@/components/loja/Blocos";
import { FormAulaGratis } from "@/components/ead/FormAulaGratis";
import { aulaGratis, getCurso, listarCursos } from "@/lib/cursos";
import { TAGS_AULA } from "@/lib/cursos/schema";
import { GARANTIA_CURSO_DIAS } from "@/lib/loja/catalogo";
import { dividirPrevia } from "@/lib/ead/aula-gratis";
import { SITE_URL } from "@/data/autor";

export async function generateStaticParams() {
  return listarCursos().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = getCurso(slug);
  if (!c) return {};
  const a = aulaGratis(c);
  return {
    title: { absolute: `Aula grátis: ${a.titulo}`.slice(0, 60) },
    description: `Primeira aula do curso ${c.titulo}. Leia o começo aqui e abra a aula inteira com uma conta de aluno grátis.`.slice(0, 155),
    alternates: { canonical: `${SITE_URL}/cursos/${c.slug}/aula-gratis` },
  };
}

/**
 * Aula grátis (ação ad-aula-gratis): o começo da 1ª aula fica público (leitura
 * e busca); a aula inteira abre no player depois de criar a conta de aluno.
 * As demais aulas continuam só para quem comprou.
 */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCurso(slug);
  if (!c) notFound();
  const a = aulaGratis(c);
  const html = DOMPurify.sanitize(a.conteudo, { ALLOWED_TAGS: TAGS_AULA, ALLOWED_ATTR: ["class"] });
  const { previa, restante } = dividirPrevia(html);
  return (
    <>
      <PageNavbar links={[{ href: `/cursos/${c.slug}`, label: "Sobre o curso" }]} cta={{ href: `/comprar/curso/${c.slug}`, label: "COMPRAR" }} narrow />
      <main id="main-content" className="max-w-[1000px] mx-auto px-4 sm:px-6 md:px-8 py-8 md:py-14" data-page-type="aula-gratis" data-cluster="cursos">
        <nav aria-label="Trilha" className="text-sm text-gray mb-6">
          <Link href="/cursos" className="no-underline text-gray hover:text-brand">Cursos</Link>
          <span className="text-gray/50 mx-2">/</span>
          <Link href={`/cursos/${c.slug}`} className="no-underline text-gray hover:text-brand">{c.titulo}</Link>
        </nav>
        <div className="grid md:grid-cols-[1fr_300px] gap-10 items-start">
          <article>
            <p className="text-xs font-bold tracking-[3px] text-brand uppercase mb-3">Aula grátis · {a.duracao}</p>
            <h1 className="font-heading text-3xl md:text-4xl font-bold leading-tight mb-6">{a.titulo}</h1>
            <div className="relative">
              <div className="aula-conteudo" dangerouslySetInnerHTML={{ __html: previa }} />
              {restante && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-surface-black"
                />
              )}
            </div>
            {restante && (
              <div className="mt-6">
                <FormAulaGratis slug={c.slug} curso={c.titulo} material={!!a.material} />
              </div>
            )}
            <section className="mt-10">
              <h2 className="font-heading text-2xl font-bold mb-3">O que vem nas próximas aulas</h2>
              <p className="text-gray mb-3">A aula 1 é grátis com a conta de aluno. As outras fazem parte do curso completo:</p>
              <ul className="list-disc pl-5 text-gray space-y-1">
                {c.modulos.map((m) => (
                  <li key={m.titulo}>{m.titulo}</li>
                ))}
              </ul>
            </section>
          </article>
          <aside className="md:sticky md:top-24">
            <CaixaPreco
              preco={c.preco}
              href={`/comprar/curso/${c.slug}`}
              botao="Liberar o curso completo"
              garantia={`Garantia de ${GARANTIA_CURSO_DIAS} dias com reembolso em um clique.`}
            />
          </aside>
        </div>
      </main>
      <PageFooter narrow />
    </>
  );
}
