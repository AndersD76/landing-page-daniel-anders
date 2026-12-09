/**
 * Aula grátis com conta de aluno (ação de crescimento ad-aula-gratis, 08/12/2026).
 *
 * Regras:
 *   1. A 1ª aula do 1º módulo de cada curso abre para quem tem conta de aluno,
 *      sem matrícula. As outras aulas continuam só para matrícula paga
 *      (`decidirAcesso`, aplicado nas rotas /api/ead/lesson/*).
 *   2. Nada aqui cria matrícula: matrícula continua querendo dizer acesso pago
 *      (o checkout e o painel do Prospecta dependem disso).
 *   3. No fim da aula grátis aparece a oferta do curso completo com o checkout
 *      (`ofertaDoCurso`, servida por /api/ead/courses/[slug]).
 *   4. 24 h depois de concluir a aula grátis, se a pessoa não comprou o curso e
 *      marcou o consentimento no cadastro, sai UM e-mail com descadastro em 1
 *      clique (`rodadaAulaGratis`, na rodada de hora em hora).
 *
 * Medição (Prospecta): cadastro = linha em ead_users; usou = 1ª aula concluída
 * (ead_progress); pagou = pedido pago no Asaas (adev-pedido-<n>, sem mudança).
 */

import { consultar as consultarPadrao, executar as executarPadrao } from "@/lib/ops/sql";
import { aulaGratis, getCurso, totalAulas } from "@/lib/cursos/index";
import type { Curso } from "@/lib/cursos/schema";
import { brl, GARANTIA_CURSO_DIAS, parcela } from "@/lib/loja/catalogo";
import { enviarEmailComDescadastro, SITE } from "@/lib/email-crescimento";
import { escapeHtml } from "@/lib/security";

/* ------------------------------------------------------------ acesso */

export type Acesso = "liberada" | "gratis" | "login" | "bloqueada";

/** Quem pode abrir uma aula. Matrícula vale mais que a regra da aula grátis. */
export function decidirAcesso(a: { logado: boolean; matriculado: boolean; aulaGratis: boolean }): Acesso {
  if (!a.logado) return "login";
  if (a.matriculado) return "liberada";
  if (a.aulaGratis) return "gratis";
  return "bloqueada";
}

/** Status HTTP de cada decisão: 402 = é preciso comprar o curso. */
export const STATUS_ACESSO: Record<Acesso, number> = { liberada: 200, gratis: 200, login: 401, bloqueada: 402 };

export function podeAbrir(a: Acesso): boolean {
  return a === "liberada" || a === "gratis";
}

type Consultar = <T>(texto: string, params?: unknown[]) => Promise<T[]>;
type Executar = (texto: string, params?: unknown[]) => Promise<void>;

export interface InfoAula {
  courseId: number;
  cursoSlug: string;
  gratis: boolean;
  matriculado: boolean;
}

/**
 * Curso da aula, se ela é a aula grátis (menor ordem do menor módulo) e se o
 * aluno tem matrícula válida (não reembolsada e dentro dos 12 meses).
 */
export async function infoAula(lessonId: number, userId: number, consultar: Consultar = consultarPadrao): Promise<InfoAula | null> {
  const [r] = await consultar<{ course_id: number; curso_slug: string; gratis: boolean; matriculado: boolean }>(
    `SELECT m.course_id, c.slug AS curso_slug,
       (m.ordem = (SELECT min(m2.ordem) FROM ead_modules m2 WHERE m2.course_id = m.course_id)
        AND l.ordem = (SELECT min(l2.ordem) FROM ead_lessons l2 WHERE l2.module_id = m.id)) AS gratis,
       EXISTS (SELECT 1 FROM ead_enrollments e WHERE e.user_id = $2 AND e.course_id = m.course_id
               AND e.revogada_em IS NULL AND (e.expira_em IS NULL OR e.expira_em > now())) AS matriculado
     FROM ead_lessons l
     JOIN ead_modules m ON m.id = l.module_id
     JOIN ead_courses c ON c.id = m.course_id
     WHERE l.id = $1`,
    [lessonId, userId]
  );
  return r ? { courseId: r.course_id, cursoSlug: r.curso_slug, gratis: !!r.gratis, matriculado: !!r.matriculado } : null;
}

/** Abertura da aula grátis (uma linha por aluno e curso). Nunca derruba a aula. */
export async function registrarAbertura(userId: number, courseId: number, executar: Executar = executarPadrao): Promise<void> {
  await executar(
    `INSERT INTO ead_aula_gratis (user_id, course_id) VALUES ($1, $2) ON CONFLICT (user_id, course_id) DO NOTHING`,
    [userId, courseId]
  ).catch((e) => console.error("[aula-gratis] abertura:", e instanceof Error ? e.message : e));
}

/** Evento de servidor sem dado pessoal (só o curso). */
export async function registrarEvento(nome: string, cursoSlug: string, executar: Executar = executarPadrao): Promise<void> {
  await executar(
    `INSERT INTO eventos (nome, path, page_type, cluster, props, origem_registro) VALUES ($1, $2, 'aula-gratis', 'cursos', $3, 'servidor')`,
    [nome, `/cursos/player/${cursoSlug}`, JSON.stringify({ curso: cursoSlug })]
  ).catch(() => {});
}

/* ------------------------------------------------------- prévia pública */

/**
 * Prévia da aula grátis na página pública: o conteúdo até antes do N-ésimo
 * <h2> (por padrão, a abertura e a primeira seção). Se a aula tiver poucas
 * seções, mostra no máximo 40% do texto, cortado num fim de bloco.
 */
export function dividirPrevia(html: string, secoes = 2): { previa: string; restante: boolean } {
  const posicoes: number[] = [];
  const re = /<h2[\s>]/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) posicoes.push(m.index);
  if (posicoes.length > secoes) return { previa: html.slice(0, posicoes[secoes]).trim(), restante: true };
  const limite = Math.floor(html.length * 0.4);
  const fim = html.lastIndexOf("</p>", limite);
  if (fim <= 0) return { previa: "", restante: html.length > 0 };
  return { previa: html.slice(0, fim + 4).trim(), restante: true };
}

/* ------------------------------------------------------------- oferta */

export interface Oferta {
  slug: string;
  titulo: string;
  preco: number;
  precoTexto: string;
  parcelaTexto: string;
  garantiaDias: number;
  cargaHoraria: string;
  totalAulas: number;
  modulos: Array<{ titulo: string; aulas: number }>;
  resultados: string[];
  comprarHref: string;
  cursoHref: string;
  aulaGratisSlug: string;
}

/**
 * Os resultados do JSON começam com "Ao final, você consegue ..."; sob um
 * título que já diz isso, a frase fica só com o que a pessoa consegue fazer.
 */
export function resultadoCurto(r: string): string {
  const s = r.replace(/^Ao final,?\s+você consegue\s+/i, "").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Tudo que a oferta mostra vem do JSON do curso e do catálogo da loja. */
export function ofertaDoCurso(slug: string): Oferta | null {
  const c = getCurso(slug);
  if (!c) return null;
  return {
    slug: c.slug,
    titulo: c.titulo,
    preco: c.preco,
    precoTexto: brl(c.preco),
    parcelaTexto: parcela(c.preco),
    garantiaDias: GARANTIA_CURSO_DIAS,
    cargaHoraria: c.cargaHoraria,
    totalAulas: totalAulas(c),
    modulos: c.modulos.map((m) => ({ titulo: m.titulo, aulas: m.aulas.length })),
    resultados: c.resultados.slice(0, 4).map(resultadoCurto),
    comprarHref: `/comprar/curso/${c.slug}`,
    cursoHref: `/cursos/${c.slug}`,
    aulaGratisSlug: aulaGratis(c).slug,
  };
}

/* ------------------------------------------------ e-mail de 24 horas */

export const MOTIVO_EMAIL =
  "Você recebe este e-mail porque, ao criar a conta de aluno em andersdev.com.br, pediu o resumo do curso completo depois da aula grátis. É um envio único.";

export function montarEmailAulaGratis(p: { nome: string; curso: Curso }) {
  const c = p.curso;
  const primeiro = escapeHtml((p.nome || "").trim().split(/\s+/)[0] || "tudo bem");
  const aula = aulaGratis(c);
  const utm = "utm_source=email&utm_medium=email&utm_campaign=aula-gratis-24h";
  const proximos = c.modulos
    .slice(0, 4)
    .map((m, i) => `<li>Módulo ${i + 1}: ${escapeHtml(m.titulo)}</li>`)
    .join("");
  const resultados = c.resultados
    .slice(0, 3)
    .map((r) => `<li>${escapeHtml(resultadoCurto(r))}</li>`)
    .join("");
  const corpoHtml =
    `<p>Olá, ${primeiro}!</p>` +
    `<p>Você concluiu a primeira aula do curso <strong>${escapeHtml(c.titulo)}</strong>: ${escapeHtml(aula.titulo)}. ` +
    `Aplicar o que ela mostrou a um caso real da sua empresa é o jeito mais rápido de ver se o método serve para você.</p>` +
    `<p>O curso completo tem ${totalAulas(c)} aulas em ${c.modulos.length} módulos (${escapeHtml(c.cargaHoraria)}), com quiz, prova final e certificado. Os primeiros módulos:</p>` +
    `<ul>${proximos}</ul>` +
    `<p>Ao final, você consegue:</p><ul>${resultados}</ul>` +
    `<p>${escapeHtml(brl(c.preco))} à vista no Pix ou ${escapeHtml(parcela(c.preco))} no cartão, acesso por 12 meses e garantia de ${GARANTIA_CURSO_DIAS} dias: se não servir, o reembolso é pedido em "Meus cursos", com um clique.</p>` +
    `<p>Se preferir rever a aula antes, ela continua aberta na sua conta: <a href="${SITE}/cursos/player/${c.slug}?${utm}">${SITE.replace("https://", "")}/cursos/player/${c.slug}</a>.</p>`;
  return {
    assunto: `Próximo passo depois da aula grátis: ${c.titulo}`.slice(0, 120),
    corpoHtml,
    botao: { texto: "Liberar o curso completo", href: `${SITE}/comprar/curso/${c.slug}?${utm}` },
  };
}

/**
 * Quem recebe: concluiu a aula grátis entre 24 h e 7 dias atrás, marcou o
 * consentimento, não se descadastrou (nem pela conta nem pela lista geral),
 * não tem matrícula no curso e não tem pedido do curso (pago, pendente ou
 * estornado: o lembrete de pagamento da loja já cuida do pendente).
 */
export const SQL_EMAILS_DEVIDOS = `
SELECT g.id, u.email, u.nome, c.slug
FROM ead_aula_gratis g
JOIN ead_users u ON u.id = g.user_id
JOIN ead_courses c ON c.id = g.course_id
JOIN ead_modules m ON m.course_id = c.id AND m.ordem = (SELECT min(m2.ordem) FROM ead_modules m2 WHERE m2.course_id = c.id)
JOIN ead_lessons l ON l.module_id = m.id AND l.ordem = (SELECT min(l2.ordem) FROM ead_lessons l2 WHERE l2.module_id = m.id)
JOIN ead_progress pr ON pr.user_id = u.id AND pr.lesson_id = l.id AND pr.completed
WHERE g.email_enviado_em IS NULL
  AND pr.completed_at <= now() - interval '24 hours'
  AND pr.completed_at > now() - interval '7 days'
  AND u.consentimento_email_em IS NOT NULL
  AND u.descadastrado_em IS NULL
  AND coalesce(u.ativo, true)
  AND NOT EXISTS (SELECT 1 FROM email_subscribers s WHERE lower(s.email) = lower(u.email) AND s.status::text = 'unsubscribed')
  AND NOT EXISTS (SELECT 1 FROM ead_enrollments e WHERE e.user_id = u.id AND e.course_id = c.id AND e.revogada_em IS NULL)
  AND NOT EXISTS (SELECT 1 FROM pedidos p WHERE p.tipo = 'curso' AND p.item_slug = c.slug
                  AND (p.ead_user_id = u.id OR lower(p.cliente_email) = lower(u.email)) AND p.status <> 'erro')
ORDER BY pr.completed_at
LIMIT 50`;

export interface DepsRodada {
  consultar: Consultar;
  executar: Executar;
  enviar: typeof enviarEmailComDescadastro;
}

const DEPS_PADRAO: DepsRodada = { consultar: consultarPadrao, executar: executarPadrao, enviar: enviarEmailComDescadastro };

/**
 * Rodada de hora em hora. Reserva a linha antes de enviar (duas instâncias não
 * mandam duas vezes) e devolve a reserva se o envio falhar, para tentar na
 * próxima hora. O log não leva e-mail nem nome.
 */
export async function rodadaAulaGratis(deps: DepsRodada = DEPS_PADRAO): Promise<string> {
  const devidos = await deps.consultar<{ id: number; email: string; nome: string; slug: string }>(SQL_EMAILS_DEVIDOS);
  let enviados = 0;
  for (const d of devidos) {
    const reservado = await deps.consultar<{ id: number }>(
      `UPDATE ead_aula_gratis SET email_enviado_em = now() WHERE id = $1 AND email_enviado_em IS NULL RETURNING id`,
      [d.id]
    );
    if (!reservado.length) continue;
    const curso = getCurso(d.slug);
    const ok = curso
      ? await deps.enviar({ para: d.email, motivo: MOTIVO_EMAIL, ...montarEmailAulaGratis({ nome: d.nome, curso }) })
      : false;
    if (!ok) {
      await deps.executar(`UPDATE ead_aula_gratis SET email_enviado_em = NULL WHERE id = $1`, [d.id]);
      continue;
    }
    enviados++;
    await registrarEvento("email_aula_gratis_enviado", d.slug, deps.executar);
  }
  return `${devidos.length} devidos, ${enviados} enviados`;
}
