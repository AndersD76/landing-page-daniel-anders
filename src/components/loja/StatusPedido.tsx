"use client";

import { useEffect, useState } from "react";

interface Estado {
  status: string;
  tipo: "curso" | "projeto";
  item: string;
  slug: string;
  valor: number;
  metodo: string;
  parcelas: number;
  faturaUrl: string | null;
  pix: { imagem: string; copiaECola: string } | null;
  indicacao: string | null;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Acompanha o pedido: Pix na tela, cartão na página segura do Asaas, confirmação automática. */
export function StatusPedido({ id, token }: { id: number; token: string }) {
  const [e, setE] = useState<Estado | null>(null);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let vivo = true;
    let primeira = true;
    async function consultar() {
      try {
        const r = await fetch(`/api/loja/pedido/${id}?t=${token}${primeira ? "&pix=1" : ""}`, { cache: "no-store" });
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro || "Pedido não encontrado.");
        if (!vivo) return;
        setE((antes) => ({ ...j, pix: j.pix ?? antes?.pix ?? null }));
        primeira = false;
        if (j.status === "pago") return; // venda já registrada no servidor
      } catch (err) {
        if (vivo) setErro(err instanceof Error ? err.message : "Erro.");
      }
      if (vivo) setTimeout(consultar, 5000);
    }
    void consultar();
    return () => {
      vivo = false;
    };
  }, [id, token]);

  if (erro && !e) return <p className="text-red-400">{erro}</p>;
  if (!e) return <p className="text-gray">Carregando o pedido…</p>;

  if (e.status === "pago") {
    return (
      <div className="glass-card border border-emerald-500/40">
        <p className="font-heading text-2xl font-bold text-foreground mb-2">Pagamento confirmado.</p>
        {e.tipo === "curso" ? (
          <>
            <p className="text-gray mb-4">O curso já está liberado por 12 meses. O acesso também foi enviado para o seu e-mail.</p>
            <a href="/cursos/meus-cursos" className="inline-block text-sm font-bold text-white bg-brand px-6 py-3 rounded-lg no-underline">
              Começar o curso
            </a>
            {e.indicacao && (
              <div className="mt-6 text-sm text-gray">
                <p className="font-bold text-foreground mb-1">Indique e ganhe</p>
                <p className="mb-2">Quem comprar pelo seu link ganha 10% de desconto, e você ganha o curso IA com segurança: LGPD e regras de uso na empresa.</p>
                <code className="block break-all bg-white/5 p-2 rounded text-xs">{e.indicacao}</code>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-gray mb-4">Projeto contratado. O próximo passo é o briefing: ele define os detalhes do escopo e inicia o prazo.</p>
            <a href={`/ferramentas/gerador-de-briefing?pedido=${id}`} className="inline-block text-sm font-bold text-white bg-brand px-6 py-3 rounded-lg no-underline">
              Preencher o briefing
            </a>
            <Desistir id={id} token={token} />
          </>
        )}
      </div>
    );
  }
  if (e.status !== "pendente") {
    return (
      <div className="glass-card">
        <p className="text-foreground font-bold mb-1">Situação do pedido: {e.status}.</p>
        <p className="text-gray text-sm">
          Para comprar de novo, volte à página do produto. Dúvidas: <a href="/ajuda" className="underline">ajuda</a>.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <p className="text-gray">
        Pedido de <strong className="text-foreground">{e.item}</strong>: {brl(e.valor)}
        {e.metodo === "CREDIT_CARD" && e.parcelas > 1 ? ` em ${e.parcelas}x no cartão` : ""}. Esta página se atualiza sozinha quando o pagamento cair.
      </p>
      {e.metodo === "PIX" && e.pix ? (
        <div className="glass-card text-center">
          <p className="font-bold text-foreground mb-3">Pague com o Pix</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${e.pix.imagem}`} alt="QR code do Pix" width={220} height={220} className="mx-auto bg-white p-2 rounded-lg" />
          <button
            type="button"
            className="mt-4 text-sm font-bold text-white bg-brand px-5 py-2.5 rounded-lg"
            onClick={() => {
              void navigator.clipboard.writeText(e.pix!.copiaECola);
              setCopiado(true);
            }}
          >
            {copiado ? "Código copiado" : "Copiar código Pix (copia e cola)"}
          </button>
        </div>
      ) : e.faturaUrl ? (
        <a href={e.faturaUrl} className="block text-center text-sm font-bold text-white bg-brand px-6 py-3.5 rounded-lg no-underline">
          {e.metodo === "PIX" ? "Abrir o Pix" : "Informar o cartão na página segura do Asaas"}
        </a>
      ) : null}
      {e.faturaUrl && e.metodo === "PIX" && (
        <p className="text-xs text-gray">
          Prefere pagar pela página do Asaas?{" "}
          <a href={e.faturaUrl} className="underline">
            Abrir a fatura
          </a>
          .
        </p>
      )}
    </div>
  );
}

/** Arrependimento de 7 dias do projeto: estorno automático, sem precisar falar com ninguém. */
function Desistir({ id, token }: { id: number; token: string }) {
  const [msg, setMsg] = useState("");
  const [aberto, setAberto] = useState(false);
  if (!aberto)
    return (
      <p className="text-xs text-gray mt-4">
        Mudou de ideia? Até 7 dias da contratação você pode{" "}
        <button type="button" className="underline" onClick={() => setAberto(true)}>desistir com devolução integral</button>.
      </p>
    );
  return (
    <div className="text-xs text-gray mt-4">
      <p className="mb-2">Confirma a desistência? O valor volta pelo mesmo meio de pagamento.</p>
      <button
        type="button"
        className="text-xs font-bold border border-white/20 px-3 py-1.5 rounded"
        onClick={async () => {
          const r = await fetch("/api/loja/reembolso", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pedidoId: id, token }) });
          const j = await r.json().catch(() => ({}));
          setMsg(r.ok ? "Desistência registrada. A devolução foi solicitada ao Asaas." : j.erro || "Não foi possível agora.");
        }}
      >
        Confirmar desistência
      </button>
      {msg && <p className="mt-2">{msg}</p>}
    </div>
  );
}
