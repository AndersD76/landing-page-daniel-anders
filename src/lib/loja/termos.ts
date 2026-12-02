import { GARANTIA_CURSO_DIAS, PARCELAS_MAX, TERMOS_VERSAO } from "./catalogo";

/** Termos mostrados no checkout e aceitos com data e versão (pedidos.termos_versao). */
export function termosCurso(): string[] {
  return [
    "Acesso ao curso por 12 meses a partir da confirmação do pagamento, com quiz, prova final e certificado digital ao atingir 70%.",
    `Garantia de ${GARANTIA_CURSO_DIAS} dias: o reembolso integral é pedido pelo próprio aluno em "Meus cursos" e devolvido pelo mesmo meio de pagamento; o acesso ao curso é encerrado.`,
    `Pagamento à vista no Pix ou no cartão em até ${PARCELAS_MAX}x, processado pelo Asaas. Os dados do cartão não passam pelo nosso servidor.`,
    "O conteúdo é de uso individual; não é permitido compartilhar o acesso.",
    `Versão dos termos: ${TERMOS_VERSAO}.`,
  ];
}

export function termosProjeto(escopo: string[], naoEntra: string[], prazo: string): string[] {
  return [
    `Escopo contratado: ${escopo.join("; ")}.`,
    `Fora do escopo (orçado à parte, se você quiser): ${naoEntra.join("; ")}.`,
    `Prazo de referência: ${prazo} O prazo conta a partir do briefing respondido e do material (textos, fotos, acessos) entregue.`,
    `Pagamento integral na contratação, no Pix ou no cartão em até ${PARCELAS_MAX}x, processado pelo Asaas.`,
    "Arrependimento: compra feita pela internet pode ser desistida em até 7 dias da contratação, com devolução integral (Código de Defesa do Consumidor, art. 49).",
    "Ao final, o domínio, a hospedagem contratada em seu nome e o código-fonte ficam com você. Correções de defeitos do que foi entregue por 30 dias após a publicação.",
    `Versão dos termos: ${TERMOS_VERSAO}.`,
  ];
}
