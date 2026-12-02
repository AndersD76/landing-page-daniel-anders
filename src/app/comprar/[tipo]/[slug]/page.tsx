import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageNavbar } from "@/components/layout/PageNavbar";
import { PageFooter } from "@/components/layout/PageFooter";
import { Checkout } from "@/components/loja/Checkout";
import { DadosVendedor } from "@/components/loja/Blocos";
import { brl, getPacote, produto } from "@/lib/loja/catalogo";
import { termosCurso, termosProjeto } from "@/lib/loja/termos";
import { asaasConfigurado } from "@/lib/loja/asaas";

export const metadata: Metadata = { title: { absolute: "Pagamento | AndersDev" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ tipo: string; slug: string }> }) {
  const { tipo, slug } = await params;
  const p = produto(tipo, slug);
  if (!p) notFound();
  const pac = tipo === "projeto" ? getPacote(slug) : undefined;
  const termos = tipo === "curso" || !pac ? termosCurso() : termosProjeto(pac.tipo.oQueEntra, pac.tipo.oQueNaoEntra, pac.tipo.prazoTipico);
  return (
    <>
      <PageNavbar links={[{ href: p.href, label: "Voltar" }]} cta={null} narrow />
      <main
        id="main-content"
        className="max-w-[720px] mx-auto px-4 sm:px-6 py-8 md:py-14"
        data-page-type="checkout"
        data-cluster={tipo === "curso" ? "cursos" : "projetos"}
      >
        <p className="text-xs font-bold tracking-[3px] text-brand uppercase mb-2">Pagamento seguro</p>
        <h1 className="font-heading text-2xl md:text-3xl font-bold mb-1">{p.nome}</h1>
        <p className="text-gray mb-6">
          {brl(p.preco)} — {p.resumo}{" "}
          <Link href={p.href} className="underline">
            ver detalhes
          </Link>
        </p>
        {asaasConfigurado() ? (
          <Checkout tipo={p.tipo} slug={p.slug} preco={p.preco} termos={termos} />
        ) : (
          <p className="glass-card text-gray">As vendas abrem em instantes. Volte em alguns minutos.</p>
        )}
        <div className="mt-8">
          <DadosVendedor />
        </div>
      </main>
      <PageFooter narrow />
    </>
  );
}
