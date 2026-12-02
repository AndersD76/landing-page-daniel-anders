/**
 * Avaliações reais de alunos: só quem concluiu todas as aulas avalia, e só
 * aparece na página do curso com autorização expressa do aluno (e sem ter
 * sido ocultada no painel). Nada de nota inventada nem agregada em schema.
 */
import { consultar, temBanco } from "@/lib/ops/sql";

export interface AvaliacaoPublica {
  nota: number;
  comentario: string | null;
  nome_publico: string;
  created_at: string;
}

export async function avaliacoesPublicas(slug: string): Promise<AvaliacaoPublica[]> {
  if (!temBanco()) return [];
  try {
    return await consultar<AvaliacaoPublica>(
      `SELECT nota, comentario, nome_publico, created_at FROM avaliacoes
        WHERE curso_slug = $1 AND autoriza_publicar AND NOT oculta ORDER BY created_at DESC LIMIT 6`,
      [slug]
    );
  } catch {
    return [];
  }
}

export async function concluiuCurso(userId: number, slug: string): Promise<boolean> {
  const [r] = await consultar<{ total: number; feitas: number }>(
    `SELECT (SELECT count(*)::int FROM ead_lessons l JOIN ead_modules m ON m.id = l.module_id JOIN ead_courses c ON c.id = m.course_id WHERE c.slug = $2) total,
            (SELECT count(*)::int FROM ead_progress pr JOIN ead_lessons l ON l.id = pr.lesson_id JOIN ead_modules m ON m.id = l.module_id
               JOIN ead_courses c ON c.id = m.course_id WHERE c.slug = $2 AND pr.user_id = $1 AND pr.completed) feitas`,
    [userId, slug]
  );
  return !!r && r.total > 0 && r.feitas >= r.total;
}
