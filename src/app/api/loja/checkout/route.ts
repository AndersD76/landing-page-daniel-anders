import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, getClientIp } from "@/lib/security";
import { criarPedido, ErroCheckout } from "@/lib/loja/pedidos";

const corpo = z.object({
  tipo: z.enum(["curso", "projeto"]),
  slug: z.string().regex(/^[a-z0-9-]+$/).max(120),
  nome: z.string().trim().min(3).max(120),
  email: z.string().trim().email().max(255),
  doc: z.string().min(11).max(20),
  telefone: z.string().max(30).optional().nullable(),
  metodo: z.enum(["PIX", "CREDIT_CARD"]),
  parcelas: z.number().int().min(1).max(12),
  senha: z.string().max(200).optional().nullable(),
  aceiteTermos: z.literal(true),
  canal: z.string().max(20).optional().nullable(),
  atribuicao: z.unknown().optional(),
  website: z.string().max(0).optional(),
  indicacao: z.string().max(40).optional().nullable(),
});

export async function POST(req: NextRequest) {
  if (!rateLimit(`checkout:${getClientIp(req)}`, 8, 10 * 60_000)) {
    return NextResponse.json({ erro: "Muitas tentativas. Aguarde alguns minutos." }, { status: 429 });
  }
  const r = corpo.safeParse(await req.json().catch(() => null));
  if (!r.success) {
    const campo = String(r.error.issues[0]?.path[0] ?? "");
    const msg: Record<string, string> = {
      nome: "Informe seu nome completo.",
      email: "Informe um e-mail válido.",
      doc: "Informe um CPF ou CNPJ válido.",
      aceiteTermos: "É preciso aceitar os termos da compra.",
    };
    return NextResponse.json({ erro: msg[campo] ?? "Confira os dados do formulário." }, { status: 400 });
  }
  try {
    const p = await criarPedido(r.data);
    return NextResponse.json({ ok: true, ...p });
  } catch (e) {
    if (e instanceof ErroCheckout) return NextResponse.json({ erro: e.message }, { status: 422 });
    console.error("[checkout]", e instanceof Error ? e.message : e);
    return NextResponse.json({ erro: "Não consegui concluir agora. Tente de novo em instantes." }, { status: 500 });
  }
}
