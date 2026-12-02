import type { Metadata } from "next";
import Link from "next/link";
import { PaginaInstitucional } from "@/components/institucional/PaginaInstitucional";
import { DadosVendedor } from "@/components/loja/Blocos";
import { GARANTIA_CURSO_DIAS, PARCELAS_MAX } from "@/lib/loja/catalogo";
import { SITE_URL } from "@/data/autor";

export const metadata: Metadata = {
  title: { absolute: "Ajuda: compra, acesso, reembolso | AndersDev" },
  description: "Respostas sobre pagamento no Pix e cartão, acesso aos cursos, certificado, garantia de 7 dias, reembolso e contratação de projetos.",
  alternates: { canonical: `${SITE_URL}/ajuda` },
};

const PERGUNTAS: Array<{ p: string; r: React.ReactNode; texto: string }> = [
  {
    p: "Quais formas de pagamento são aceitas?",
    texto: `Pix à vista ou cartão de crédito em até ${PARCELAS_MAX}x. O pagamento é processado pelo Asaas; os dados do cartão são digitados na página segura dele.`,
    r: <>Pix à vista ou cartão de crédito em até {PARCELAS_MAX}x. O pagamento é processado pelo Asaas; os dados do cartão são digitados na página segura dele, não no nosso site.</>,
  },
  {
    p: "Paguei. Quando o curso é liberado?",
    texto: "No Pix, em instantes depois do pagamento; no cartão, assim que a operadora aprovar. A página do pedido se atualiza sozinha e o acesso chega por e-mail.",
    r: <>No Pix, em instantes depois do pagamento; no cartão, assim que a operadora aprovar. A página do pedido se atualiza sozinha e o acesso também chega por e-mail.</>,
  },
  {
    p: "Como entro no curso?",
    texto: "Em Meus cursos, com o e-mail e a senha criados na compra.",
    r: <>Em <Link href="/cursos/meus-cursos">Meus cursos</Link>, com o e-mail e a senha criados na compra.</>,
  },
  {
    p: "Por quanto tempo tenho acesso?",
    texto: "12 meses a partir da confirmação do pagamento, com todas as aulas, materiais, quiz e certificado.",
    r: <>12 meses a partir da confirmação do pagamento, com todas as aulas, materiais, quiz e certificado.</>,
  },
  {
    p: "Tem certificado?",
    texto: "Sim. Ao atingir 70% na prova final, o certificado digital sai com um código de verificação público.",
    r: <>Sim. Ao atingir 70% na prova final, o certificado digital sai com um código de verificação público.</>,
  },
  {
    p: "Como funciona a garantia dos cursos?",
    texto: `Até ${GARANTIA_CURSO_DIAS} dias depois do pagamento, você pede o reembolso em Meus cursos com um clique. O valor volta pelo mesmo meio de pagamento e o acesso é encerrado.`,
    r: <>Até {GARANTIA_CURSO_DIAS} dias depois do pagamento, você pede o reembolso em <Link href="/cursos/meus-cursos">Meus cursos</Link> com um clique. O valor volta pelo mesmo meio de pagamento e o acesso é encerrado. Não é preciso explicar o motivo.</>,
  },
  {
    p: "Contratei um projeto. E agora?",
    texto: "O próximo passo é o briefing, no link da confirmação. O prazo do pacote conta a partir do briefing respondido e do material entregue.",
    r: <>O próximo passo é o briefing, no link da página do pedido e do e-mail de confirmação. O prazo do pacote conta a partir do briefing respondido e do material (textos, fotos, acessos) entregue.</>,
  },
  {
    p: "Posso desistir de um projeto contratado?",
    texto: "Compra pela internet pode ser desistida em até 7 dias da contratação, com devolução integral (Código de Defesa do Consumidor, art. 49).",
    r: <>Compra pela internet pode ser desistida em até 7 dias da contratação, com devolução integral (Código de Defesa do Consumidor, art. 49). Basta abrir a página do pedido (link do e-mail de confirmação) e clicar em "desistir com devolução integral".</>,
  },
  {
    p: "O pacote não cobre o que eu preciso. O que faço?",
    texto: "Monte o escopo na calculadora de site ou de app: ela mostra a faixa de preço com integrações e prazo.",
    r: <>Monte o escopo na <Link href="/calculadora-site">calculadora de site</Link> ou na <Link href="/calculadora-app">de app</Link>: ela mostra a faixa de preço com integrações e prazo.</>,
  },
  {
    p: "Como paro de receber e-mails?",
    texto: "Todo e-mail de conteúdo tem um link de descadastro no rodapé. Um clique e pronto.",
    r: <>Todo e-mail de conteúdo tem um link de descadastro no rodapé. Um clique e pronto.</>,
  },
];

export default function Page() {
  return (
    <PaginaInstitucional
      h1="Ajuda"
      rotulo="Ajuda"
      jsonLd={[
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: PERGUNTAS.map((x) => ({ "@type": "Question", name: x.p, acceptedAnswer: { "@type": "Answer", text: x.texto } })),
        },
      ]}
    >
      <p>Respostas sobre compra, acesso, certificado, garantia e contratação de projetos.</p>
      <h2>Perguntas frequentes</h2>
      {PERGUNTAS.map((x) => (
        <div key={x.p}>
          <h3 className="font-bold text-foreground mt-6 mb-1">{x.p}</h3>
          <p>{x.r}</p>
        </div>
      ))}
      <div className="mt-10">
        <DadosVendedor />
      </div>
    </PaginaInstitucional>
  );
}
