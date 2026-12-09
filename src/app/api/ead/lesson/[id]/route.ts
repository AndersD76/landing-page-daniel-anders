import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { eadLessons, eadProgress } from "@/lib/db/ead-schema";
import { getEadUser } from "@/lib/ead/auth";
import { decidirAcesso, infoAula, podeAbrir, registrarAbertura, STATUS_ACESSO } from "@/lib/ead/aula-gratis";
import { eq, and } from "drizzle-orm";

/**
 * Conteúdo de uma aula. Abre com matrícula válida (curso pago) ou, para quem
 * tem conta de aluno, a aula grátis (1ª aula do curso). O resto responde 402
 * com o link de compra.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const payload = getEadUser(req);
    if (!payload) {
      return NextResponse.json(
        { error: "Você precisa estar logado para acessar as aulas." },
        { status: 401 },
      );
    }

    const { id } = await params;
    const lessonId = parseInt(id, 10);

    if (isNaN(lessonId)) {
      return NextResponse.json(
        { error: "ID da aula inválido." },
        { status: 400 },
      );
    }

    const info = await infoAula(lessonId, payload.userId);
    if (!info) {
      return NextResponse.json(
        { error: "Aula não encontrada." },
        { status: 404 },
      );
    }

    const acesso = decidirAcesso({ logado: true, matriculado: info.matriculado, aulaGratis: info.gratis });
    if (!podeAbrir(acesso)) {
      return NextResponse.json(
        { error: "Esta aula faz parte do curso completo.", comprar: `/comprar/curso/${info.cursoSlug}` },
        { status: STATUS_ACESSO[acesso] },
      );
    }
    if (acesso === "gratis") await registrarAbertura(payload.userId, info.courseId);

    const [lesson] = await db
      .select()
      .from(eadLessons)
      .where(eq(eadLessons.id, lessonId))
      .limit(1);

    if (!lesson) {
      return NextResponse.json(
        { error: "Aula não encontrada." },
        { status: 404 },
      );
    }

    // Verificar se já concluiu esta aula
    const [progress] = await db
      .select({ completed: eadProgress.completed })
      .from(eadProgress)
      .where(
        and(
          eq(eadProgress.userId, payload.userId),
          eq(eadProgress.lessonId, lessonId),
        ),
      )
      .limit(1);

    return NextResponse.json({
      lesson: {
        id: lesson.id,
        moduleId: lesson.moduleId,
        slug: lesson.slug,
        titulo: lesson.titulo,
        duracao: lesson.duracao,
        conteudo: lesson.conteudo,
        entregavelTitulo: lesson.entregavelTitulo,
        entregavelUrl: lesson.entregavelUrl,
        ordem: lesson.ordem,
      },
      completed: progress?.completed ?? false,
      acesso,
    });
  } catch (err) {
    console.error("EAD lesson error:", err);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 },
    );
  }
}
