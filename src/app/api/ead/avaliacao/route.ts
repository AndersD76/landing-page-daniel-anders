import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getEadUser } from "@/lib/ead/auth";
import { concluiuCurso } from "@/lib/cursos/avaliacoes";
import { executar } from "@/lib/ops/sql";
import { rateLimit, getClientIp } from "@/lib/security";

const corpo = z.object({
  cursoSlug: z.string().regex(/^[a-z0-9-]+$/).max(120),
  nota: z.number().int().min(1).max(5),
  comentario: z.string().trim().max(600).optional().nullable(),
  nomePublico: z.string().trim().min(2).max(60),
  autorizaPublicar: z.boolean(),
});

/** Avaliação de quem concluiu o curso. Publicação só com autorização do aluno. */
export async function POST(req: NextRequest) {
  if (!rateLimit(`avaliacao:${getClientIp(req)}`, 5, 60 * 60_000)) return NextResponse.json({ erro: "Aguarde alguns minutos." }, { status: 429 });
  const user = getEadUser(req);
  if (!user) return NextResponse.json({ erro: "Entre na sua conta." }, { status: 401 });
  const r = corpo.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ erro: "Confira a nota e o nome." }, { status: 400 });
  const d = r.data;
  if (!(await concluiuCurso(user.userId, d.cursoSlug))) return NextResponse.json({ erro: "A avaliação abre quando você concluir todas as aulas." }, { status: 403 });
  await executar(
    `INSERT INTO avaliacoes (curso_slug, ead_user_id, nota, comentario, nome_publico, autoriza_publicar)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (curso_slug, ead_user_id) DO UPDATE SET nota = EXCLUDED.nota, comentario = EXCLUDED.comentario,
       nome_publico = EXCLUDED.nome_publico, autoriza_publicar = EXCLUDED.autoriza_publicar`,
    [d.cursoSlug, user.userId, d.nota, d.comentario || null, d.nomePublico, d.autorizaPublicar]
  );
  return NextResponse.json({ ok: true });
}
