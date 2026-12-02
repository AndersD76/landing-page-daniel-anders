import type { Metadata } from "next";
import Link from "next/link";
import { PageNavbar } from "@/components/layout/PageNavbar";
import { PageFooter } from "@/components/layout/PageFooter";
import { DadosVendedor } from "@/components/loja/Blocos";
import { brl, pacotes, parcela } from "@/lib/loja/catalogo";
import { SITE_URL } from "@/data/autor";

export const metadata: Metadata = {
  title: { absolute: "Contratar site, loja, app ou sistema | AndersDev" },
  description: "Pacotes com escopo, prazo e preço fechados: landing page, site, loja virtual, app e sistema web. Pague no Pix ou em até 12x no cartão.",
  alternates: { canonical: `${SITE_URL}/contratar` },
};

export default function Page() {
  const lista = pacotes();
  return (
    <>
      <PageNavbar links={[{ href: "/quanto-custa", label: "Quanto custa" }, { href: "/cursos", label: "Cursos de IA" }]} />
      <main id="main-content" className="max-w-[1100px] mx-auto px-4 sm:px-6 md:px-8 py-10 md:py-16" data-page-type="loja" data-cluster="projetos">
        <span className="text-xs font-bold tracking-[4px] text-brand uppercase">Contratar</span>
        <h1 className="font-heading text-3xl md:text-5xl font-bold leading-tight mt-3 mb-4">Contrate seu site, loja, app ou sistema com preço fechado</h1>
        <p className="text-lg text-gray max-w-[780px] mb-10">
          Cada pacote tem o escopo escrito, o que fica de fora, o prazo e o preço. Você contrata aqui mesmo, paga no Pix ou em até
          12x no cartão, e o projeto começa pelo briefing. Precisa de algo maior? A{" "}
          <Link href="/calculadora-site" className="underline">calculadora</Link> mostra a faixa com integrações.
        </p>
        <ul className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {lista.map((p) => (
            <li key={p.slug} className="glass-card flex flex-col">
              <h2 className="font-heading text-xl font-bold text-foreground mb-2">
                <Link href={`/contratar/${p.slug}`} className="no-underline text-foreground hover:text-brand">
                  {p.nome}
                </Link>
              </h2>
              <p className="text-sm text-gray mb-3">{p.tipo.prazoTipico}</p>
              <ul className="text-sm text-gray list-disc pl-5 mb-4 flex-1">
                {p.tipo.oQueEntra.slice(0, 4).map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <p className="font-heading text-2xl font-bold text-foreground">{brl(p.preco)}</p>
              <p className="text-xs text-gray mb-4">Pix ou {parcela(p.preco)} no cartão</p>
              <Link href={`/contratar/${p.slug}`} className="text-center text-sm font-bold text-white bg-brand px-5 py-2.5 rounded-lg no-underline">
                Ver escopo e contratar
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-xs text-gray mt-8">
          Preço do pacote = piso da faixa da tabela pública de preços para o escopo descrito, sem integrações extras e com prazo padrão.
          Fonte: {lista[0]?.fonte}, atualizada em {lista[0]?.atualizadoEm}.
        </p>
        <div className="mt-6">
          <DadosVendedor />
        </div>
      </main>
      <PageFooter />
    </>
  );
}
