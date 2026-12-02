import Link from "next/link";
import { brl, PARCELAS_MAX, parcela, VENDEDOR } from "@/lib/loja/catalogo";

/** Caixa de preço com um botão só (o CTA da página). */
export function CaixaPreco(props: { preco: number; href: string; botao: string; garantia?: string; nota?: string }) {
  return (
    <div className="glass-card border border-brand/40">
      <p className="text-xs font-bold tracking-[3px] text-gray uppercase">Investimento</p>
      <p className="font-heading text-4xl font-bold text-foreground mt-2">{brl(props.preco)}</p>
      <p className="text-sm text-gray mb-5">
        à vista no Pix ou {parcela(props.preco)} no cartão
      </p>
      <Link
        href={props.href}
        data-track="cta_produto_clicado"
        className="block text-center text-sm font-bold text-white bg-brand px-6 py-3.5 rounded-lg no-underline hover:bg-brand-bright"
      >
        {props.botao}
      </Link>
      {props.garantia && <p className="text-xs text-gray mt-4">{props.garantia}</p>}
      {props.nota && <p className="text-xs text-gray mt-2">{props.nota}</p>}
      <p className="text-[11px] text-gray/80 mt-4">Pagamento processado pelo Asaas. Só Pix e cartão, em até {PARCELAS_MAX}x.</p>
    </div>
  );
}

export function DadosVendedor() {
  return (
    <p className="text-xs text-gray">
      {VENDEDOR.razao ? (
        <>
          Venda e cobrança: {VENDEDOR.razao}
          {VENDEDOR.cnpj ? ` — CNPJ ${VENDEDOR.cnpj}` : ""}. Atendimento:{" "}
        </>
      ) : (
        "Atendimento: "
      )}
      contato@andersdev.com.br · Rua Uruguai, 679, sala 201, Passo Fundo/RS. Dúvidas sobre compra, acesso e reembolso:{" "}
      <Link href="/ajuda" className="underline">
        ajuda
      </Link>
      .
    </p>
  );
}

export function ListaChecks({ itens }: { itens: string[] }) {
  return (
    <ul className="space-y-2">
      {itens.map((i) => (
        <li key={i} className="flex gap-3 text-gray leading-relaxed">
          <span aria-hidden="true" className="text-brand font-bold">✓</span>
          <span>{i}</span>
        </li>
      ))}
    </ul>
  );
}
