import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageNavbar } from "@/components/layout/PageNavbar";
import { PageFooter } from "@/components/layout/PageFooter";
import { CaixaPreco, DadosVendedor, ListaChecks } from "@/components/loja/Blocos";
import { getPacote, pacotes } from "@/lib/loja/catalogo";
import { AUTOR, ORGANIZACAO, SITE_URL } from "@/data/autor";

export async function generateStaticParams() {
  return pacotes().map((p) => ({ pacote: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ pacote: string }> }): Promise<Metadata> {
  const { pacote } = await params;
  const p = getPacote(pacote);
  if (!p) return {};
  return {
    title: { absolute: `Contratar ${p.nome.toLowerCase()} com preço fechado`.slice(0, 60) },
    description: `${p.nome}: escopo, prazo e preço fechados. ${p.tipo.prazoTipico} Pague no Pix ou em até 12x no cartão.`.slice(0, 155),
    alternates: { canonical: `${SITE_URL}/contratar/${p.slug}` },
  };
}

export default async function Page({ params }: { params: Promise<{ pacote: string }> }) {
  const { pacote } = await params;
  const p = getPacote(pacote);
  if (!p) notFound();
  const url = `${SITE_URL}/contratar/${p.slug}`;
  const comprar = `/comprar/projeto/${p.slug}`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: `${p.nome} — pacote essencial`,
      description: p.tipo.intro[0],
      url,
      provider: { "@type": "Organization", name: ORGANIZACAO.nome, url: SITE_URL },
      areaServed: "BR",
      offers: { "@type": "Offer", price: p.preco.toFixed(2), priceCurrency: "BRL", url },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: p.tipo.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Contratar", item: `${SITE_URL}/contratar` },
        { "@type": "ListItem", position: 3, name: p.nome, item: url },
      ],
    },
  ];
  return (
    <>
      {jsonLd.map((j, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j) }} />
      ))}
      <PageNavbar links={[{ href: "/contratar", label: "Todos os pacotes" }]} cta={{ href: comprar, label: "CONTRATAR" }} narrow />
      <main id="main-content" className="max-w-[1000px] mx-auto px-4 sm:px-6 md:px-8 py-8 md:py-14" data-page-type="pacote" data-cluster="custo-projeto">
        <nav aria-label="Trilha" className="text-sm text-gray mb-6">
          <Link href="/contratar" className="no-underline text-gray hover:text-brand">Contratar</Link>
          <span className="text-gray/50 mx-2">/</span>
          <span className="text-foreground">{p.nome}</span>
        </nav>
        <div className="grid md:grid-cols-[1fr_320px] gap-10 items-start">
          <div>
            <p className="text-xs font-bold tracking-[3px] text-brand uppercase mb-3">Pacote essencial · preço fechado</p>
            <h1 className="font-heading text-3xl md:text-5xl font-bold leading-tight mb-4">Contrate {p.nome.toLowerCase()} com escopo e preço fechados</h1>
            {p.tipo.intro.map((t) => (
              <p key={t} className="text-gray leading-relaxed mb-4">{t}</p>
            ))}
            <section className="my-10">
              <h2 className="font-heading text-2xl font-bold mb-4">O que está incluído</h2>
              <ListaChecks itens={p.tipo.oQueEntra} />
            </section>
            <section className="mb-10">
              <h2 className="font-heading text-xl font-bold mb-3">O que não está incluído</h2>
              <ul className="list-disc pl-5 space-y-1 text-gray">
                {p.tipo.oQueNaoEntra.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <p className="text-sm text-gray mt-3">
                Precisa de algo da lista acima? Monte o escopo completo na <Link href={p.tipo.variante === "site" ? "/calculadora-site" : "/calculadora-app"} className="underline">calculadora</Link>.
              </p>
            </section>
            <section className="mb-10">
              <h2 className="font-heading text-2xl font-bold mb-4">Como funciona depois da compra</h2>
              <ol className="list-decimal pl-5 space-y-2 text-gray">
                <li>Você paga no Pix ou no cartão, e a confirmação chega na hora.</li>
                <li>Responde o briefing (10 perguntas) e envia textos, fotos e acessos.</li>
                <li>O projeto é feito dentro do escopo acima, com entregas para você acompanhar. Prazo de referência: {p.tipo.prazoTipico}</li>
                <li>Publicação no seu domínio, com código e acessos no seu nome, e 30 dias de correções.</li>
              </ol>
            </section>
            <section className="mb-10 grid sm:grid-cols-2 gap-6">
              <div className="glass-card">
                <h2 className="font-bold text-foreground mb-2">Quando vale</h2>
                <p className="text-sm text-gray">{p.tipo.quandoVale}</p>
              </div>
              <div className="glass-card">
                <h2 className="font-bold text-foreground mb-2">Quando não vale</h2>
                <p className="text-sm text-gray">{p.tipo.quandoNaoVale}</p>
              </div>
            </section>
            <section className="mb-10">
              <h2 className="font-heading text-2xl font-bold mb-5">Perguntas frequentes</h2>
              {p.tipo.faqs.map((f) => (
                <div key={f.q} className="mb-5">
                  <h3 className="font-bold text-foreground mb-1">{f.q}</h3>
                  <p className="text-gray leading-relaxed">{f.a}</p>
                </div>
              ))}
            </section>
            <section className="glass-card mb-10 text-sm text-gray">
              <p>
                <strong className="text-foreground">Quem faz:</strong> {AUTOR.nome}, {AUTOR.cargo.toLowerCase()}. {AUTOR.resumo}
              </p>
            </section>
            <DadosVendedor />
          </div>
          <aside className="md:sticky md:top-24">
            <CaixaPreco
              preco={p.preco}
              href={comprar}
              botao="Contratar agora"
              garantia="Desistiu em até 7 dias da contratação? Devolução integral (CDC, art. 49)."
              nota={`Faixa completa deste tipo de projeto: ${p.faixa}. O pacote é o escopo essencial descrito ao lado.`}
            />
          </aside>
        </div>
      </main>
      <PageFooter narrow />
    </>
  );
}
