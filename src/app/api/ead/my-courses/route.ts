import { NextRequest, NextResponse } from "next/server";
import { matriculaValida } from "@/lib/ead/acesso";
import { db } from "@/lib/db";
import {
  eadCourses,
  eadEnrollments,
  eadModules,
  eadLessons,
  eadProgress,
} from "@/lib/db/ead-schema";
import { getEadUser } from "@/lib/ead/auth";
import { eq, and, sql } from "drizzle-orm";
import { consultar } from "@/lib/ops/sql";

/**
 * Cursos em que o aluno abriu a aula grátis e ainda não comprou. Lido por SQL
 * direto (a tabela nasce na migração de boot 2026-12-08); se ainda não existir,
 * a lista volta vazia e a página segue funcionando.
 */
async function aulasGratis(userId: number) {
  try {
    const linhas = await consultar<{ slug: string; titulo: string; concluida: boolean }>(
      `SELECT c.slug, c.titulo,
              EXISTS (
                SELECT 1 FROM ead_progress p
                 WHERE p.user_id = g.user_id AND p.completed = true
                   AND p.lesson_id = (
                     SELECT l.id FROM ead_lessons l
                       JOIN ead_modules m ON m.id = l.module_id
                      WHERE m.course_id = c.id
                      ORDER BY m.ordem, l.ordem LIMIT 1)
              ) AS concluida
         FROM ead_aula_gratis g
         JOIN ead_courses c ON c.id = g.course_id
        WHERE g.user_id = $1
          AND NOT EXISTS (
            SELECT 1 FROM ead_enrollments e
             WHERE e.user_id = g.user_id AND e.course_id = g.course_id
               AND e.revogada_em IS NULL
               AND (e.expira_em IS NULL OR e.expira_em > now()))
        ORDER BY g.aberta_em DESC`,
      [userId],
    );
    return linhas.map((l) => ({ slug: l.slug, titulo: l.titulo, concluida: Boolean(l.concluida) }));
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  try {
    const payload = getEadUser(req);
    if (!payload) {
      return NextResponse.json(
        { error: "Você precisa estar logado." },
        { status: 401 },
      );
    }

    const enrollments = await db
      .select({
        enrollmentId: eadEnrollments.id,
        enrolledAt: eadEnrollments.createdAt,
        pedidoId: eadEnrollments.pedidoId,
        courseId: eadCourses.id,
        slug: eadCourses.slug,
        titulo: eadCourses.titulo,
        subtitulo: eadCourses.subtitulo,
        imagem: eadCourses.imagem,
        cargaHoraria: eadCourses.cargaHoraria,
        totalLessons: sql<number>`(
          SELECT COUNT(*) FROM ead_lessons
          WHERE ead_lessons.module_id IN (
            SELECT id FROM ead_modules WHERE ead_modules.course_id = ${eadCourses.id}
          )
        )`.as("total_lessons"),
        completedLessons: sql<number>`(
          SELECT COUNT(*) FROM ead_progress
          WHERE ead_progress.user_id = ${payload.userId}
            AND ead_progress.completed = true
            AND ead_progress.lesson_id IN (
              SELECT id FROM ead_lessons
              WHERE ead_lessons.module_id IN (
                SELECT id FROM ead_modules WHERE ead_modules.course_id = ${eadCourses.id}
              )
            )
        )`.as("completed_lessons"),
      })
      .from(eadEnrollments)
      .innerJoin(eadCourses, eq(eadEnrollments.courseId, eadCourses.id))
      .where(and(eq(eadEnrollments.userId, payload.userId), matriculaValida()))
      .orderBy(eadEnrollments.createdAt);

    const courses = enrollments.map((e) => {
      const total = Number(e.totalLessons) || 0;
      const completed = Number(e.completedLessons) || 0;
      const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        enrollmentId: e.enrollmentId,
        enrolledAt: e.enrolledAt,
        courseId: e.courseId,
        slug: e.slug,
        titulo: e.titulo,
        subtitulo: e.subtitulo,
        imagem: e.imagem,
        cargaHoraria: e.cargaHoraria,
        totalLessons: total,
        completedLessons: completed,
        progress,
      };
    });

    const gratis = await aulasGratis(payload.userId);

    return NextResponse.json({ courses, gratis });
  } catch (err) {
    console.error("EAD my-courses error:", err);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 },
    );
  }
}
