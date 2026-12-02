"use client";

import { useState } from "react";

/** Pedido de avaliação dentro do app, para quem concluiu o curso. */
export function AvaliarCurso({ slug }: { slug: string }) {
  const [nota, setNota] = useState(5);
  const [comentario, setComentario] = useState("");
  const [nome, setNome] = useState("");
  const [autoriza, setAutoriza] = useState(false);
  const [msg, setMsg] = useState("");
  const campo = "w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-foreground";
  if (msg === "ok") return <p className="text-xs text-gray mt-3">Obrigado pela avaliação.</p>;
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-brand">Você concluiu o curso. Avalie em 1 minuto</summary>
      <form
        className="space-y-2 mt-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await fetch("/api/ead/avaliacao", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ cursoSlug: slug, nota, comentario, nomePublico: nome, autorizaPublicar: autoriza }),
          });
          const j = await r.json().catch(() => ({}));
          setMsg(r.ok ? "ok" : j.erro || "Não foi possível agora.");
        }}
      >
        <label className="block text-gray">
          Nota:{" "}
          <select value={nota} onChange={(e) => setNota(Number(e.target.value))} className="bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground">
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} de 5
              </option>
            ))}
          </select>
        </label>
        <textarea className={`${campo} min-h-[70px]`} placeholder="O que você aplicou do curso? (opcional)" value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={600} />
        <input className={campo} required minLength={2} maxLength={60} placeholder="Como quer aparecer (ex.: Ana, Passo Fundo)" value={nome} onChange={(e) => setNome(e.target.value)} />
        <label className="flex items-start gap-2 text-xs text-gray">
          <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} className="mt-0.5" />
          <span>Autorizo publicar esta avaliação, com o nome acima, na página do curso.</span>
        </label>
        <button className="text-xs font-bold text-white bg-brand px-4 py-2 rounded">Enviar avaliação</button>
        {msg && msg !== "ok" && <p className="text-xs text-red-400">{msg}</p>}
      </form>
    </details>
  );
}
