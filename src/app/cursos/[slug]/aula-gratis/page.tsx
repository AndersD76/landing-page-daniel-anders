import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DOMPurify from "isomorphic-dompurify";
import { PageNavbar } from "@/components/layout/PageNavbar";
import { PageFooter } from "@/components/layout/PageFooter";
import { CaixaPreco } from "@/components/loja/Blocos";
import { aulaGratis, getCurso, listarCursos } from "@/lib/cursos";
import { TAGS_AULA } from "@/lib/cursos/schema";
import { GARANTIA_CURSO_DIAS } from "@/lib/loja/catalogo";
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
    description: `Primeira aula do curso ${c.titulo}, liberada sem cadastro. Faça o exercício e decida se o curso é para você.`.slice(0, 155),
    alternates: { canonical: `${SITE_URL}/cursos/${c.slug}/aula-gratis` },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCurso(slug);
  if (!c) notFound();
  const a = aulaGratis(c);
  const html = DOMPurify.sanitize(a.conteudo, { ALLOWED_TAGS: TAGS_AULA, ALLOWED_ATTR: ["class"] });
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
            <div className="aula-conteudo" dangerouslySetInnerHTML={{ __html: html }} />
            {a.material && (
              <section className="glass-card mt-8">
                <h2 className="font-heading text-lg font-bold mb-2">Material de apoio: {a.material.titulo}</h2>
                <pre className="whitespace-pre-wrap text-sm text-gray">{a.material.conteudo}</pre>
              </section>
            )}
            <section className="mt-10">
              <h2 className="font-heading text-2xl font-bold mb-3">O que vem nas próximas aulas</h2>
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
