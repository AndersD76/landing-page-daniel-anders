import type { Metadata } from "next";
import { PageNavbar } from "@/components/layout/PageNavbar";
import { PageFooter } from "@/components/layout/PageFooter";
import { StatusPedido } from "@/components/loja/StatusPedido";
import { DadosVendedor } from "@/components/loja/Blocos";

export const metadata: Metadata = { title: { absolute: "Seu pedido | AndersDev" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  return (
    <>
      <PageNavbar cta={null} narrow />
      <main id="main-content" className="max-w-[640px] mx-auto px-4 sm:px-6 py-10 md:py-16" data-page-type="pedido">
        <h1 className="font-heading text-2xl md:text-3xl font-bold mb-6">Seu pedido</h1>
        <StatusPedido id={Number(id)} token={t ?? ""} />
        <div className="mt-10">
          <DadosVendedor />
        </div>
      </main>
      <PageFooter narrow />
    </>
  );
}
