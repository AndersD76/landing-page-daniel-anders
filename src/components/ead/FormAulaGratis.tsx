"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Modo = "criar" | "entrar";

/**
 * Porta da aula grátis (ação ad-aula-gratis): cria a conta de aluno (ou entra)
 * e leva direto ao player, que abre a 1ª aula. O opt-in de e-mail é separado
 * e desmarcado: só quem marcar recebe o e-mail de 24 h depois da aula.
 */
export function FormAulaGratis({ slug, curso, material }: { slug: string; curso: string; material?: boolean }) {
  const router = useRouter();
  const player = `/cursos/player/${slug}`;
  const [logado, setLogado] = useState<string | null | undefined>(undefined);
  const [modo, setModo] = useState<Modo>("criar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [optin, setOptin] = useState(false);
  const [estado, setEstado] = useState<"ocioso" | "enviando">("ocioso");
  const [erro, setErro] = useState("");

  useEffect(() => {
    let vivo = true;
    fetch("/api/ead/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (vivo) setLogado(j?.user?.nome ? String(j.user.nome).split(" ")[0] : null);
      })
      .catch(() => vivo && setLogado(null));
    return () => {
      vivo = false;
    };
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEstado("enviando");
    setErro("");
    try {
      const r = await fetch(modo === "criar" ? "/api/ead/register" : "/api/ead/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          modo === "criar" ? { nome, email, senha, consentimentoEmail: optin, origem: slug } : { email, senha },
        ),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Não consegui concluir agora. Tente de novo.");
      localStorage.setItem("ead_user", JSON.stringify(j.user));
      router.push(player);
    } catch (err) {
      setEstado("ocioso");
      setErro(err instanceof Error ? err.message : "Erro de conexão.");
    }
  }

  const campo =
    "w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-foreground placeholder:text-gray/60 focus:outline-none focus:border-brand";

  if (logado) {
    return (
      <div className="glass-card border border-brand/40" id="aula-gratis-acesso">
        <p className="font-bold text-foreground mb-1">Olá, {logado}. Sua conta de aluno já está aberta.</p>
        <p className="text-sm text-gray mb-4">A aula completa{material ? ", com o material de apoio," : ""} está no player.</p>
        <Link
          href={player}
          className="inline-block text-sm font-bold text-white bg-brand px-6 py-3 rounded-lg no-underline hover:bg-brand-bright"
        >
          Continuar a aula grátis
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={enviar}
      id="aula-gratis-acesso"
      className="glass-card border border-brand/40 space-y-3"
      aria-label="Liberar a aula grátis"
    >
      <p className="font-heading text-xl font-bold text-foreground">
        {modo === "criar" ? "Continue a aula grátis" : "Entre para continuar a aula"}
      </p>
      <p className="text-sm text-gray">
        {modo === "criar"
          ? `Crie sua conta de aluno (grátis) e a 1ª aula de ${curso} abre inteira${material ? ", com o material de apoio" : ""}. Sem cartão.`
          : "Use o e-mail e a senha da sua conta de aluno."}
      </p>
      {modo === "criar" && (
        <input
          className={campo}
          required
          minLength={2}
          maxLength={255}
          placeholder="Seu nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoComplete="name"
          aria-label="Nome"
          data-pii
        />
      )}
      <input
        className={campo}
        required
        type="email"
        maxLength={255}
        placeholder="Seu e-mail"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
        aria-label="E-mail"
        data-pii
      />
      <input
        className={campo}
        required
        type="password"
        minLength={modo === "criar" ? 8 : 1}
        placeholder={modo === "criar" ? "Crie uma senha (mínimo 8 caracteres)" : "Sua senha"}
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        autoComplete={modo === "criar" ? "new-password" : "current-password"}
        aria-label="Senha"
      />
      {modo === "criar" && (
        <label className="flex items-start gap-2 text-xs text-gray cursor-pointer">
          <input type="checkbox" checked={optin} onChange={(e) => setOptin(e.target.checked)} className="mt-0.5" />
          <span>
            Quero receber por e-mail o resumo do curso completo depois da aula grátis. Opcional, cancelo em 1 clique quando
            quiser.
          </span>
        </label>
      )}
      <button
        type="submit"
        disabled={estado === "enviando"}
        className="w-full text-sm font-bold text-white bg-brand px-6 py-3 rounded-lg disabled:opacity-60 cursor-pointer hover:bg-brand-bright"
      >
        {estado === "enviando" ? "Abrindo..." : modo === "criar" ? "Criar conta e abrir a aula" : "Entrar e abrir a aula"}
      </button>
      {erro && (
        <p className="text-sm text-red-400" role="alert">
          {erro}
        </p>
      )}
      <p className="text-sm text-gray">
        {modo === "criar" ? "Já tem conta de aluno? " : "Ainda não tem conta? "}
        <button
          type="button"
          onClick={() => {
            setModo(modo === "criar" ? "entrar" : "criar");
            setErro("");
          }}
          className="font-bold text-brand hover:text-brand-bright cursor-pointer"
        >
          {modo === "criar" ? "Entrar" : "Criar conta grátis"}
        </button>
      </p>
      <p className="text-xs text-gray">
        A mesma conta serve para comprar o curso depois. Usamos seu e-mail para o acesso às aulas. Detalhes na{" "}
        <a href="/privacidade" className="underline">
          política de privacidade
        </a>
        .
      </p>
    </form>
  );
}
