/**
 * Cliente do Asaas (mesmo modelo do Anders Tech: ead/asaas.js).
 * Só Pix e cartão — decisão de 01/12/2026. Cartão em até 12x.
 *
 *   ASAAS_API_KEY   chave da conta (sem ela a loja mostra "vendas em breve")
 *   ASAAS_API_URL   opcional (sandbox: https://api-sandbox.asaas.com/v3)
 */

const API = process.env.ASAAS_API_URL || "https://api.asaas.com/v3";

export function asaasConfigurado(): boolean {
  return Boolean(process.env.ASAAS_API_KEY);
}

async function chamar<T>(caminho: string, opt: { method?: string; body?: unknown; idempotencia?: string } = {}): Promise<T> {
  const chave = process.env.ASAAS_API_KEY;
  if (!chave) throw new Error("ASAAS_API_KEY não configurada");
  const headers: Record<string, string> = { access_token: chave, "User-Agent": "andersdev-loja" };
  if (opt.body) headers["Content-Type"] = "application/json";
  // Evita cobrança duplicada quando a mesma requisição é reenviada.
  if (opt.idempotencia) headers["access-token-idempotency"] = opt.idempotencia;
  const r = await fetch(`${API}${caminho}`, {
    method: opt.method ?? "GET",
    headers,
    body: opt.body ? JSON.stringify(opt.body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const dados = (await r.json().catch(() => ({}))) as { errors?: Array<{ description?: string }> };
  if (!r.ok) throw new Error(`Asaas ${opt.method ?? "GET"} ${caminho.split("?")[0]}: ${dados.errors?.[0]?.description ?? `HTTP ${r.status}`}`);
  return dados as T;
}

/* ------------------------------------------------------------- CPF/CNPJ */

export const soDigitos = (v: string) => String(v || "").replace(/\D/g, "");

export function docValido(v: string): boolean {
  const d = soDigitos(v);
  if (d.length === 11) {
    if (/^(\d)\1{10}$/.test(d)) return false;
    for (const [len, pos] of [[9, 10], [10, 11]] as const) {
      let soma = 0;
      for (let i = 0; i < len; i++) soma += Number(d[i]) * (pos - i);
      let dig = (soma * 10) % 11;
      if (dig === 10) dig = 0;
      if (dig !== Number(d[len])) return false;
    }
    return true;
  }
  if (d.length === 14) {
    if (/^(\d)\1{13}$/.test(d)) return false;
    const calc = (base: string) => {
      let peso = base.length - 7;
      let soma = 0;
      for (let i = 0; i < base.length; i++) {
        soma += Number(base[i]) * peso--;
        if (peso < 2) peso = 9;
      }
      const r = soma % 11;
      return r < 2 ? 0 : 11 - r;
    };
    return calc(d.slice(0, 12)) === Number(d[12]) && calc(d.slice(0, 13)) === Number(d[13]);
  }
  return false;
}

/* ------------------------------------------------------------- operações */

export async function criarCliente(p: { nome: string; email: string; doc: string; telefone?: string | null }) {
  return chamar<{ id: string }>("/customers", {
    method: "POST",
    body: { name: p.nome, email: p.email, cpfCnpj: soDigitos(p.doc), mobilePhone: p.telefone ? soDigitos(p.telefone) : undefined },
  });
}

export interface Cobranca {
  id: string;
  status: string;
  value: number;
  invoiceUrl?: string;
  externalReference?: string;
  installment?: string | null;
  /** Só o dia (AAAA-MM-DD, horário de Brasília). */
  clientPaymentDate?: string | null;
  confirmedDate?: string | null;
  paymentDate?: string | null;
}

/**
 * Quando o cliente pagou. O Asaas devolve só o dia: clientPaymentDate (Pix e
 * cartão), confirmedDate (cartão) e paymentDate (no cartão é o dia do crédito,
 * até 30 dias depois — por isso vem por último). Conferido no mesmo dia: a hora
 * da conferência. Conferido depois (rodada da madrugada, servidor fora do ar):
 * o fim daquele dia — o dia certo e nunca antes do pagamento real, então a
 * garantia de 7 dias não encurta. Sem data do Asaas: agora.
 */
export function momentoPagamento(cob: Pick<Cobranca, "clientPaymentDate" | "confirmedDate" | "paymentDate">, agora = new Date()): Date {
  const dia = [cob.clientPaymentDate, cob.confirmedDate, cob.paymentDate].find((d) => /^\d{4}-\d{2}-\d{2}/.test(String(d ?? "")));
  if (!dia) return agora;
  const fimDoDia = new Date(`${dia.slice(0, 10)}T23:59:59.999-03:00`);
  return fimDoDia < agora ? fimDoDia : agora;
}

/**
 * Pix: cobrança à vista. Cartão: parcelado em até 12x (o Asaas cria uma
 * cobrança por parcela e devolve a primeira; o cliente informa o cartão na
 * fatura do Asaas, então nenhum dado de cartão passa por este servidor).
 */
export async function criarCobranca(p: { cliente: string; valor: number; descricao: string; referencia: string; metodo: "PIX" | "CREDIT_CARD"; parcelas: number }) {
  const venc = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
  const body: Record<string, unknown> = {
    customer: p.cliente,
    billingType: p.metodo,
    dueDate: venc,
    description: p.descricao.slice(0, 500),
    externalReference: p.referencia,
  };
  if (p.metodo === "CREDIT_CARD" && p.parcelas > 1) {
    body.installmentCount = p.parcelas;
    body.totalValue = Number(p.valor.toFixed(2));
  } else {
    body.value = Number(p.valor.toFixed(2));
  }
  return chamar<Cobranca>("/payments", { method: "POST", body, idempotencia: p.referencia });
}

export function obterCobranca(id: string) {
  return chamar<Cobranca>(`/payments/${encodeURIComponent(id)}`);
}

export function obterPix(id: string) {
  return chamar<{ encodedImage: string; payload: string; expirationDate?: string }>(`/payments/${encodeURIComponent(id)}/pixQrCode`);
}

export function estornar(id: string) {
  return chamar<Cobranca>(`/payments/${encodeURIComponent(id)}/refund`, { method: "POST", body: {} });
}

/** Status do Asaas → estado do pedido. Desconhecido não vira estado. */
export function traduzirStatus(s: string): "pago" | "pendente" | "vencido" | "estornado" | "cancelado" | null {
  if (["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].includes(s)) return "pago";
  if (["PENDING", "AWAITING_RISK_ANALYSIS"].includes(s)) return "pendente";
  if (s === "OVERDUE") return "vencido";
  if (["REFUNDED", "REFUND_REQUESTED", "REFUND_IN_PROGRESS", "CHARGEBACK_REQUESTED", "CHARGEBACK_DISPUTE"].includes(s)) return "estornado";
  if (s === "DELETED") return "cancelado";
  return null;
}
