export interface EmailSequencia {
  dia: number;
  assunto: string;
  previa: string;
  paragrafos: string[];
  cta?: { texto: string; href: string };
}


export const SEQUENCIAS: Record<string, EmailSequencia[]> = {
  "custo-projeto": [
    {
      dia: 2,
      assunto: "Escopo, prazo e preço fechados: o próximo passo",
      previa: "Tudo o que você precisa para decidir está na página: pacotes de site, loja, app e sistema.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "Na página do pacote estão o escopo completo, o que fica de fora, o prazo e o preço. Você paga no site, no Pix ou no cartão em até 12 vezes, e o projeto começa com o briefing que você preenche logo depois da compra.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Ver pacotes com preço fechado", href: "/contratar" },
    },
  ],
  "sites": [
    {
      dia: 2,
      assunto: "Escopo, prazo e preço fechados: o próximo passo",
      previa: "Tudo o que você precisa para decidir está na página: o site institucional.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "Na página do pacote estão o escopo completo, o que fica de fora, o prazo e o preço. Você paga no site, no Pix ou no cartão em até 12 vezes, e o projeto começa com o briefing que você preenche logo depois da compra.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Contratar o site institucional", href: "/contratar/site-institucional" },
    },
  ],
  "seo-google": [
    {
      dia: 2,
      assunto: "Escopo, prazo e preço fechados: o próximo passo",
      previa: "Tudo o que você precisa para decidir está na página: um site institucional rápido e pronto para o Google.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "Na página do pacote estão o escopo completo, o que fica de fora, o prazo e o preço. Você paga no site, no Pix ou no cartão em até 12 vezes, e o projeto começa com o briefing que você preenche logo depois da compra.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Contratar um site pronto para o Google", href: "/contratar/site-institucional" },
    },
  ],
  "ecommerce": [
    {
      dia: 2,
      assunto: "Escopo, prazo e preço fechados: o próximo passo",
      previa: "Tudo o que você precisa para decidir está na página: a loja virtual própria.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "Na página do pacote estão o escopo completo, o que fica de fora, o prazo e o preço. Você paga no site, no Pix ou no cartão em até 12 vezes, e o projeto começa com o briefing que você preenche logo depois da compra.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Contratar a loja virtual", href: "/contratar/ecommerce" },
    },
  ],
  "aplicativos": [
    {
      dia: 2,
      assunto: "Escopo, prazo e preço fechados: o próximo passo",
      previa: "Tudo o que você precisa para decidir está na página: o app mobile.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "Na página do pacote estão o escopo completo, o que fica de fora, o prazo e o preço. Você paga no site, no Pix ou no cartão em até 12 vezes, e o projeto começa com o briefing que você preenche logo depois da compra.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Contratar o app", href: "/contratar/app-mobile" },
    },
  ],
  "sistemas-gestao": [
    {
      dia: 2,
      assunto: "Escopo, prazo e preço fechados: o próximo passo",
      previa: "Tudo o que você precisa para decidir está na página: o sistema web sob medida.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "Na página do pacote estão o escopo completo, o que fica de fora, o prazo e o preço. Você paga no site, no Pix ou no cartão em até 12 vezes, e o projeto começa com o briefing que você preenche logo depois da compra.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Contratar o sistema web", href: "/contratar/mvp-saas" },
    },
  ],
  "automacao-integracao": [
    {
      dia: 2,
      assunto: "O próximo passo, no seu ritmo",
      previa: "Tudo o que você precisa para decidir está na página: o curso Automação de processos com IA.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "O curso tem a primeira aula liberada para você experimentar antes de comprar e garantia de 7 dias: se não servir, você pede o reembolso em \"Meus cursos\", sem precisar falar com ninguém.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Conhecer o curso de automação com IA", href: "/cursos/automacao-de-processos-com-ia" },
    },
  ],
  "lgpd-legal": [
    {
      dia: 2,
      assunto: "O próximo passo, no seu ritmo",
      previa: "Tudo o que você precisa para decidir está na página: o curso IA com segurança: LGPD e regras de uso.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "O curso tem a primeira aula liberada para você experimentar antes de comprar e garantia de 7 dias: se não servir, você pede o reembolso em \"Meus cursos\", sem precisar falar com ninguém.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Conhecer o curso de IA com segurança", href: "/cursos/ia-com-seguranca-lgpd-e-regras-de-uso" },
    },
  ],
  "contratacao-projeto": [
    {
      dia: 2,
      assunto: "Escopo, prazo e preço fechados: o próximo passo",
      previa: "Tudo o que você precisa para decidir está na página: os pacotes com escopo e preço fechados.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "Na página do pacote estão o escopo completo, o que fica de fora, o prazo e o preço. Você paga no site, no Pix ou no cartão em até 12 vezes, e o projeto começa com o briefing que você preenche logo depois da compra.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Ver pacotes com preço fechado", href: "/contratar" },
    },
  ],
  "mini-curso-sistema": [
    {
      dia: 0,
      assunto: "Escopo, prazo e preço fechados: o próximo passo",
      previa: "Tudo o que você precisa para decidir está na página: o sistema web sob medida.",
      paragrafos: [
        "Nos últimos e-mails você viu o método. Se fizer sentido dar o próximo passo agora, ele não depende de reunião nem de esperar resposta.",
        "Na página do pacote estão o escopo completo, o que fica de fora, o prazo e o preço. Você paga no site, no Pix ou no cartão em até 12 vezes, e o projeto começa com o briefing que você preenche logo depois da compra.",
        "Se ainda não for a hora, tudo bem: os conteúdos e as ferramentas gratuitas continuam no site para quando você precisar.",
      ],
      cta: { texto: "Contratar o sistema web", href: "/contratar/mvp-saas" },
    },
  ],
};
