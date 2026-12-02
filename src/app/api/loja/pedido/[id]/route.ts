import { NextRequest, NextResponse } from "next/server";
import { linkIndicacao, sincronizarPedido, tokenValido } from "@/lib/loja/pedidos";
import { obterPix } from "@/lib/loja/asaas";
import { rateLimit, getClientIp } from "@/lib/security";
import { createToken, setEadCookie } from "@/lib/ead/auth";

/**
 * Status do pedido para a página /pedido/<id> (consulta a cada poucos
 * segundos). Confere no Asaas; pago → entrega e, se for curso, já deixa o
 * aluno logado. Sem dado pessoal na resposta.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pid = Number(id);
  const t = req.nextUrl.searchParams.get("t") ?? "";
  if (!Number.isInteger(pid) || !tokenValido(pid, t)) return NextResponse.json({ erro: "Pedido não encontrado." }, { status: 404 });
  if (!rateLimit(`pedido:${getClientIp(req)}`, 120, 60_000)) return NextResponse.json({ erro: "Aguarde." }, { status: 429 });

  const p = await sincronizarPedido(pid);
  if (!p) return NextResponse.json({ erro: "Pedido não encontrado." }, { status: 404 });

  let pix: { imagem: string; copiaECola: string } | null = null;
  if (p.status === "pendente" && p.metodo === "PIX" && p.asaas_payment_id && req.nextUrl.searchParams.get("pix") === "1") {
    const q = await obterPix(p.asaas_payment_id).catch(() => null);
    if (q) pix = { imagem: q.encodedImage, copiaECola: q.payload };
  }
  const res = NextResponse.json({
    status: p.status,
    tipo: p.tipo,
    item: p.item_nome,
    slug: p.item_slug,
    valor: Number(p.valor),
    metodo: p.metodo,
    parcelas: p.parcelas,
    faturaUrl: p.status === "pendente" ? p.asaas_invoice_url : null,
    pix,
    indicacao: p.status === "pago" && p.tipo === "curso" ? linkIndicacao(p.id) : null,
  });
  if (p.status === "pago" && p.tipo === "curso" && p.ead_user_id) {
    setEadCookie(res as unknown as Parameters<typeof setEadCookie>[0], createToken(p.ead_user_id, p.cliente_email));
  }
  return res;
}
