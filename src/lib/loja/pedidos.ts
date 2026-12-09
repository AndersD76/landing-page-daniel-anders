/**
 * Pedidos da loja: cria a cobrança no Asaas, confere o pagamento NA API do
 * Asaas (nunca pelo navegador), libera o curso ou confirma o projeto, e trata a
 * garantia de 7 dias dos cursos. Tudo automático: nada depende do dono enviar
 * mensagem, e nada chega no e-mail dele.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import { consultar, executar } from "@/lib/ops/sql";
import { hashPassword, verifyPassword } from "@/lib/ead/auth";
import { enviarTransacional, SITE } from "@/lib/email-crescimento";
import { escapeHtml } from "@/lib/security";
import { getCurso } from "@/lib/cursos";
import { getPacote, GARANTIA_CURSO_DIAS, PARCELAS_MAX, produto, TERMOS_VERSAO } from "./catalogo";
import * as asaas from "./asaas";

export interface Pedido {
  id: number;
  tipo: "curso" | "projeto";
  item_slug: string;
  item_nome: string;
  valor: string;
  metodo: "PIX" | "CREDIT_CARD";
  parcelas: number;
  status: string;
  cliente_nome: string;
  cliente_email: string;
  ead_user_id: number | null;
  asaas_payment_id: string | null;
  asaas_invoice_url: string | null;
  lembrete_enviado_em: string | null;
  paid_at: string | null;
  created_at: string;
}

const segredo = () => process.env.CRON_SECRET || process.env.ADMIN_PASSWORD || "chave-local";

/** Token da página do pedido: sem ele, ninguém vê o pedido de outra pessoa. */
export function tokenPedido(id: number): string {
  return createHmac("sha256", segredo()).update(`pedido:${id}`).digest("hex").slice(0, 24);
}

export function tokenValido(id: number, t: string): boolean {
  const a = Buffer.from(tokenPedido(id));
  const b = Buffer.from(String(t || ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function linkPedido(id: number): string {
  return `${SITE}/pedido/${id}?t=${tokenPedido(id)}`;
}

export class ErroCheckout extends Error {}

/* ----------------------------------------------------------- indique e ganhe */

export const DESCONTO_INDICACAO = 0.1;
/** Curso de entrada dado de presente a quem indicou, quando a indicação paga. */
export const CURSO_RECOMPENSA = "ia-com-seguranca-lgpd-e-regras-de-uso";

export function codigoIndicacao(pedidoId: number): string {
  const assinatura = createHmac("sha256", segredo()).update("ind:" + pedidoId).digest("hex").slice(0, 5).toUpperCase();
  return "IND" + pedidoId + assinatura;
}

export function linkIndicacao(pedidoId: number): string {
  return SITE + "/cursos?indicacao=" + codigoIndicacao(pedidoId);
}

/** Indicação válida: pedido de curso pago, de outra pessoa. */
async function indicacaoValida(codigo: string | null | undefined, emailComprador: string): Promise<Pedido | null> {
  const cod = String(codigo || "").toUpperCase();
  const m = /^IND(\d+)[0-9A-F]{5}$/.exec(cod);
  if (!m || codigoIndicacao(Number(m[1])) !== cod) return null;
  const ref = await lerPedido(Number(m[1]));
  if (!ref || ref.tipo !== "curso" || ref.status !== "pago" || ref.cliente_email === emailComprador) return null;
  return ref;
}

export interface EntradaCheckout {
  tipo: "curso" | "projeto";
  slug: string;
  nome: string;
  email: string;
  doc: string;
  telefone?: string | null;
  metodo: "PIX" | "CREDIT_CARD";
  parcelas: number;
  senha?: string | null;
  aceiteTermos: boolean;
  canal?: string | null;
  atribuicao?: unknown;
  indicacao?: string | null;
}

export async function criarPedido(e: EntradaCheckout) {
  if (!asaas.asaasConfigurado()) throw new ErroCheckout("As vendas abrem em instantes. Tente de novo mais tarde.");
  const p = produto(e.tipo, e.slug);
  if (!p) throw new ErroCheckout("Produto não encontrado.");
  if (!asaas.docValido(e.doc)) throw new ErroCheckout("CPF ou CNPJ inválido.");
  if (!e.aceiteTermos) throw new ErroCheckout("É preciso aceitar os termos da compra.");
  const parcelas = e.metodo === "CREDIT_CARD" ? Math.min(Math.max(1, Math.floor(e.parcelas || 1)), PARCELAS_MAX) : 1;
  const email = e.email.trim().toLowerCase();

  // Curso: a compra cria (ou confere) a conta do aluno — o acesso sai sozinho quando o pagamento cai.
  let eadUserId: number | null = null;
  if (e.tipo === "curso") {
    const [u] = await consultar<{ id: number; senha_hash: string }>(`SELECT id, senha_hash FROM ead_users WHERE email = $1`, [email]);
    if (u) {
      if (!e.senha || !(await verifyPassword(e.senha, u.senha_hash)))
        throw new ErroCheckout("Este e-mail já tem conta. Use a mesma senha da sua conta para comprar.");
      eadUserId = u.id;
      const [ja] = await consultar(`SELECT 1 FROM ead_enrollments WHERE user_id = $1 AND course_id = (SELECT id FROM ead_courses WHERE slug = $2) AND revogada_em IS NULL`, [u.id, e.slug]);
      if (ja) throw new ErroCheckout("Você já tem acesso a este curso. Entre em Meus cursos.");
    } else {
      if (!e.senha || e.senha.length < 8) throw new ErroCheckout("Crie uma senha com pelo menos 8 caracteres para acessar o curso.");
      const [novo] = await consultar<{ id: number }>(
        `INSERT INTO ead_users (email, senha_hash, nome, telefone) VALUES ($1,$2,$3,$4) RETURNING id`,
        [email, await hashPassword(e.senha), e.nome.trim(), e.telefone ?? null]
      );
      eadUserId = novo.id;
    }
  }

  // Indicação de quem já comprou um curso: 10% de desconto para quem chega pelo link.
  const ref = e.tipo === "curso" ? await indicacaoValida(e.indicacao, email) : null;
  const desconto = ref ? Math.round(p.preco * DESCONTO_INDICACAO * 100) / 100 : 0;
  const valor = Math.round((p.preco - desconto) * 100) / 100;

  const [ped] = await consultar<{ id: number }>(
    `INSERT INTO pedidos (tipo, item_slug, item_nome, valor, metodo, parcelas, cliente_nome, cliente_email, cliente_doc, cliente_telefone,
       ead_user_id, aceite_termos_em, termos_versao, canal, atribuicao, indicacao, desconto)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now(), $12, $13, $14, $15, $16) RETURNING id`,
    [e.tipo, e.slug, p.nome, valor, e.metodo, parcelas, e.nome.trim(), email, asaas.soDigitos(e.doc), e.telefone ?? null, eadUserId, TERMOS_VERSAO,
      e.canal ?? null, e.atribuicao ? JSON.stringify(e.atribuicao).slice(0, 4000) : null, ref ? String(e.indicacao).toUpperCase() : null, desconto]
  );

  try {
    const cliente = await asaas.criarCliente({ nome: e.nome.trim(), email, doc: e.doc, telefone: e.telefone });
    const cob = await asaas.criarCobranca({
      cliente: cliente.id,
      valor,
      descricao: "AndersDev — " + p.nome + (desconto ? " (indicação: 10% de desconto)" : ""),
      referencia: `adev-pedido-${ped.id}`,
      metodo: e.metodo,
      parcelas,
    });
    await executar(
      `UPDATE pedidos SET asaas_customer_id = $1, asaas_payment_id = $2, asaas_invoice_url = $3, atualizado_em = now() WHERE id = $4`,
      [cliente.id, cob.id, cob.invoiceUrl ?? null, ped.id]
    );
    await executar(
      `INSERT INTO eventos (nome, path, page_type, props, canal, origem_registro) VALUES ('checkout_iniciado', $1, $2, $3, $4, 'servidor')`,
      [p.href, e.tipo, JSON.stringify({ pedido: ped.id, valor: p.preco, metodo: e.metodo, parcelas }), e.canal ?? null]
    ).catch(() => {});
    return { id: ped.id, token: tokenPedido(ped.id), invoiceUrl: cob.invoiceUrl ?? null, desconto };
  } catch (err) {
    await executar(`UPDATE pedidos SET status = 'erro', atualizado_em = now() WHERE id = $1`, [ped.id]);
    console.error(`[loja] pedido ${ped.id}:`, err instanceof Error ? err.message : err);
    throw new ErroCheckout("Não consegui gerar a cobrança agora. Confira os dados e tente de novo.");
  }
}

export async function lerPedido(id: number): Promise<Pedido | null> {
  const [p] = await consultar<Pedido>(`SELECT * FROM pedidos WHERE id = $1`, [id]);
  return p ?? null;
}

/** Confere o pagamento no Asaas e, se pago, entrega o que foi comprado (idempotente). */
export async function sincronizarPedido(id: number): Promise<Pedido | null> {
  const p = await lerPedido(id);
  if (!p || !p.asaas_payment_id || !["pendente", "vencido"].includes(p.status)) return p;
  const cob = await asaas.obterCobranca(p.asaas_payment_id).catch(() => null);
  const novo = cob ? asaas.traduzirStatus(cob.status) : null;
  if (!cob || !novo || novo === p.status) return p;
  if (novo === "pago") {
    // O valor da cobrança tem que bater com o pedido (parcelado: a 1ª parcela confirma a compra).
    if (cob.externalReference !== `adev-pedido-${p.id}`) return p;
    // paid_at = dia do pagamento no Asaas, não a hora da conferência (até 1 h depois).
    const pagoEm = asaas.momentoPagamento(cob).toISOString();
    const [ok] = await consultar<{ id: number }>(
      `UPDATE pedidos SET status = 'pago', paid_at = $2::timestamptz, atualizado_em = now() WHERE id = $1 AND status IN ('pendente','vencido') RETURNING id`,
      [p.id, pagoEm]
    );
    if (ok) await entregar({ ...p, status: "pago", paid_at: pagoEm });
  } else {
    await executar(`UPDATE pedidos SET status = $1, atualizado_em = now() WHERE id = $2`, [novo, p.id]);
  }
  return lerPedido(id);
}

async function entregar(p: Pedido) {
  const valor = Number(p.valor);
  // Venda: registrada no servidor, a partir da confirmação do Asaas.
  await executar(
    `INSERT INTO eventos (nome, path, page_type, props, origem_registro) VALUES ('venda_registrada', $1, $2, $3, 'servidor')`,
    [`/pedido/${p.id}`, p.tipo, JSON.stringify({ pedido: p.id, valor, item: p.item_slug })]
  ).catch(() => {});
  await executar(
    `INSERT INTO leads (name, email, source, message, status, form_page) VALUES ($1, $2, $3, $4, 'won', $5)`,
    [p.cliente_nome, p.cliente_email, `compra:${p.tipo}`, `Compra paga: ${p.item_nome}`, `/pedido/${p.id}`]
  ).then(() =>
    executar(`UPDATE leads SET valor_fechado = $1, fechado_em = now() WHERE id = (SELECT max(id) FROM leads WHERE email = $2 AND source = $3)`, [valor, p.cliente_email, `compra:${p.tipo}`])
  ).catch(() => {});

  if (p.tipo === "curso" && p.ead_user_id) {
    const c = getCurso(p.item_slug);
    await executar(
      `INSERT INTO ead_enrollments (user_id, course_id, pedido_id, expira_em)
       SELECT $1, id, $2, now() + interval '12 months' FROM ead_courses WHERE slug = $3
       ON CONFLICT (user_id, course_id) DO UPDATE SET revogada_em = NULL, pedido_id = EXCLUDED.pedido_id, expira_em = EXCLUDED.expira_em`,
      [p.ead_user_id, p.id, p.item_slug]
    );
    await enviarTransacional({
      para: p.cliente_email,
      assunto: `Seu acesso ao curso: ${p.item_nome}`,
      corpoHtml: `<p>Olá, ${escapeHtml(p.cliente_nome.split(" ")[0])}!</p><p>Pagamento confirmado. O curso <strong>${escapeHtml(p.item_nome)}</strong> já está liberado por 12 meses, com ${c ? c.modulos.length : ""} módulos, quiz e certificado.</p><p>Entre com o e-mail desta mensagem e a senha que você criou na compra. Se o curso não servir para você, a garantia de ${GARANTIA_CURSO_DIAS} dias vale até ${new Date(new Date(p.paid_at ?? Date.now()).getTime() + GARANTIA_CURSO_DIAS * 86400_000).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}: o reembolso é pedido em "Meus cursos", com um clique.</p>`,
      botao: { texto: "Começar o curso", href: `${SITE}/cursos/meus-cursos` },
    });
    await enviarTransacional({
      para: p.cliente_email,
      assunto: "Indique e ganhe: um curso de presente",
      corpoHtml:
        "<p>Conhece alguém que aproveitaria um curso de IA? Pelo seu link, a pessoa ganha <strong>10% de desconto</strong> e, quando ela concluir a compra, você ganha o curso <strong>IA com segurança: LGPD e regras de uso na empresa</strong> de presente (se ainda não tiver).</p><p>Seu link: " +
        linkIndicacao(p.id) +
        "</p>",
      botao: { texto: "Copiar meu link na página dos cursos", href: linkIndicacao(p.id) },
    });
    await recompensarIndicacao(p);
  } else if (p.tipo === "projeto") {
    const pac = getPacote(p.item_slug);
    await enviarTransacional({
      para: p.cliente_email,
      assunto: `Projeto contratado: ${p.item_nome}`,
      corpoHtml: `<p>Olá, ${escapeHtml(p.cliente_nome.split(" ")[0])}!</p><p>Pagamento confirmado: <strong>${escapeHtml(p.item_nome)}</strong>. ${pac ? escapeHtml(pac.tipo.prazoTipico) : ""}</p><p>O próximo passo é o briefing: responda as perguntas no link abaixo. O projeto começa a partir dele, e o escopo é o que está descrito na página do pacote. O resumo da contratação fica sempre disponível na página do seu pedido.</p>`,
      botao: { texto: "Preencher o briefing", href: `${SITE}/ferramentas/gerador-de-briefing?pedido=${p.id}` },
    });
  }
}

/** Quem indicou ganha o curso de entrada, uma vez por indicação paga. */
async function recompensarIndicacao(p: Pedido) {
  const [linha] = await consultar<{ indicacao: string | null; recompensa_indicacao_em: string | null }>(
    "SELECT indicacao, recompensa_indicacao_em FROM pedidos WHERE id = $1",
    [p.id]
  );
  if (!linha?.indicacao || linha.recompensa_indicacao_em) return;
  const ref = await indicacaoValida(linha.indicacao, p.cliente_email);
  if (!ref?.ead_user_id) return;
  await executar(
    "INSERT INTO ead_enrollments (user_id, course_id, expira_em) SELECT $1, id, now() + interval '12 months' FROM ead_courses WHERE slug = $2 ON CONFLICT (user_id, course_id) DO NOTHING",
    [ref.ead_user_id, CURSO_RECOMPENSA]
  );
  await executar("UPDATE pedidos SET recompensa_indicacao_em = now() WHERE id = $1", [p.id]);
  await enviarTransacional({
    para: ref.cliente_email,
    assunto: "Sua indicação comprou: curso liberado de presente",
    corpoHtml:
      "<p>Olá, " +
      escapeHtml(ref.cliente_nome.split(" ")[0]) +
      "! Uma pessoa comprou pelo seu link de indicação. O curso <strong>IA com segurança: LGPD e regras de uso na empresa</strong> foi liberado na sua conta por 12 meses (se você já tinha, nada muda).</p>",
    botao: { texto: "Abrir Meus cursos", href: SITE + "/cursos/meus-cursos" },
  });
}

/**
 * Garantia/arrependimento de 7 dias: curso (pedido em "Meus cursos", com login)
 * e projeto (pedido na página do pedido, com o token do link). O estorno sai
 * pelo Asaas, sem passar pelo dono.
 */
export async function reembolsarCurso(pedidoId: number, eadUserId: number): Promise<{ ok: boolean; motivo?: string }> {
  const p = await lerPedido(pedidoId);
  if (!p || p.tipo !== "curso" || p.ead_user_id !== eadUserId) return { ok: false, motivo: "Pedido não encontrado." };
  return reembolsar(p);
}

export async function reembolsarProjeto(pedidoId: number, token: string): Promise<{ ok: boolean; motivo?: string }> {
  const p = await lerPedido(pedidoId);
  if (!p || p.tipo !== "projeto" || !tokenValido(pedidoId, token)) return { ok: false, motivo: "Pedido não encontrado." };
  return reembolsar(p);
}

async function reembolsar(p: Pedido): Promise<{ ok: boolean; motivo?: string }> {
  if (p.status !== "pago" || !p.paid_at || !p.asaas_payment_id) return { ok: false, motivo: "Só pedidos pagos podem ser reembolsados." };
  const limite = new Date(new Date(p.paid_at).getTime() + GARANTIA_CURSO_DIAS * 86400_000);
  if (new Date() > limite) return { ok: false, motivo: `A garantia terminou em ${limite.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.` };
  try {
    await asaas.estornar(p.asaas_payment_id);
  } catch (e) {
    console.error(`[loja] estorno ${p.id}:`, e instanceof Error ? e.message : e);
    return { ok: false, motivo: "O estorno não foi aceito agora. Tente de novo em alguns minutos." };
  }
  await registrarEstorno(p);
  return { ok: true };
}

/** Estorno (pelo site ou visto no Asaas): o pedido sai de pago e o curso deixa de estar liberado. Uma vez só. */
async function registrarEstorno(p: Pedido, props: Record<string, unknown> = {}): Promise<boolean> {
  const [ok] = await consultar<{ id: number }>(
    `UPDATE pedidos SET status = 'estornado', reembolsado_em = now(), atualizado_em = now() WHERE id = $1 AND status = 'pago' RETURNING id`,
    [p.id]
  );
  if (!ok) return false;
  if (p.tipo === "curso" && p.ead_user_id)
    await executar(
      `UPDATE ead_enrollments SET revogada_em = now() WHERE user_id = $1 AND course_id = (SELECT id FROM ead_courses WHERE slug = $2)`,
      [p.ead_user_id, p.item_slug]
    );
  await executar(`INSERT INTO eventos (nome, props, origem_registro) VALUES ('reembolso_concluido', $1, 'servidor')`, [JSON.stringify({ pedido: p.id, ...props })]).catch(() => {});
  return true;
}

/**
 * Pedido pago também muda depois: chargeback do cartão, ou estorno/arrependimento
 * feito direto no Asaas, fora do site. Se o Asaas diz estornado, vale o mesmo
 * que o estorno pelo site.
 */
async function conferirEstorno(p: Pedido): Promise<boolean> {
  if (p.status !== "pago" || !p.asaas_payment_id) return false;
  const cob = await asaas.obterCobranca(p.asaas_payment_id).catch(() => null);
  if (!cob || cob.externalReference !== `adev-pedido-${p.id}` || asaas.traduzirStatus(cob.status) !== "estornado") return false;
  return registrarEstorno(p, { origem: "asaas", status_asaas: cob.status });
}

/**
 * Rodada de hora em hora: confere pedidos pendentes no Asaas e manda UM
 * lembrete automático de pagamento a quem gerou a cobrança e não pagou;
 * reconfere os pagos dos últimos 60 dias (estorno/chargeback feito no Asaas).
 */
export async function rodadaPedidos(): Promise<string> {
  const pend = await consultar<Pedido>(
    `SELECT * FROM pedidos WHERE status IN ('pendente','vencido') AND asaas_payment_id IS NOT NULL AND created_at > now() - interval '10 days' ORDER BY id LIMIT 200`
  );
  let pagos = 0;
  let lembretes = 0;
  for (const p of pend) {
    const atual = await sincronizarPedido(p.id);
    if (atual?.status === "pago") {
      pagos++;
      continue;
    }
    const horas = (Date.now() - new Date(p.created_at).getTime()) / 3600_000;
    if (atual && !atual.lembrete_enviado_em && horas >= 6) {
      const ok = await enviarTransacional({
        para: p.cliente_email,
        assunto: `Falta só o pagamento: ${p.item_nome}`,
        corpoHtml: `<p>Olá, ${escapeHtml(p.cliente_nome.split(" ")[0])}!</p><p>Seu pedido de <strong>${escapeHtml(p.item_nome)}</strong> está reservado, aguardando o pagamento (Pix ou cartão em até ${PARCELAS_MAX}x). ${p.tipo === "curso" ? `A garantia de ${GARANTIA_CURSO_DIAS} dias vale a partir do pagamento.` : ""}</p><p>Se você já pagou, ignore esta mensagem: a confirmação chega sozinha.</p>`,
        botao: { texto: "Concluir o pagamento", href: linkPedido(p.id) },
      });
      if (ok) {
        lembretes++;
        await executar(`UPDATE pedidos SET lembrete_enviado_em = now() WHERE id = $1`, [p.id]);
      }
    }
  }
  // Pagos dos últimos 60 dias (garantia de 7 dias e chargeback do cartão): estorno no Asaas tira o pedido de "pago".
  const pagosRecentes = await consultar<Pedido>(
    `SELECT * FROM pedidos WHERE status = 'pago' AND asaas_payment_id IS NOT NULL AND paid_at > now() - interval '60 days' ORDER BY id LIMIT 200`
  );
  let estornos = 0;
  for (const p of pagosRecentes) if (await conferirEstorno(p)) estornos++;
  // Ativação: comprou o curso há 3+ dias e ainda não concluiu nenhuma aula.
  const parados = await consultar<Pedido>(
    "SELECT p.* FROM pedidos p WHERE p.tipo = 'curso' AND p.status = 'pago' AND p.ativacao_enviada_em IS NULL " +
      "AND p.paid_at < now() - interval '3 days' AND p.paid_at > now() - interval '20 days' " +
      "AND NOT EXISTS (SELECT 1 FROM ead_progress pr JOIN ead_lessons l ON l.id = pr.lesson_id JOIN ead_modules m ON m.id = l.module_id " +
      "JOIN ead_courses c ON c.id = m.course_id WHERE pr.user_id = p.ead_user_id AND c.slug = p.item_slug AND pr.completed) LIMIT 50"
  );
  let ativacoes = 0;
  for (const pa of parados) {
    const c = getCurso(pa.item_slug);
    const primeira = c ? c.modulos[0].aulas[0] : null;
    const ok = await enviarTransacional({
      para: pa.cliente_email,
      assunto: "Comece por aqui: " + (primeira ? primeira.titulo : pa.item_nome),
      corpoHtml:
        "<p>Olá, " +
        escapeHtml(pa.cliente_nome.split(" ")[0]) +
        "! O curso <strong>" +
        escapeHtml(pa.item_nome) +
        "</strong> está esperando por você. A primeira aula leva cerca de " +
        (primeira ? primeira.duracao : "meia hora") +
        " e termina com um exercício para aplicar na sua empresa.</p>",
      botao: { texto: "Abrir a primeira aula", href: SITE + "/cursos/meus-cursos" },
    });
    if (ok) {
      ativacoes++;
      await executar("UPDATE pedidos SET ativacao_enviada_em = now() WHERE id = $1", [pa.id]);
    }
  }
  return (
    pend.length + " pendentes conferidos, " + pagos + " pagos, " + lembretes + " lembretes, " +
    pagosRecentes.length + " pagos reconferidos, " + estornos + " estornos, " + ativacoes + " ativações"
  );
}
