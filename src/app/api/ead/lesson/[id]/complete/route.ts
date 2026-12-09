import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { eadProgress } from "@/lib/db/ead-schema";
import { getEadUser } from "@/lib/ead/auth";
import { verifyCsrf } from "@/lib/ead/csrf";
import { decidirAcesso, infoAula, podeAbrir, registrarAbertura, registrarEvento, STATUS_ACESSO } from "@/lib/ead/aula-gratis";
import { eq, and } from "drizzle-orm";

/**
 * Marca a aula como concluída. Vale para aula de curso com matrícula e para a
 * aula grátis de quem tem conta de aluno — é essa conclusão que o painel conta
 * como "usou" (ead_progress).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const csrfError = verifyCsrf(req);
    if (csrfError) return csrfError;

    const payload = getEadUser(req);
    if (!payload) {
      return NextResponse.json(
        { error: "Você precisa estar logado." },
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

    // Verificar se já completou
    const [existing] = await db
      .select({ id: eadProgress.id })
      .from(eadProgress)
      .where(
        and(
          eq(eadProgress.userId, payload.userId),
          eq(eadProgress.lessonId, lessonId),
        ),
      )
      .limit(1);

    if (existing) {
      return NextResponse.json({
        success: true,
        message: "Aula já marcada como concluída.",
      });
    }

    await db.insert(eadProgress).values({
      userId: payload.userId,
      lessonId,
      completed: true,
      completedAt: new Date(),
    });

    if (acesso === "gratis") {
      // A linha de abertura garante o e-mail de 24 h mesmo se a aula foi aberta antes da migração.
      await registrarAbertura(payload.userId, info.courseId);
      await registrarEvento("aula_gratis_concluida", info.cursoSlug);
    }

    return NextResponse.json({
      success: true,
      message: "Aula concluída com sucesso!",
    });
  } catch (err) {
    console.error("EAD lesson complete error:", err);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 },
    );
  }
}
