/**
 * Testes das ações de crescimento do ciclo de 08/12/2026:
 *   - ad-aula-gratis: aula 1 grátis com conta, demais aulas bloqueadas, oferta
 *     com preço do catálogo e e-mail único 24 h depois (com descadastro).
 *   - ad-conteudo-ia: os 4 guias de IA aplicada passam no portão de qualidade
 *     e apontam para um curso que existe.
 *
 * Sem banco e sem rede: as dependências da rodada de e-mail são falsas.
 *
 * Rodar: npm run test:crescimento
 */

import {
  decidirAcesso,
  dividirPrevia,
  montarEmailAulaGratis,
  ofertaDoCurso,
  podeAbrir,
  rodadaAulaGratis,
  STATUS_ACESSO,
  type DepsRodada,
} from "../src/lib/ead/aula-gratis";
import { aulaGratis, getCurso, listarCursos, totalAulas } from "../src/lib/cursos";
import { brl } from "../src/lib/loja/catalogo";
import { carregarConteudo } from "../src/lib/conteudo";

let falhas = 0;
let total = 0;
function ok(cond: unknown, nome: string, detalhe?: unknown) {
  total++;
  if (cond) return;
  falhas++;
  console.error(`FALHOU: ${nome}${detalhe !== undefined ? ` -> ${JSON.stringify(detalhe)}` : ""}`);
}

/* ------------------------------------------------------- acesso às aulas */

const casos: Array<[boolean, boolean, boolean, string]> = [
  // logado, matriculado, aulaGratis, esperado
  [false, false, true, "login"],
  [false, true, false, "login"],
  [true, false, true, "gratis"],
  [true, false, false, "bloqueada"],
  [true, true, false, "liberada"],
  [true, true, true, "liberada"],
];
for (const [logado, matriculado, gratis, esperado] of casos) {
  const r = decidirAcesso({ logado, matriculado, aulaGratis: gratis });
  ok(r === esperado, `decidirAcesso(logado=${logado}, matriculado=${matriculado}, gratis=${gratis})`, r);
}
ok(!podeAbrir("bloqueada") && !podeAbrir("login"), "aula paga e sem login não abrem");
ok(podeAbrir("gratis") && podeAbrir("liberada"), "aula grátis e matrícula abrem");
ok(STATUS_ACESSO.bloqueada === 402 && STATUS_ACESSO.login === 401, "status HTTP do bloqueio");

/* ------------------------------------------------------ prévia pública */

const html = "<p>Intro.</p><h2>A</h2><p>a</p><h2>B</h2><p>b</p><h2>C</h2><p>segredo</p><h2>D</h2><p>d</p>";
const pv = dividirPrevia(html);
ok(pv.restante, "prévia marca que há restante");
ok(pv.previa.includes("<h2>B</h2>") && !pv.previa.includes("segredo"), "prévia para antes da 3ª seção", pv.previa);
const semH2 = dividirPrevia("<p>um</p><p>dois</p><p>tres</p><p>quatro</p><p>cinco</p>");
ok(semH2.restante && semH2.previa.endsWith("</p>") && !semH2.previa.includes("cinco"), "sem h2 corta num parágrafo", semH2);

for (const c of listarCursos()) {
  const a = aulaGratis(c);
  const p = dividirPrevia(a.conteudo);
  ok(p.restante && p.previa.length > 200, `prévia útil da aula grátis de ${c.slug}`, p.previa.length);
  ok(p.previa.length < a.conteudo.length * 0.8, `aula grátis de ${c.slug} não fica inteira na página pública`);
}

/* ----------------------------------------------------------- oferta */

for (const c of listarCursos()) {
  const o = ofertaDoCurso(c.slug);
  ok(o, `oferta existe para ${c.slug}`);
  if (!o) continue;
  ok(o.preco === c.preco && o.precoTexto === brl(c.preco), `preço da oferta vem do JSON (${c.slug})`, o.precoTexto);
  ok(o.comprarHref === `/comprar/curso/${c.slug}`, `checkout da oferta (${c.slug})`, o.comprarHref);
  ok(o.totalAulas === totalAulas(c) && o.modulos.length === c.modulos.length, `aulas e módulos da oferta (${c.slug})`);
  ok(o.garantiaDias === 7, `garantia da oferta (${c.slug})`, o.garantiaDias);
  ok(o.resultados.length > 0 && o.resultados.every((r) => !/^Ao final/i.test(r) && /^[A-ZÁÉÍÓÚ]/.test(r)), `resultados da oferta sem o prefixo repetido (${c.slug})`, o.resultados[0]);
}
ok(ofertaDoCurso("curso-que-nao-existe") === null, "oferta de curso inexistente é null");

/* ------------------------------------------------------------- e-mail */

const curso = getCurso("ia-no-dia-a-dia-da-empresa")!;
const email = montarEmailAulaGratis({ nome: "<b>Ana</b> Souza", curso });
ok(!email.corpoHtml.includes("<b>Ana</b>") && email.corpoHtml.includes("&lt;b&gt;Ana&lt;/b&gt;"), "nome escapado no e-mail");
ok(email.corpoHtml.includes(brl(curso.preco)), "preço do e-mail vem do catálogo");
ok(email.botao.href.includes(`/comprar/curso/${curso.slug}`) && email.botao.href.includes("utm_campaign=aula-gratis-24h"), "botão leva ao checkout com UTM", email.botao.href);
ok(!/responda|responder este e-mail/i.test(email.corpoHtml), "e-mail não pede resposta");
ok(email.assunto.length <= 120 && email.assunto.includes(curso.titulo), "assunto com o curso", email.assunto);
ok(email.corpoHtml.includes(aulaGratis(curso).titulo), "e-mail cita a aula concluída");

/* ------------------------------------------------- rodada do e-mail 24 h */

type Chamada = { texto: string; params?: unknown[] };
function deps(opts: { devidos: Array<{ id: number; email: string; nome: string; slug: string }>; reserva?: boolean; envio?: boolean }) {
  const consultas: Chamada[] = [];
  const execucoes: Chamada[] = [];
  const enviados: Array<{ para: string; assunto: string; motivo: string }> = [];
  const d: DepsRodada = {
    consultar: (async (texto: string, params?: unknown[]) => {
      consultas.push({ texto, params });
      if (texto.includes("FROM ead_aula_gratis g")) return opts.devidos;
      if (texto.startsWith("UPDATE ead_aula_gratis SET email_enviado_em = now()")) return opts.reserva === false ? [] : [{ id: params?.[0] }];
      return [];
    }) as DepsRodada["consultar"],
    executar: async (texto: string, params?: unknown[]) => {
      execucoes.push({ texto, params });
    },
    enviar: async (e) => {
      enviados.push({ para: e.para, assunto: e.assunto, motivo: e.motivo });
      return opts.envio !== false;
    },
  };
  return { d, consultas, execucoes, enviados };
}

async function testarRodada() {
  const pessoa = { id: 7, email: "ana@exemplo.com", nome: "Ana", slug: "ia-no-dia-a-dia-da-empresa" };

  const t1 = deps({ devidos: [pessoa] });
  const r1 = await rodadaAulaGratis(t1.d);
  ok(r1 === "1 devidos, 1 enviados", "rodada envia o e-mail devido", r1);
  ok(t1.enviados.length === 1 && t1.enviados[0].para === pessoa.email, "e-mail vai para o aluno");
  ok(/conta de aluno/.test(t1.enviados[0].motivo) && /aula grátis/.test(t1.enviados[0].motivo), "e-mail leva o motivo do envio (o opt-in do cadastro)", t1.enviados[0].motivo);
  ok(t1.execucoes.some((e) => e.texto.includes("INSERT INTO eventos") && e.params?.[0] === "email_aula_gratis_enviado"), "evento de envio registrado");
  ok(!t1.execucoes.some((e) => e.texto.includes("email_enviado_em = NULL")), "envio bem-sucedido não devolve a reserva");
  ok(!r1.includes("@") && !r1.includes("Ana"), "log da rodada sem dado pessoal", r1);

  const t2 = deps({ devidos: [pessoa], envio: false });
  const r2 = await rodadaAulaGratis(t2.d);
  ok(r2 === "1 devidos, 0 enviados", "falha de envio não conta", r2);
  ok(t2.execucoes.some((e) => e.texto.includes("email_enviado_em = NULL") && e.params?.[0] === 7), "falha de envio devolve a reserva");

  const t3 = deps({ devidos: [{ ...pessoa, slug: "curso-removido" }] });
  await rodadaAulaGratis(t3.d);
  ok(t3.enviados.length === 0 && t3.execucoes.some((e) => e.texto.includes("email_enviado_em = NULL")), "curso inexistente não envia e devolve a reserva");

  const t4 = deps({ devidos: [pessoa], reserva: false });
  await rodadaAulaGratis(t4.d);
  ok(t4.enviados.length === 0, "linha já reservada por outra instância não envia de novo");

  const t5 = deps({ devidos: [] });
  ok((await rodadaAulaGratis(t5.d)) === "0 devidos, 0 enviados", "rodada vazia");

  // A consulta de devidos exige consentimento, 24 h, sem compra e sem descadastro.
  const sql = t1.consultas[0].texto;
  for (const trecho of ["consentimento_email_em IS NOT NULL", "descadastrado_em IS NULL", "interval '24 hours'", "email_enviado_em IS NULL", "FROM ead_enrollments", "FROM pedidos", "'unsubscribed'"]) {
    ok(sql.includes(trecho), `consulta de devidos filtra: ${trecho}`);
  }
}

/* ------------------------------------------------- guias de IA (conteúdo) */

function testarGuias() {
  const { todas, erros } = carregarConteudo();
  ok(erros.length === 0, "conteúdo sem erro de formato", erros.slice(0, 3));
  const novos = [
    ["guia-melhor-inteligencia-artificial-para-empresas", "ia-no-dia-a-dia-da-empresa"],
    ["guia-inteligencia-artificial-no-whatsapp-business", "atendimento-e-vendas-com-ia-no-whatsapp"],
    ["guia-automacao-de-processos-com-ia", "automacao-de-processos-com-ia"],
    ["guia-politica-de-uso-de-ia-na-empresa", "ia-com-seguranca-lgpd-e-regras-de-uso"],
  ];
  for (const [slug, cursoSlug] of novos) {
    const p = todas.find((x) => x.tipo === "pilar" && x.slug === slug);
    ok(p, `guia ${slug} carregado`);
    if (!p) continue;
    const reprovadas = p.qualidade.checagens.filter((c) => !c.ok).map((c) => `${c.id}: ${c.detalhe ?? ""}`);
    ok(p.qualidade.publicavel, `guia ${slug} publicável`, reprovadas);
    ok(p.curso === cursoSlug && !!getCurso(cursoSlug), `guia ${slug} aponta para o curso ${cursoSlug}`, p.curso);
    ok(p.qualidade.checagens.some((c) => c.id === "curso-existe" && c.ok), `portão confere o curso de ${slug}`);
    ok(p.fontes.length >= 4, `guia ${slug} com fontes`, p.fontes.length);
  }
  // Os hubs dos clusters continuam os guias antigos (os novos entram no fim do arquivo).
  const hubAuto = todas.find((x) => x.tipo === "pilar" && x.cluster === "automacao-integracao");
  const hubLgpd = todas.find((x) => x.tipo === "pilar" && x.cluster === "lgpd-legal");
  ok(hubAuto?.slug === "guia-automacao-de-processos", "hub de automação não muda", hubAuto?.slug);
  ok(hubLgpd?.slug === "guia-lgpd-para-sites-e-sistemas", "hub de LGPD não muda", hubLgpd?.slug);
}

async function main() {
  await testarRodada();
  testarGuias();
  if (falhas) {
    console.error(`\n${falhas} de ${total} verificações falharam.`);
    process.exit(1);
  }
  console.log(`teste-crescimento: ${total} verificações ok.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
