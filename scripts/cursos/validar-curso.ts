/**
 * Valida um curso antes de ele ir para a loja.
 *   npx tsx scripts/cursos/validar-curso.ts src/data/cursos/<slug>.json
 */
import { readFileSync } from "node:fs";
import { cursoSchema, PROIBIDAS, TAGS_AULA } from "../../src/lib/cursos/schema";

const arquivo = process.argv[2];
if (!arquivo) {
  console.error("Uso: npx tsx scripts/cursos/validar-curso.ts <arquivo.json>");
  process.exit(2);
}

const palavras = (html: string) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
const erros: string[] = [];
let bruto: unknown;
try {
  bruto = JSON.parse(readFileSync(arquivo, "utf8"));
} catch (e) {
  console.error(`JSON inválido: ${(e as Error).message}`);
  process.exit(1);
}
const r = cursoSchema.safeParse(bruto);
if (!r.success) {
  for (const i of r.error.issues.slice(0, 30)) erros.push(`formato ${i.path.join(".")}: ${i.message}`);
} else {
  const c = r.data;
  const slugs = new Set<string>();
  let total = 0;
  c.modulos.forEach((m, mi) => {
    m.aulas.forEach((a, ai) => {
      const id = `módulo ${mi + 1} aula ${ai + 1} (${a.slug})`;
      if (slugs.has(a.slug)) erros.push(`${id}: slug repetido`);
      slugs.add(a.slug);
      const n = palavras(a.conteudo);
      total += n;
      if (n < 550) erros.push(`${id}: ${n} palavras (mínimo 600)`);
      if (n > 1300) erros.push(`${id}: ${n} palavras (máximo ~900; divida a aula)`);
      for (const [, tag] of a.conteudo.matchAll(/<\/?([a-z0-9]+)/gi))
        if (!TAGS_AULA.includes(tag.toLowerCase())) erros.push(`${id}: tag não permitida <${tag}>`);
      if (/style=|<script|onclick=|<img/i.test(a.conteudo)) erros.push(`${id}: estilo, script ou imagem não permitidos`);
      if (!/class="exercicio"/.test(a.conteudo)) erros.push(`${id}: falta <div class="exercicio">`);
      for (const re of PROIBIDAS) {
        const m = (a.conteudo + " " + (a.material?.conteudo ?? "")).match(re);
        if (m) erros.push(`${id}: trecho proibido "${m[0]}"`);
      }
    });
    if (!m.aulas.some((a) => a.material)) erros.push(`módulo ${mi + 1}: sem material de apoio`);
    const pos = m.quiz.map((q) => q.correta);
    if (new Set(pos).size === 1 && pos.length > 2) erros.push(`módulo ${mi + 1}: a resposta correta está sempre na mesma posição`);
  });
  for (const re of PROIBIDAS.slice(0, -1)) {
    const texto = [c.descricao, c.subtitulo, ...c.resultados, ...c.faq.map((f) => f.resposta)].join(" ");
    const m = texto.match(re);
    if (m) erros.push(`página de venda: trecho proibido "${m[0]}"`);
  }
  console.log(`${c.titulo}: ${c.modulos.length} módulos, ${slugs.size} aulas, ${total} palavras, ${c.modulos.reduce((s, m) => s + m.quiz.length, 0) + c.quizFinal.length} questões`);
}
if (erros.length) {
  console.log(`✗ ${erros.length} problema(s):`);
  for (const e of erros) console.log(`  - ${e}`);
  process.exitCode = 1;
} else console.log("✓ curso aprovado");
