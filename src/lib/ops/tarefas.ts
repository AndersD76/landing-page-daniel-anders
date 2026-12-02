/**
 * Tarefas e decisões do dono que aparecem no painel (e no Prospecta).
 * Cada uma com menos de 10 minutos e o passo a passo de clique.
 * Status em `tarefas_dono` (aberta | feita | adiada).
 */
export interface TarefaDono {
  chave: string;
  titulo: string;
  minutos: number;
  passos: string[];
}

export const TAREFAS: TarefaDono[] = [
  {
    chave: "dominio-sem-www",
    titulo: "Fazer andersdev.com.br (sem www) abrir o site",
    minutos: 8,
    passos: [
      "Hoje quem digita andersdev.com.br sem www vê erro de certificado: o endereço aponta para o Railway, mas não está cadastrado no serviço.",
      "Railway > projeto Landing AndersDev > serviço landing-page-daniel-anders > Settings > Networking > Custom Domain > digite andersdev.com.br > porta 8080 > Add.",
      "O Railway mostra os registros de DNS. Abra registro.br > Entrar > andersdev.com.br > DNS > Editar zona e crie o registro TXT de verificação que ele mostrar. Mantenha o registro A atual.",
      "Quando o Railway marcar o domínio como verificado, o site já manda andersdev.com.br para o www sozinho (o redirecionamento está pronto no código).",
    ],
  },
  {
    chave: "conta-asaas-vendas",
    titulo: "Confirmar a conta que recebe as vendas de cursos e projetos",
    minutos: 3,
    passos: [
      "As vendas do site estão sendo cobradas na mesma conta Asaas da Anders Tech (Anders Consultoria em Gestão Empresarial LTDA), como nos cursos de lá.",
      "Se estiver certo, marque como feita.",
      "Se quiser outra conta: no Asaas da outra empresa, abra Integrações > Chaves de API > Gerar chave, e troque ASAAS_API_KEY, VENDEDOR_RAZAO_SOCIAL e VENDEDOR_CNPJ no Railway (projeto Landing AndersDev > Variables).",
    ],
  },
  {
    chave: "search-console-conta-servico",
    titulo: "Dar acesso do Search Console à conta de serviço",
    minutos: 5,
    passos: [
      "Abra search.google.com/search-console e escolha a propriedade andersdev.com.br.",
      "Configurações > Usuários e permissões > Adicionar usuário.",
      "Cole o e-mail da conta de serviço (client_email do JSON salvo em GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 no Railway) com permissão Completa.",
      "Sem isso o painel não recebe impressões, cliques e posições.",
    ],
  },
  {
    chave: "revisar-rascunhos-juridicos",
    titulo: "Revisar os 13 rascunhos jurídicos parados na fila",
    minutos: 10,
    passos: [
      "Aba Filas deste painel > Revisão de conteúdo.",
      "Leia cada modelo (política de privacidade, termos, contrato, NDA) e marque aprovada ou descartada.",
      "Os aprovados entram na próxima onda de publicação.",
    ],
  },
];
