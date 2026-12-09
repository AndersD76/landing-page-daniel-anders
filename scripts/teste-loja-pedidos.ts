/**
 * Teste da conferência dos pedidos da loja (src/lib/loja/pedidos.ts) no Asaas.
 *
 * Sem rede e sem banco de verdade: `fetch` vira um Asaas falso e um banco
 * falso (o driver do Neon fala HTTP: POST {query, params} -> {fields, rows}).
 * Qualquer outro endereço derruba o teste.
 *
 * Existe por causa de dois erros reais (auditoria de 08/12/2026):
 *  1. pedido pago nunca era reconferido: estorno ou chargeback feito no Asaas
 *     deixava o curso liberado e a receita do site errada;
 *  2. paid_at era a hora da conferência (até 1 h depois), não o dia do pagamento.
 *
 * Rodar: npm run test:loja
 */

process.env.DATABASE_URL = "postgresql://teste:teste@ep-teste.banco-falso.invalid/teste";
process.env.ASAAS_API_KEY = "chave-falsa";
process.env.ASAAS_API_URL = "https://asaas-falso.invalid/v3";
delete process.env.RESEND_API_KEY;

type Linha = Record<string, unknown>;
const DIA = 86400_000;
const COLUNAS_INT = ["id", "parcelas", "ead_user_id"];

let falhas = 0;
function confere(ok: boolean, msg: string) {
  if (ok) console.log("  ok    " + msg);
  else {
    falhas++;
    console.log("  FALHA " + msg);
  }
}

/** Dia em Brasília (UTC-3), deslocado em `dias`. */
function diaBrasilia(dias = 0): string {
  return new Date(Date.now() - 3 * 3600_000 + dias * DIA).toISOString().slice(0, 10);
}

/* ------------------------------------------------------------ banco falso */

const pedidos = new Map<number, Linha>();
const revogacoes: unknown[][] = [];
const eventos: Array<{ nome: string; props: Linha }> = [];
const updatesPago: Array<{ query: string; params: unknown[] }> = [];

function novoPedido(id: number, campos: Linha) {
  pedidos.set(id, {
    id,
    tipo: "curso",
    item_slug: "curso-teste",
    item_nome: "Curso teste",
    valor: "197.00",
    metodo: "PIX",
    parcelas: 1,
    status: "pago",
    cliente_nome: "Cliente Teste",
    cliente_email: `cliente${id}@exemplo.invalid`,
    ead_user_id: 100 + id,
    asaas_payment_id: `pay_${id}`,
    asaas_invoice_url: null,
    lembrete_enviado_em: null,
    paid_at: null,
    reembolsado_em: null,
    created_at: new Date().toISOString(),
    ...campos,
  });
}

function banco(query: string, params: unknown[]): Linha[] {
  const q = query.replace(/\s+/g, " ").trim();
  const p = pedidos.get(Number(params[0]));
  if (q.startsWith("SELECT * FROM pedidos WHERE id = $1")) return p ? [p] : [];
  if (q.startsWith("SELECT * FROM pedidos WHERE status IN ('pendente','vencido')"))
    return [...pedidos.values()].filter((x) => ["pendente", "vencido"].includes(String(x.status)));
  if (q.startsWith("SELECT * FROM pedidos WHERE status = 'pago'")) {
    const dias = Number(/interval '(\d+) days'/.exec(q)?.[1] ?? NaN);
    return [...pedidos.values()].filter(
      (x) => x.status === "pago" && x.asaas_payment_id && Date.now() - new Date(String(x.paid_at)).getTime() < dias * DIA
    );
  }
  if (q.startsWith("UPDATE pedidos SET status = 'estornado'")) {
    if (!p || (q.includes("AND status = 'pago'") && p.status !== "pago")) return [];
    p.status = "estornado";
    p.reembolsado_em = new Date().toISOString();
    return [{ id: p.id }];
  }
  if (q.startsWith("UPDATE pedidos SET status = 'pago'")) {
    updatesPago.push({ query: q, params });
    if (!p || !["pendente", "vencido"].includes(String(p.status))) return [];
    p.status = "pago";
    p.paid_at = /paid_at = now\(\)/.test(q) ? new Date().toISOString() : new Date(String(params[1])).toISOString();
    return [{ id: p.id }];
  }
  if (q.startsWith("UPDATE ead_enrollments SET revogada_em")) revogacoes.push(params);
  if (q.startsWith("INSERT INTO eventos (nome, props, origem_registro) VALUES ('reembolso_concluido'"))
    eventos.push({ nome: "reembolso_concluido", props: JSON.parse(String(params[0])) });
  if (q.startsWith("SELECT indicacao, recompensa_indicacao_em FROM pedidos")) return [{ indicacao: null, recompensa_indicacao_em: null }];
  return [];
}

function respostaNeon(rows: Linha[]) {
  const nomes = rows.length ? Object.keys(rows[0]) : [];
  return {
    fields: nomes.map((name) => ({ name, dataTypeID: COLUNAS_INT.includes(name) ? 23 : 25 })),
    rows: rows.map((r) => nomes.map((n) => (r[n] === null || r[n] === undefined ? null : String(r[n])))),
  };
}

/* ------------------------------------------------------------ Asaas falso */

const cobrancas = new Map<string, Linha | number>(); // id -> cobrança, ou status HTTP de erro
const consultasAsaas: string[] = [];

function cobranca(pedidoId: number, status: string, extra: Linha = {}): Linha {
  return { id: `pay_${pedidoId}`, status, value: 197, externalReference: `adev-pedido-${pedidoId}`, ...extra };
}

globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  const u = url instanceof Request ? url.url : String(url);
  const m = /^https:\/\/asaas-falso\.invalid\/v3\/payments\/([^/?]+)(\/refund)?$/.exec(u);
  if (m) {
    const id = decodeURIComponent(m[1]);
    const c = cobrancas.get(id);
    if (m[2] && init?.method === "POST" && c && typeof c === "object") {
      c.status = "REFUNDED";
      return Response.json(c);
    }
    consultasAsaas.push(id);
    if (!c || typeof c === "number") return Response.json({ errors: [{ description: "falha simulada" }] }, { status: typeof c === "number" ? c : 404 });
    return Response.json(c);
  }
  if (new Headers(init?.headers).get("Neon-Connection-String")) {
    const corpo = JSON.parse(String(init?.body)) as { query: string; params: unknown[] };
    return Response.json(respostaNeon(banco(corpo.query, corpo.params ?? [])));
  }
  throw new Error("Teste tentou sair para a rede: " + u);
}) as typeof fetch;

/* ------------------------------------------------------------ casos */

async function main() {
  const asaas = await import("../src/lib/loja/asaas");
  const loja = await import("../src/lib/loja/pedidos");

  console.log("\nmomentoPagamento (dia do Asaas -> paid_at)");
  const agora = new Date("2026-12-08T15:00:00-03:00");
  const fim = (d: string) => new Date(`${d}T23:59:59.999-03:00`).getTime();
  confere(asaas.momentoPagamento({ clientPaymentDate: "2026-12-08" }, agora).getTime() === agora.getTime(), "pago hoje: hora da conferência");
  confere(asaas.momentoPagamento({ clientPaymentDate: "2026-12-07" }, agora).getTime() === fim("2026-12-07"), "pago ontem: fim do dia de ontem (Brasília)");
  confere(
    asaas.momentoPagamento({ clientPaymentDate: "2026-12-07" }, new Date("2026-12-08T00:40:00-03:00")).getTime() === fim("2026-12-07"),
    "pago 23:50, conferido 00:40: fica no dia do pagamento"
  );
  confere(
    asaas.momentoPagamento({ clientPaymentDate: null, confirmedDate: "2026-12-05", paymentDate: "2027-01-04" }, agora).getTime() === fim("2026-12-05"),
    "cartão: confirmedDate, nunca o paymentDate (crédito 30 dias depois)"
  );
  confere(
    asaas.momentoPagamento({ clientPaymentDate: "2026-12-06", confirmedDate: "2026-12-05", paymentDate: "2026-12-07" }, agora).getTime() === fim("2026-12-06"),
    "clientPaymentDate vem primeiro"
  );
  confere(asaas.momentoPagamento({ paymentDate: "2026-12-04" }, agora).getTime() === fim("2026-12-04"), "só paymentDate: usa ele");
  confere(asaas.momentoPagamento({}, agora).getTime() === agora.getTime(), "sem data do Asaas: agora");
  confere(asaas.momentoPagamento({ clientPaymentDate: "lixo" }, agora).getTime() === agora.getTime(), "data inválida: agora");

  console.log("\nBug 2: paid_at gravado com o dia do pagamento no Asaas");
  const ontem = diaBrasilia(-1);
  novoPedido(10, { status: "pendente", ead_user_id: 70 });
  cobrancas.set("pay_10", cobranca(10, "RECEIVED", { clientPaymentDate: ontem, paymentDate: ontem }));
  novoPedido(11, { status: "pendente", metodo: "CREDIT_CARD", parcelas: 3 });
  cobrancas.set("pay_11", cobranca(11, "CONFIRMED", { confirmedDate: diaBrasilia(), clientPaymentDate: diaBrasilia(), paymentDate: diaBrasilia(30) }));
  novoPedido(12, { status: "vencido" });
  cobrancas.set("pay_12", cobranca(12, "RECEIVED"));
  for (const id of [10, 11, 12]) await loja.sincronizarPedido(id);
  confere(updatesPago.every((u) => !/paid_at = now\(\)/.test(u.query)), "UPDATE não usa mais paid_at = now()");
  confere(pedidos.get(10)?.status === "pago", "pedido Pix pago ontem virou pago");
  confere(new Date(String(pedidos.get(10)?.paid_at)).getTime() === fim(ontem), `paid_at do Pix = fim de ${ontem} em Brasília, não a hora da conferência`);
  const paid11 = new Date(String(pedidos.get(11)?.paid_at)).getTime();
  confere(pedidos.get(11)?.status === "pago" && Math.abs(paid11 - Date.now()) < 60_000, "cartão confirmado hoje: paid_at = agora (não o crédito de D+30)");
  const paid12 = new Date(String(pedidos.get(12)?.paid_at)).getTime();
  confere(pedidos.get(12)?.status === "pago" && Math.abs(paid12 - Date.now()) < 60_000, "Asaas sem data: paid_at = agora");
  pedidos.clear();

  console.log("\nBug 1: rodada reconfere pagos e aplica o estorno do Asaas");
  const haDias = (d: number) => new Date(Date.now() - d * DIA).toISOString();
  novoPedido(1, { paid_at: haDias(10), ead_user_id: 51, item_slug: "curso-a" });
  cobrancas.set("pay_1", cobranca(1, "REFUNDED"));
  novoPedido(2, { tipo: "projeto", item_slug: "pacote-x", ead_user_id: null, paid_at: haDias(20), metodo: "CREDIT_CARD" });
  cobrancas.set("pay_2", cobranca(2, "CHARGEBACK_REQUESTED"));
  novoPedido(3, { paid_at: haDias(5) });
  cobrancas.set("pay_3", cobranca(3, "CONFIRMED"));
  novoPedido(4, { paid_at: haDias(5) });
  cobrancas.set("pay_4", cobranca(4, "REFUNDED", { externalReference: "adev-pedido-999" }));
  novoPedido(5, { paid_at: haDias(90) });
  cobrancas.set("pay_5", cobranca(5, "REFUNDED"));
  novoPedido(6, { paid_at: haDias(3) });
  cobrancas.set("pay_6", 500);
  novoPedido(7, { status: "estornado", paid_at: haDias(4) });
  cobrancas.set("pay_7", cobranca(7, "REFUNDED"));

  const resumo = await loja.rodadaPedidos();
  console.log("  rodada: " + resumo);
  confere(pedidos.get(1)?.status === "estornado" && Boolean(pedidos.get(1)?.reembolsado_em), "curso estornado no Asaas: pedido vira estornado");
  confere(revogacoes.some((r) => String(r[0]) === "51" && r[1] === "curso-a"), "curso estornado no Asaas: matrícula revogada (mesmo UPDATE do estorno pelo site)");
  confere(pedidos.get(2)?.status === "estornado", "chargeback de projeto: pedido vira estornado");
  confere(revogacoes.length === 1, "projeto não mexe em matrícula");
  confere(pedidos.get(3)?.status === "pago", "pago confirmado no Asaas continua pago");
  confere(pedidos.get(4)?.status === "pago", "cobrança de outro pedido (externalReference diferente) não estorna");
  confere(pedidos.get(5)?.status === "pago" && !consultasAsaas.includes("pay_5"), "pago há 90 dias fica fora da janela de 60 dias");
  confere(pedidos.get(6)?.status === "pago", "Asaas fora do ar (HTTP 500) não mexe no pedido");
  confere(!consultasAsaas.includes("pay_7"), "pedido já estornado não é consultado de novo");
  confere(
    eventos.filter((e) => e.props.origem === "asaas").map((e) => e.props.pedido).sort().join(",") === "1,2",
    "evento reembolso_concluido com origem asaas para os pedidos 1 e 2"
  );
  confere(/5 pagos reconferidos, 2 estornos/.test(resumo), "resumo da rodada conta reconferidos (1,2,3,4,6) e estornos (1,2)");

  const antes = { revogacoes: revogacoes.length, eventos: eventos.length };
  const resumo2 = await loja.rodadaPedidos();
  confere(/0 estornos/.test(resumo2) && revogacoes.length === antes.revogacoes && eventos.length === antes.eventos, "segunda rodada não repete o estorno");

  console.log("\nEstorno pelo site continua igual (mesma consequência)");
  novoPedido(20, { paid_at: haDias(2), ead_user_id: 80, item_slug: "curso-b" });
  cobrancas.set("pay_20", cobranca(20, "RECEIVED"));
  const r = await loja.reembolsarCurso(20, 80);
  confere(r.ok === true && pedidos.get(20)?.status === "estornado", "reembolso pelo site: pedido estornado");
  confere(revogacoes.some((x) => String(x[0]) === "80" && x[1] === "curso-b"), "reembolso pelo site: matrícula revogada");
  const ev20 = eventos.find((e) => e.props.pedido === 20);
  confere(Boolean(ev20) && ev20?.props.origem === undefined, "reembolso pelo site: evento sem origem asaas");
  const n = revogacoes.length;
  await loja.rodadaPedidos();
  confere(revogacoes.length === n, "rodada seguinte não aplica o estorno de novo");

  console.log(falhas ? `\n${falhas} falha(s).` : "\nTudo certo.");
  process.exit(falhas ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
