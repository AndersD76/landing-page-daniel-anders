import { NextRequest, NextResponse } from "next/server";
import { adminAutorizado } from "@/lib/ops/admin-auth";
import { executar } from "@/lib/ops/sql";

/**
 * Todas as ações do painel num formulário só (padrão do Prospecta, como no
 * PrismaBiz): status de alvo de link, distribuição, fila de revisão, tarefa
 * do dono e venda registrada no servidor. Pelo Prospecta (X-Admin-Key) a
 * resposta é JSON; pelo navegador, volta para o painel.
 */
const STATUS = {
  alvo: ["novo", "contatado", "respondeu", "publicado", "recusado"],
  distribuicao: ["rascunho", "aprovado", "publicado", "descartado"],
  fila: ["revisao", "aprovada", "descartada", "pendente", "publicada"],
  tarefa: ["aberta", "feita", "adiada"],
} as const;

export async function POST(req: NextRequest) {
  const auth = adminAutorizado(req.cookies.get("admin_session")?.value, req.headers.get("x-admin-key"));
  if (!auth.ok) return NextResponse.json({ ok: false, error: "não autorizado" }, { status: 401 });

  const f = await req.formData();
  const acao = String(f.get("acao") ?? "");
  const id = Number(f.get("id"));
  const status = String(f.get("status") ?? "");
  try {
    if (acao === "alvo" && (STATUS.alvo as readonly string[]).includes(status)) {
      await executar(
        `UPDATE alvos_link SET status = $1, contatado_em = CASE WHEN $1 = 'contatado' THEN now() ELSE contatado_em END, atualizado_em = now() WHERE id = $2`,
        [status, id]
      );
    } else if (acao === "distribuicao" && (STATUS.distribuicao as readonly string[]).includes(status)) {
      await executar(`UPDATE distribuicao_fila SET status = $1, atualizado_em = now() WHERE id = $2`, [status, id]);
    } else if (acao === "fila" && (STATUS.fila as readonly string[]).includes(status)) {
      await executar(`UPDATE fila_conteudo SET status = $1, atualizado_em = now() WHERE id = $2`, [status, id]);
    } else if (acao === "tarefa" && (STATUS.tarefa as readonly string[]).includes(status)) {
      const chave = String(f.get("chave") ?? "").slice(0, 80);
      await executar(
        `INSERT INTO tarefas_dono (chave, status) VALUES ($1, $2) ON CONFLICT (chave) DO UPDATE SET status = EXCLUDED.status, atualizado_em = now()`,
        [chave, status]
      );
    } else if (acao === "avaliacao" && (status === "oculta" || status === "visivel")) {
      await executar(`UPDATE avaliacoes SET oculta = $1 WHERE id = $2`, [status === "oculta", id]);
    } else if (acao === "venda") {
      const valor = Number(String(f.get("valor") ?? "").replace(/\./g, "").replace(",", "."));
      if (!id || !(valor > 0)) return NextResponse.json({ ok: false, error: "valor inválido" }, { status: 400 });
      await executar(`UPDATE leads SET valor_fechado = $1, fechado_em = now(), status = 'won' WHERE id = $2`, [valor, id]);
      await executar(
        `INSERT INTO eventos (nome, path, isca_id, cluster, canal, props, origem_registro)
         SELECT 'venda_registrada', form_page, isca_id, cluster, canal, jsonb_build_object('lead_id', id, 'valor', $1::numeric), 'servidor' FROM leads WHERE id = $2`,
        [valor, id]
      );
    } else {
      return NextResponse.json({ ok: false, error: "ação inválida" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message.slice(0, 200) : "erro" }, { status: 500 });
  }
  if (auth.viaChave) return NextResponse.json({ ok: true });
  return NextResponse.redirect(new URL(req.headers.get("referer") || "/admin/crescimento", req.url), 303);
}
