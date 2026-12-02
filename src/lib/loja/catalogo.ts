/**
 * O que está à venda: cursos (src/data/cursos) e pacotes de projeto.
 *
 * Preço do pacote = piso da faixa da tabela pública (calcularEstimativa, sem
 * integração e prazo padrão) para o escopo listado em custos-tipos. Nenhum
 * preço é digitado aqui; nada sobe em relação à tabela.
 */

import { paginasCusto } from "@/data/custos";
import { listarCursos, getCurso } from "@/lib/cursos";

export const PARCELAS_MAX = 12;
export const TERMOS_VERSAO = "2026-12-01";
export const GARANTIA_CURSO_DIAS = 7;

/** Vendedor que aparece no checkout = titular da conta Asaas que cobra. */
export const VENDEDOR = {
  razao: process.env.VENDEDOR_RAZAO_SOCIAL || "",
  cnpj: process.env.VENDEDOR_CNPJ || "",
};

export interface Produto {
  tipo: "curso" | "projeto";
  slug: string;
  nome: string;
  preco: number;
  href: string;
  resumo: string;
}

export function pacotes() {
  return paginasCusto
    .filter((p) => p.kind === "tipo" && p.gate.aprovado)
    .map((p) => ({
      slug: p.tipo.slug,
      nome: p.tipo.nome,
      preco: p.preco.min,
      faixa: p.preco.faixa,
      tipo: p.tipo,
      fonte: p.preco.fonte,
      atualizadoEm: p.preco.atualizadoEm,
    }));
}

export function getPacote(slug: string) {
  return pacotes().find((p) => p.slug === slug);
}

export function produto(tipo: string, slug: string): Produto | undefined {
  if (tipo === "curso") {
    const c = getCurso(slug);
    return c ? { tipo: "curso", slug, nome: c.titulo, preco: c.preco, href: `/cursos/${slug}`, resumo: c.subtitulo } : undefined;
  }
  if (tipo === "projeto") {
    const p = getPacote(slug);
    return p ? { tipo: "projeto", slug, nome: `${p.nome} — pacote essencial`, preco: p.preco, href: `/contratar/${slug}`, resumo: p.tipo.prazoTipico } : undefined;
  }
  return undefined;
}

export function todosProdutos(): Produto[] {
  return [
    ...listarCursos().map((c) => produto("curso", c.slug)!),
    ...pacotes().map((p) => produto("projeto", p.slug)!),
  ];
}

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Parcela sem juros para exibição (o Asaas divide o total em até 12x). */
export function parcela(valor: number, n = PARCELAS_MAX): string {
  return `${n}x de ${(valor / n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`;
}
