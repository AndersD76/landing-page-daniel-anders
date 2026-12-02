/**
 * Cursos pagos: leitura dos JSON (página de venda, servidor) e carga nas
 * tabelas ead_* (aulas, quiz) feita no boot.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cursoSchema, type Curso } from "./schema";

const DIR = join(process.cwd(), "src/data/cursos");

let cache: Curso[] | null = null;

export function listarCursos(): Curso[] {
  if (cache) return cache;
  const out: Curso[] = [];
  if (existsSync(DIR)) {
    for (const f of readdirSync(DIR).filter((x) => x.endsWith(".json")).sort()) {
      const r = cursoSchema.safeParse(JSON.parse(readFileSync(join(DIR, f), "utf8")));
      if (r.success) out.push(r.data);
      else console.error(`[cursos] ${f} fora do formato: ${r.error.issues[0]?.message}`);
    }
  }
  // Ordem da vitrine: do mais barato (porta de entrada) ao mais completo.
  cache = out.sort((a, b) => a.preco - b.preco);
  return cache;
}

export function getCurso(slug: string): Curso | undefined {
  return listarCursos().find((c) => c.slug === slug);
}

export function totalAulas(c: Curso): number {
  return c.modulos.reduce((n, m) => n + m.aulas.length, 0);
}

export function aulaGratis(c: Curso) {
  return c.modulos[0].aulas[0];
}

/** Carga idempotente do conteúdo no banco (não apaga progresso nem matrícula). */
export async function carregarCursosNoBanco(executar: (t: string, p?: unknown[]) => Promise<unknown>, consultar: <T>(t: string, p?: unknown[]) => Promise<T[]>) {
  let n = 0;
  for (const [ordem, c] of listarCursos().entries()) {
    const [curso] = await consultar<{ id: number }>(
      `INSERT INTO ead_courses (slug, titulo, subtitulo, descricao, carga_horaria, preco, publico, prerequisito, objetivo, ativo, ordem)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true,$10)
       ON CONFLICT (slug) DO UPDATE SET titulo = EXCLUDED.titulo, subtitulo = EXCLUDED.subtitulo, descricao = EXCLUDED.descricao,
         carga_horaria = EXCLUDED.carga_horaria, preco = EXCLUDED.preco, publico = EXCLUDED.publico, prerequisito = EXCLUDED.prerequisito,
         objetivo = EXCLUDED.objetivo, ativo = true, ordem = EXCLUDED.ordem
       RETURNING id`,
      [c.slug, c.titulo, c.subtitulo, c.descricao, c.cargaHoraria, c.preco, c.publico, c.prerequisito, c.objetivo, ordem]
    );
    for (const [mi, m] of c.modulos.entries()) {
      const [mod] = await consultar<{ id: number }>(
        `INSERT INTO ead_modules (course_id, titulo, descricao, ordem) VALUES ($1,$2,$3,$4)
         ON CONFLICT (course_id, ordem) DO UPDATE SET titulo = EXCLUDED.titulo, descricao = EXCLUDED.descricao RETURNING id`,
        [curso.id, m.titulo, m.descricao, mi + 1]
      );
      for (const [ai, a] of m.aulas.entries()) {
        await executar(
          `INSERT INTO ead_lessons (module_id, slug, titulo, duracao, conteudo, entregavel_titulo, entregavel_url, ordem)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (module_id, slug) DO UPDATE SET titulo = EXCLUDED.titulo, duracao = EXCLUDED.duracao, conteudo = EXCLUDED.conteudo,
             entregavel_titulo = EXCLUDED.entregavel_titulo, entregavel_url = EXCLUDED.entregavel_url, ordem = EXCLUDED.ordem`,
          [
            mod.id,
            a.slug,
            a.titulo,
            a.duracao,
            a.conteudo + (a.material ? `<h3>Material de apoio: ${a.material.titulo}</h3><pre>${a.material.conteudo.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>` : ""),
            a.material?.titulo ?? null,
            null,
            ai + 1,
          ]
        );
        n++;
      }
      // Quiz do módulo: recriado a cada carga (tentativas guardam só a nota).
      await executar(`DELETE FROM ead_quiz_questions WHERE module_id = $1`, [mod.id]);
      for (const q of m.quiz)
        await executar(
          `INSERT INTO ead_quiz_questions (module_id, course_id, pergunta, alternativas, resposta_correta, explicacao, is_final) VALUES ($1,$2,$3,$4,$5,$6,false)`,
          [mod.id, curso.id, q.pergunta, JSON.stringify(q.alternativas), q.correta, q.explicacao]
        );
    }
    await executar(`DELETE FROM ead_quiz_questions WHERE course_id = $1 AND is_final`, [curso.id]);
    for (const q of c.quizFinal)
      await executar(
        `INSERT INTO ead_quiz_questions (module_id, course_id, pergunta, alternativas, resposta_correta, explicacao, is_final) VALUES (NULL,$1,$2,$3,$4,$5,true)`,
        [curso.id, q.pergunta, JSON.stringify(q.alternativas), q.correta, q.explicacao]
      );
  }
  return n;
}
