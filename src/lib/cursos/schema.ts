/**
 * Formato dos cursos pagos (src/data/cursos/<slug>.json).
 *
 * O JSON versionado é a fonte da página de venda (servidor, sem banco) e da
 * carga das tabelas ead_* no boot (aulas, quiz, matrículas e certificados
 * vivem no banco). Mudou o JSON, o próximo deploy atualiza as duas pontas.
 */

import { z } from "zod";

const quiz = z.object({
  pergunta: z.string().min(10),
  alternativas: z.array(z.string().min(1)).length(4),
  correta: z.number().int().min(0).max(3),
  explicacao: z.string().min(10),
});

const aula = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  titulo: z.string().min(5),
  duracao: z.string().min(2),
  conteudo: z.string().min(400),
  material: z.object({ titulo: z.string().min(3), conteudo: z.string().min(80) }).optional(),
});

export const cursoSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  titulo: z.string().min(10).max(80),
  subtitulo: z.string().min(10),
  descricao: z.string().min(60),
  cargaHoraria: z.string().regex(/^\d+h$/),
  nivel: z.string().min(3),
  preco: z.number().positive(),
  publico: z.string().min(10),
  prerequisito: z.string().min(3),
  objetivo: z.string().min(10),
  paraQuem: z.array(z.string().min(5)).min(3),
  naoEParaQuem: z.array(z.string().min(5)).min(1),
  resultados: z.array(z.string().min(10)).min(4),
  ferramentas: z.array(z.string()).min(1),
  faq: z.array(z.object({ pergunta: z.string().min(8), resposta: z.string().min(30) })).min(5),
  modulos: z
    .array(
      z.object({
        titulo: z.string().min(5),
        descricao: z.string().min(10),
        aulas: z.array(aula).min(2),
        quiz: z.array(quiz).min(3),
      })
    )
    .min(3),
  quizFinal: z.array(quiz).min(10),
  fontes: z.array(z.object({ titulo: z.string(), url: z.string().url() })).default([]),
});

export type Curso = z.output<typeof cursoSchema>;
export type AulaCurso = Curso["modulos"][number]["aulas"][number];

/** Tags que o conteúdo de aula pode usar (o resto é removido na renderização). */
export const TAGS_AULA = [
  "h2", "h3", "p", "ul", "ol", "li", "strong", "em", "code", "pre", "table", "thead", "tbody",
  "tr", "th", "td", "blockquote", "div", "br",
];

/** Mesmas frases que o portão do conteúdo reprova: experiência inventada. */
export const PROIBIDAS = [
  /\b(meus|nossos) (clientes|alunos)\b/i,
  /\bum cliente (meu|nosso)\b/i,
  /\bna minha experiência\b/i,
  /\b(estudos|pesquisas) (mostram|indicam|apontam)\b/i,
  /\bsegundo (uma )?pesquisa\b/i,
  /\bgarantimos (resultado|que você)\b/i,
  /\bR\$ ?\d/, // preço de ferramenta de terceiros não entra nas aulas
];
