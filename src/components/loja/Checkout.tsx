"use client";

import { useEffect, useState } from "react";
import { attributionPayload } from "@/lib/attribution";
import { rastrear } from "@/lib/telemetria/cliente";

function lerIndicacao(): string | null {
  try {
    return new URLSearchParams(window.location.search).get("indicacao") || window.localStorage.getItem("indicacao");
  } catch {
    return null;
  }
}

export function Checkout(props: { tipo: "curso" | "projeto"; slug: string; preco: number; termos: string[] }) {
  const [metodo, setMetodo] = useState<"PIX" | "CREDIT_CARD">("PIX");
  const [parcelas, setParcelas] = useState(12);
  const [aceite, setAceite] = useState(false);
  const [estado, setEstado] = useState<"ocioso" | "enviando">("ocioso");
  const [erro, setErro] = useState("");
  // Aluno já logado (ex.: veio da aula grátis): nome e e-mail da conta já vêm
  // preenchidos e a senha pedida é a da conta (o checkout confere).
  const [conta, setConta] = useState<{ nome: string; email: string } | null>(null);
  useEffect(() => {
    if (props.tipo !== "curso") return;
    let vivo = true;
    fetch("/api/ead/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (vivo && j?.user?.email) setConta({ nome: String(j.user.nome ?? ""), email: String(j.user.email) });
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [props.tipo]);
  const campo = "w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-brand";

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEstado("enviando");
    setErro("");
    const attr = attributionPayload();
    try {
      const r = await fetch("/api/loja/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: props.tipo,
          slug: props.slug,
          nome: f.get("nome"),
          email: f.get("email"),
          doc: f.get("doc"),
          telefone: f.get("telefone") || null,
          senha: f.get("senha") || null,
          metodo,
          parcelas: metodo === "CREDIT_CARD" ? parcelas : 1,
          aceiteTermos: aceite,
          canal: attr.canal ?? null,
          atribuicao: attr.atribuicao,
          website: f.get("website") || undefined,
          indicacao: lerIndicacao(),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.erro || "Não consegui concluir agora.");
      rastrear("cta_produto_clicado", { destino: "checkout", item: props.slug });
      window.location.href = `/pedido/${j.id}?t=${j.token}`;
    } catch (err) {
      setEstado("ocioso");
      setErro(err instanceof Error ? err.message : "Erro.");
    }
  }

  const valorParcela = (props.preco / parcelas).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <form onSubmit={enviar} className="space-y-4" aria-label="Pagamento">
      {conta && (
        <p className="text-sm text-gray">
          Você está na sua conta de aluno. O curso libera nela: use a senha desta conta.
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-3" key={conta ? "conta" : "nova"}>
        <input name="nome" required minLength={3} placeholder="Nome completo" className={campo} autoComplete="name" defaultValue={conta?.nome} data-pii />
        <input name="email" type="email" required placeholder="E-mail" className={campo} autoComplete="email" defaultValue={conta?.email} data-pii />
        <input name="doc" required inputMode="numeric" placeholder="CPF ou CNPJ (para a cobrança)" className={campo} data-pii />
        <input name="telefone" inputMode="tel" placeholder="Celular (opcional)" className={campo} autoComplete="tel" data-pii />
      </div>
      {props.tipo === "curso" && (
        conta ? (
          <input name="senha" type="password" required placeholder="Senha da sua conta de aluno" className={campo} autoComplete="current-password" />
        ) : (
          <input name="senha" type="password" required minLength={8} placeholder="Crie uma senha para acessar o curso (mín. 8)" className={campo} autoComplete="new-password" />
        )
      )}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <fieldset className="grid sm:grid-cols-2 gap-3">
        <legend className="text-sm font-bold text-foreground mb-2">Forma de pagamento</legend>
        {(["PIX", "CREDIT_CARD"] as const).map((m) => (
          <label key={m} className={`glass-card cursor-pointer !p-4 ${metodo === m ? "border border-brand" : ""}`}>
            <input type="radio" name="metodo" className="mr-2" checked={metodo === m} onChange={() => setMetodo(m)} />
            <span className="font-bold text-foreground">{m === "PIX" ? "Pix" : "Cartão de crédito"}</span>
            <span className="block text-xs text-gray mt-1">{m === "PIX" ? "À vista, liberação em instantes" : `Até 12x de ${(props.preco / 12).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`}</span>
          </label>
        ))}
      </fieldset>
      {metodo === "CREDIT_CARD" && (
        <label className="block text-sm text-gray">
          Parcelas:{" "}
          <select value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))} className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}x de {(props.preco / n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </option>
            ))}
          </select>
          <span className="block text-xs mt-1">Os dados do cartão são digitados na página segura do Asaas, no passo seguinte.</span>
        </label>
      )}

      <details className="text-sm text-gray">
        <summary className="cursor-pointer text-foreground">Termos da compra</summary>
        <ul className="list-disc pl-5 mt-2 space-y-1">
          {props.termos.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </details>
      <label className="flex items-start gap-2 text-sm text-gray cursor-pointer">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1" required />
        <span>Li e aceito os termos da compra e a <a href="/privacidade" className="underline">política de privacidade</a>.</span>
      </label>

      <button type="submit" disabled={estado === "enviando"} className="w-full text-sm font-bold text-white bg-brand px-6 py-3.5 rounded-lg disabled:opacity-60">
        {estado === "enviando" ? "Gerando a cobrança…" : metodo === "PIX" ? "Gerar Pix" : `Pagar ${parcelas}x de ${valorParcela} no cartão`}
      </button>
      {erro && <p className="text-sm text-red-400" role="alert">{erro}</p>}
    </form>
  );
}
