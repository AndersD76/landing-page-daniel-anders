import { timingSafeEqual } from "node:crypto";
import { verifyAdminCookie } from "@/lib/security";

/**
 * Acesso ao painel de crescimento: sessão do /admin (cookie) OU a chave de
 * serviço ADMIN_API_KEY no cabeçalho X-Admin-Key — é assim que o Prospecta
 * (aba Crescimento) busca o painel e repassa as ações.
 */
export function chaveServicoValida(chave: string | null | undefined): boolean {
  const esperada = process.env.ADMIN_API_KEY;
  if (!esperada || esperada.length < 32 || !chave) return false;
  const a = Buffer.from(chave);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function adminAutorizado(cookie: string | undefined, chave: string | null): { ok: boolean; viaChave: boolean } {
  if (chaveServicoValida(chave)) return { ok: true, viaChave: true };
  return { ok: verifyAdminCookie(cookie), viaChave: false };
}
