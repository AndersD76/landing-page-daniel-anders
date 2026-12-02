/**
 * Agendador interno: os jobs rodam no próprio servidor do Railway, sem
 * depender de cron externo nem de segredo no GitHub.
 *   - de hora em hora: sequências de e-mail + conferência de pedidos;
 *   - todo dia a partir das 6h (Brasília): job diário;
 *   - toda segunda a partir das 8h: job semanal.
 * A trava é uma linha em `anotacoes` por período (referência única): se o
 * servidor reiniciar ou houver duas instâncias, o job roda uma vez só.
 */
import { consultar, registrarExecucao, temBanco } from "./sql";

let ligado = false;

async function travar(chave: string, titulo: string): Promise<boolean> {
  const r = await consultar<{ id: number }>(
    `INSERT INTO anotacoes (tipo, titulo, referencia) VALUES ('cron', $1, $2) ON CONFLICT (referencia) DO NOTHING RETURNING id`,
    [titulo, chave]
  );
  return r.length > 0;
}

function agoraBrasilia() {
  const d = new Date(Date.now() - 3 * 3600_000);
  return { data: d.toISOString().slice(0, 10), hora: d.getUTCHours(), diaSemana: d.getUTCDay(), hh: d.toISOString().slice(0, 13) };
}

async function tick() {
  if (!temBanco()) return;
  const t = agoraBrasilia();
  try {
    if (await travar(`cron:hora:${t.hh}`, "Rodada de hora em hora")) {
      const { rodarSequencias } = await import("./sequencias");
      await rodarSequencias();
    }
    if (t.hora >= 6 && (await travar(`cron:diario:${t.data}`, "Job diário"))) {
      const { jobDiario } = await import("./jobs");
      await jobDiario();
    }
    if (t.diaSemana === 1 && t.hora >= 8 && (await travar(`cron:semanal:${t.data}`, "Job semanal"))) {
      const { jobSemanal } = await import("./jobs");
      await jobSemanal();
    }
  } catch (e) {
    await registrarExecucao("agendador", false, e instanceof Error ? e.message : String(e));
  }
}

export function ligarAgendador() {
  if (ligado) return;
  ligado = true;
  // Primeira volta 3 minutos depois do boot (deixa a sincronização terminar).
  setTimeout(() => void tick(), 3 * 60_000);
  setInterval(() => void tick(), 10 * 60_000);
}
