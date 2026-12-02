import { NextRequest, NextResponse } from "next/server";
import { cronAutorizado } from "@/lib/ops/cron-auth";
import { rodarSequencias } from "@/lib/ops/sequencias";

/** Reserva do agendador interno: mesma rodada, chamada de fora com CRON_SECRET. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!cronAutorizado(req)) return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  return NextResponse.json({ ok: true, ...(await rodarSequencias()) });
}
