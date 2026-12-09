import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  eadCourses,
  eadModules,
  eadLessons,
} from "@/lib/db/ead-schema";
import { getEadUser } from "@/lib/ead/auth";
import { ofertaDoCurso } from "@/lib/ead/aula-gratis";
import { consultar } from "@/lib/ops/sql";
import { eq, sql } from "drizzle-orm";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;

    const [course] = await db
      .select()
      .from(eadCourses)
      .where(eq(eadCourses.slug, slug))
      .limit(1);

    if (!course || !course.ativo) {
      return NextResponse.json(
        { error: "Curso não encontrado." },
        { status: 404 },
      );
    }

    const modules = await db
      .select()
      .from(eadModules)
      .where(eq(eadModules.courseId, course.id))
      .orderBy(eadModules.ordem);

    const moduleIds = modules.map((m) => m.id);
    let allLessons: {
      id: number;
      moduleId: number;
      slug: string;
      titulo: string;
      duracao: string | null;
      ordem: number | null;
    }[] = [];

    if (moduleIds.length > 0) {
      allLessons = await db
        .select({
          id: eadLessons.id,
          moduleId: eadLessons.moduleId,
          slug: eadLessons.slug,
          titulo: eadLessons.titulo,
          duracao: eadLessons.duracao,
          ordem: eadLessons.ordem,
        })
        .from(eadLessons)
        .where(
          moduleIds.length === 1
            ? eq(eadLessons.moduleId, moduleIds[0])
            : sql`${eadLessons.moduleId} IN (${sql.join(
                moduleIds.map((id) => sql`${id}`),
                sql`, `,
              )})`,
        )
        .orderBy(eadLessons.ordem);
    }

    const modulesWithLessons = modules.map((mod) => ({
      ...mod,
      lessons: allLessons.filter((l) => l.moduleId === mod.id),
    }));

    // Aula grátis = 1ª aula do 1º módulo (a mesma regra das rotas de aula).
    const primeiroModulo = modulesWithLessons[0];
    const aulaGratisId = primeiroModulo?.lessons[0]?.id ?? null;

    // Estado do aluno (só com sessão): matrícula e aulas concluídas.
    const payload = getEadUser(req);
    let acesso: { logado: boolean; matriculado: boolean; concluidas: number[] } = { logado: false, matriculado: false, concluidas: [] };
    if (payload) {
      const [estado] = await consultar<{ matriculado: boolean; concluidas: number[] | null }>(
        `SELECT EXISTS (SELECT 1 FROM ead_enrollments e WHERE e.user_id = $1 AND e.course_id = $2
                  AND e.revogada_em IS NULL AND (e.expira_em IS NULL OR e.expira_em > now())) AS matriculado,
                (SELECT array_agg(p.lesson_id) FROM ead_progress p JOIN ead_lessons l ON l.id = p.lesson_id
                   JOIN ead_modules m ON m.id = l.module_id
                 WHERE p.user_id = $1 AND p.completed AND m.course_id = $2) AS concluidas`,
        [payload.userId, course.id],
      );
      acesso = { logado: true, matriculado: !!estado?.matriculado, concluidas: (estado?.concluidas ?? []).map(Number) };
    }

    return NextResponse.json({
      course: {
        id: course.id,
        slug: course.slug,
        titulo: course.titulo,
        subtitulo: course.subtitulo,
        descricao: course.descricao,
        cargaHoraria: course.cargaHoraria,
        preco: course.preco,
        imagem: course.imagem,
        publico: course.publico,
        prerequisito: course.prerequisito,
        objetivo: course.objetivo,
      },
      modules: modulesWithLessons,
      aulaGratisId,
      oferta: ofertaDoCurso(course.slug),
      acesso,
    });
  } catch (err) {
    console.error("EAD course detail error:", err);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 },
    );
  }
}
