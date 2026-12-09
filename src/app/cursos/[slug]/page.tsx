import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageNavbar } from "@/components/layout/PageNavbar";
import { PageFooter } from "@/components/layout/PageFooter";
import { GuardarIndicacao } from "@/components/loja/GuardarIndicacao";
import { CaixaPreco, DadosVendedor, ListaChecks } from "@/components/loja/Blocos";
import { aulaGratis, getCurso, listarCursos, totalAulas } from "@/lib/cursos";
import { brl, GARANTIA_CURSO_DIAS } from "@/lib/loja/catalogo";
import { AUTOR, ORGANIZACAO, SITE_URL } from "@/data/autor";
import { avaliacoesPublicas } from "@/lib/cursos/avaliacoes";
import { paginasNoAr } from "@/lib/conteudo";

/** Avaliações novas aparecem sem novo deploy. */
export const revalidate = 3600;

export async function generateStaticParams() {
  return listarCursos().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = getCurso(slug);
  if (!c) return {};
  const titulo = `${c.titulo}`.slice(0, 48);
  return {
    title: { absolute: `${titulo} | Curso AndersDev`.slice(0, 60) },
    description: `${c.subtitulo} ${c.cargaHoraria}, 1ª aula grátis e garantia de ${GARANTIA_CURSO_DIAS} dias.`.slice(0, 155),
    alternates: { canonical: `${SITE_URL}/cursos/${c.slug}` },
    openGraph: { title: c.titulo, description: c.subtitulo, images: [{ url: `/og?t=${encodeURIComponent(c.titulo)}&k=Curso`, width: 1200, height: 630 }] },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCurso(slug);
  if (!c) notFound();
  const gratis = aulaGratis(c);
  const avaliacoes = await avaliacoesPublicas(c.slug);
  const comprar = `/comprar/curso/${c.slug}`;
  // Guias no ar que apontam para este curso (campo `curso` do conteúdo).
  const guias = paginasNoAr().filter((g) => g.curso === c.slug);
  const url = `${SITE_URL}/cursos/${c.slug}`;
  const garantia = `Garantia de ${GARANTIA_CURSO_DIAS} dias: se não servir, você pede o reembolso em "Meus cursos" com um clique e o valor volta pelo mesmo meio de pagamento.`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Course",
      name: c.titulo,
      description: c.descricao,
      url,
      inLanguage: "pt-BR",
      educationalLevel: c.nivel,
      timeRequired: `PT${c.cargaHoraria.replace("h", "H")}`,
      provider: { "@type": "Organization", name: ORGANIZACAO.nome, url: SITE_URL },
      offers: { "@type": "Offer", price: c.preco.toFixed(2), priceCurrency: "BRL", availability: "https://schema.org/InStock", url, category: "Paid" },
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: `PT${c.cargaHoraria.replace("h", "H")}` },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: c.faq.map((f) => ({ "@type": "Question", name: f.pergunta, acceptedAnswer: { "@type": "Answer", text: f.resposta } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Cursos", item: `${SITE_URL}/cursos` },
        { "@type": "ListItem", position: 3, name: c.titulo, item: url },
      ],
    },
  ];

  return (
    <>
      {jsonLd.map((j, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j) }} />
      ))}
      <PageNavbar links={[{ href: "/cursos", label: "Todos os cursos" }]} cta={{ href: comprar, label: "COMPRAR" }} narrow />
      <main id="main-content" className="max-w-[1000px] mx-auto px-4 sm:px-6 md:px-8 py-8 md:py-14" data-page-type="curso" data-cluster="cursos" data-consulta={c.titulo.toLowerCase()}>
        <nav aria-label="Trilha" className="text-sm text-gray mb-6">
          <Link href="/cursos" className="no-underline text-gray hover:text-brand">Cursos</Link>
          <span className="text-gray/50 mx-2">/</span>
          <span className="text-foreground">{c.titulo}</span>
        </nav>

        <div className="grid md:grid-cols-[1fr_320px] gap-10 items-start">
          <div>
            <p className="text-xs font-bold tracking-[3px] text-brand uppercase mb-3">
              Curso online · {c.cargaHoraria} · {totalAulas(c)} aulas · {c.nivel}
            </p>
            <h1 className="font-heading text-3xl md:text-5xl font-bold leading-tight mb-4">{c.titulo}</h1>
            <p className="text-xl text-foreground/90 mb-4">{c.subtitulo}</p>
            <p className="text-gray leading-relaxed mb-6">{c.descricao}</p>
            <div className="mb-10">
              <Link href={`/cursos/${c.slug}/aula-gratis`} className="inline-block text-sm font-bold text-foreground border border-white/20 px-5 py-2.5 rounded-lg no-underline">
                Fazer a 1ª aula grátis: {gratis.titulo}
              </Link>
              <p className="text-xs text-gray mt-2">Com uma conta de aluno grátis, sem cartão. A mesma conta serve para comprar depois.</p>
            </div>

            <section className="mb-10">
              <h2 className="font-heading text-2xl font-bold mb-4">Ao final, você consegue</h2>
              <ListaChecks itens={c.resultados} />
            </section>

            <section className="mb-10 grid sm:grid-cols-2 gap-6">
              <div>
                <h2 className="font-heading text-xl font-bold mb-3">Para quem é</h2>
                <ListaChecks itens={c.paraQuem} />
              </div>
              <div>
                <h2 className="font-heading text-xl font-bold mb-3">Para quem não é</h2>
                <ul className="list-disc pl-5 space-y-2 text-gray">
                  {c.naoEParaQuem.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="mb-10">
              <h2 className="font-heading text-2xl font-bold mb-4">O que tem dentro</h2>
              <ol className="space-y-4">
                {c.modulos.map((m, i) => (
                  <li key={m.titulo} className="glass-card">
                    <p className="font-bold text-foreground">
                      Módulo {i + 1}: {m.titulo}
                    </p>
                    <p className="text-sm text-gray mb-2">{m.descricao}</p>
                    <ul className="text-sm text-gray space-y-1">
                      {m.aulas.map((a, j) => (
                        <li key={a.slug}>
                          {i === 0 && j === 0 ? "▶ " : "· "}
                          {a.titulo} <span className="text-gray/70">({a.duracao}{a.material ? " + material" : ""})</span>
                          {i === 0 && j === 0 && (
                            <Link href={`/cursos/${c.slug}/aula-gratis`} className="ml-2 text-brand underline">grátis</Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
              <p className="text-sm text-gray mt-3">Quiz em cada módulo e prova final. Certificado digital com código de verificação ao atingir 70%.</p>
            </section>

            <section className="mb-10">
              <h2 className="font-heading text-xl font-bold mb-3">Ferramentas usadas</h2>
              <p className="text-gray">{c.ferramentas.join(", ")}. Há opções com plano gratuito para acompanhar o curso.</p>
            </section>

            {avaliacoes.length > 0 && (
              <section className="mb-10">
                <h2 className="font-heading text-2xl font-bold mb-4">O que dizem os alunos</h2>
                <ul className="space-y-3">
                  {avaliacoes.map((a) => (
                    <li key={a.nome_publico + a.created_at} className="glass-card text-sm">
                      <p className="text-foreground font-bold">{a.nota} de 5 · {a.nome_publico}</p>
                      {a.comentario && <p className="text-gray mt-1">{a.comentario}</p>}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-gray mt-2">Avaliações de alunos que concluíram o curso, publicadas com autorização.</p>
              </section>
            )}

            {guias.length > 0 && (
              <section className="mb-10">
                <h2 className="font-heading text-xl font-bold mb-3">Guias gratuitos sobre o tema</h2>
                <ul className="space-y-2">
                  {guias.map((g) => (
                    <li key={g.url}>
                      <Link href={g.url} className="text-brand underline">
                        {g.h1}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mb-10">
              <h2 className="font-heading text-2xl font-bold mb-5">Perguntas frequentes</h2>
              {c.faq.map((f) => (
                <div key={f.pergunta} className="mb-5">
                  <h3 className="font-bold text-foreground mb-1">{f.pergunta}</h3>
                  <p className="text-gray leading-relaxed">{f.resposta}</p>
                </div>
              ))}
            </section>

            <section className="glass-card mb-10 text-sm text-gray">
              <p>
                <strong className="text-foreground">Quem ensina:</strong> {AUTOR.nome}, {AUTOR.cargo.toLowerCase()}. {AUTOR.resumo}{" "}
                <Link href="/sobre/daniel-anders" className="text-brand underline">Sobre o autor</Link>.
              </p>
            </section>
            <DadosVendedor />
          </div>

          <aside className="md:sticky md:top-24">
            <CaixaPreco preco={c.preco} href={comprar} botao="Comprar o curso" garantia={garantia} nota={`Acesso por 12 meses. ${brl(c.preco)} uma vez, sem mensalidade.`} />
          </aside>
        </div>
      </main>
      <div className="md:hidden fixed bottom-0 inset-x-0 z-[600] bg-surface-black/95 border-t border-white/10 px-3 py-2 flex items-center gap-3" data-barra-isca>
        <p className="flex-1 text-xs text-gray-200">{brl(c.preco)} · garantia de {GARANTIA_CURSO_DIAS} dias</p>
        <Link href={comprar} className="text-xs font-bold text-white bg-brand px-4 py-2 rounded-full no-underline" data-track="cta_produto_clicado">
          Comprar
        </Link>
      </div>
      <GuardarIndicacao />
      <PageFooter narrow />
    </>
  );
}
