"use client";

import { useEffect } from "react";

/** Guarda o código ?indicacao= para o desconto valer no checkout, mesmo depois de navegar. */
export function GuardarIndicacao() {
  useEffect(() => {
    try {
      const c = new URLSearchParams(window.location.search).get("indicacao");
      if (c && /^IND\d+[0-9A-F]{5}$/i.test(c)) window.localStorage.setItem("indicacao", c.toUpperCase());
    } catch {
      /* storage bloqueado: o desconto vale só se o link for aberto direto no checkout */
    }
  }, []);
  return null;
}
