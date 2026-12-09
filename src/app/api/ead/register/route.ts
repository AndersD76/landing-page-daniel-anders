import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { eadUsers } from "@/lib/db/ead-schema";
import { rateLimit, getClientIp } from "@/lib/security";
import { hashPassword, createToken, setEadCookie } from "@/lib/ead/auth";
import { verifyCsrf } from "@/lib/ead/csrf";
import { executar } from "@/lib/ops/sql";
import { getCurso } from "@/lib/cursos";
import { eq } from "drizzle-orm";

/** Mesma regra do checkout (criarPedido): a senha da conta serve para comprar depois. */
const SENHA_MIN = 8;

export async function POST(req: NextRequest) {
  try {
    const csrfError = verifyCsrf(req);
    if (csrfError) return csrfError;

    const ip = getClientIp(req);

    if (!rateLimit(`ead-register:${ip}`, 5, 60_000)) {
      return NextResponse.json(
        { error: "Muitas tentativas. Tente novamente em 1 minuto." },
        { status: 429 },
      );
    }

    const body = await req.json();
    const { nome, email, senha, telefone, empresa } = body;
    // Consentimento separado e desmarcado por padrão: só `true` explícito conta.
    const consentimentoEmail = body.consentimentoEmail === true;
    // Curso da aula grátis em que a conta nasceu (só slug que existe).
    const origem = typeof body.origem === "string" && getCurso(body.origem) ? `aula-gratis:${body.origem}` : "cadastro";

    if (!nome || typeof nome !== "string" || nome.trim().length < 2) {
      return NextResponse.json(
        { error: "Nome deve ter pelo menos 2 caracteres." },
        { status: 400 },
      );
    }

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "E-mail obrigatório." },
        { status: 400 },
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim()) || email.length > 255 || nome.length > 255) {
      return NextResponse.json(
        { error: "Formato de e-mail inválido." },
        { status: 400 },
      );
    }

    if (!senha || typeof senha !== "string" || senha.length < SENHA_MIN || senha.length > 200) {
      return NextResponse.json(
        { error: `Senha deve ter pelo menos ${SENHA_MIN} caracteres.` },
        { status: 400 },
      );
    }

    const existing = await db
      .select({ id: eadUsers.id })
      .from(eadUsers)
      .where(eq(eadUsers.email, email.trim().toLowerCase()))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Este e-mail já tem conta de aluno. Use \"Já tenho conta\" para entrar." },
        { status: 409 },
      );
    }

    const senhaHash = await hashPassword(senha);

    const [user] = await db
      .insert(eadUsers)
      .values({
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        senhaHash,
        telefone: typeof telefone === "string" ? telefone.trim().slice(0, 50) || null : null,
        empresa: typeof empresa === "string" ? empresa.trim().slice(0, 255) || null : null,
      })
      .returning({
        id: eadUsers.id,
        nome: eadUsers.nome,
        email: eadUsers.email,
        telefone: eadUsers.telefone,
        empresa: eadUsers.empresa,
      });

    // Colunas da migração 2026-12-08 (SQL cru: se o boot ainda não aplicou, a conta segue criada).
    await executar(
      `UPDATE ead_users SET consentimento_email_em = CASE WHEN $2 THEN now() ELSE NULL END, origem = $3 WHERE id = $1`,
      [user.id, consentimentoEmail, origem],
    ).catch((e) => console.error("[ead] consentimento:", e instanceof Error ? e.message : e));
    await executar(
      `INSERT INTO eventos (nome, path, page_type, cluster, props, origem_registro) VALUES ('conta_aluno_criada', '/api/ead/register', 'cadastro', 'cursos', $1, 'servidor')`,
      [JSON.stringify({ origem, consentimento_email: consentimentoEmail })],
    ).catch(() => {});

    const token = createToken(user.id, user.email);
    const response = NextResponse.json({
      success: true,
      message: "Cadastro realizado com sucesso!",
      user,
    });

    setEadCookie(response, token);
    return response;
  } catch (err) {
    console.error("EAD register error:", err);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 },
    );
  }
}
