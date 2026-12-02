import { NextRequest, NextResponse } from "next/server";
import { getEadUser } from "@/lib/ead/auth";
import { reembolsarCurso, reembolsarProjeto } from "@/lib/loja/pedidos";
import { rateLimit, getClientIp } from "@/lib/security";

/** Garantia de 7 dias: pedido pelo próprio aluno, em "Meus cursos". */
export async function POST(req: NextRequest) {
  if (!rateLimit(`reembolso:${getClientIp(req)}`, 5, 60 * 60_000)) return NextResponse.json({ erro: "Aguarde alguns minutos." }, { status: 429 });
  const { pedidoId, token } = (await req.json().catch(() => ({}))) as { pedidoId?: number; token?: string };
  if (!Number.isInteger(pedidoId)) return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  let r: { ok: boolean; motivo?: string };
  if (token) r = await reembolsarProjeto(pedidoId!, token);
  else {
    const user = getEadUser(req);
    if (!user) return NextResponse.json({ erro: "Entre na sua conta para pedir o reembolso." }, { status: 401 });
    r = await reembolsarCurso(pedidoId!, user.userId);
  }
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ erro: r.motivo }, { status: 422 });
}
