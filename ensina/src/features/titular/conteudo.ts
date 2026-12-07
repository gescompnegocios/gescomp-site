/**
 * Texto da página /privacidade/seus-direitos (direitos do titular, LGPD art. 18) e rótulos dos pedidos.
 * Linguagem simples e curta. Não depende de dado da empresa que ainda não foi definido.
 */
export const PRAZO_DE_RESPOSTA_DIAS = 15

export const TIPOS_DE_PEDIDO = [
  { id: 'confirmacao_acesso', rotulo: 'Saber se vocês tratam meus dados e ver quais são' },
  { id: 'correcao', rotulo: 'Corrigir dados errados ou desatualizados' },
  { id: 'exclusao', rotulo: 'Excluir meus dados' },
  { id: 'portabilidade', rotulo: 'Levar meus dados para outro serviço (portabilidade)' },
  { id: 'compartilhamento', rotulo: 'Saber com quem meus dados foram compartilhados' },
  { id: 'revogacao_consentimento', rotulo: 'Retirar um consentimento que dei' },
  { id: 'outro', rotulo: 'Outro pedido sobre meus dados' },
] as const

export type TipoDePedido = (typeof TIPOS_DE_PEDIDO)[number]['id']

export const rotuloDoTipo = (tipo: string): string =>
  TIPOS_DE_PEDIDO.find((t) => t.id === tipo)?.rotulo ?? 'Outro pedido'

export const CONTEUDO_SEUS_DIREITOS = {
  titulo: 'Seus direitos sobre seus dados',
  introducao:
    'A Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018, art. 18) garante a você, titular dos dados, alguns direitos. Aqui você vê quais são e pode fazer seu pedido, sem custo.',
  direitos: [
    'Confirmar se tratamos dados seus.',
    'Acessar os dados que temos sobre você.',
    'Corrigir dados incompletos, errados ou desatualizados.',
    'Pedir anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados fora da lei.',
    'Levar seus dados para outro serviço (portabilidade).',
    'Pedir a eliminação dos dados que tratamos com o seu consentimento.',
    'Saber com quem compartilhamos seus dados.',
    'Saber que você pode não dar o consentimento e o que acontece se não der.',
    'Retirar o consentimento quando quiser.',
  ],
  prazo: [
    `Respondemos em até ${PRAZO_DE_RESPOSTA_DIAS} dias, contados do pedido (LGPD, art. 19). O pedido é gratuito.`,
    'Cada pedido recebe um número de protocolo. Se não pudermos atender, explicamos o motivo.',
    'Para proteger você, podemos pedir informações que confirmem que você é a pessoa titular dos dados. Usamos isso só para essa conferência.',
    'Quando corrigimos, eliminamos, anonimizamos ou bloqueamos algo, avisamos os fornecedores que receberam o dado. Alguns (e-mail, Zoom, cópias de segurança) têm prazos próprios, e dizemos quais no retorno do pedido.',
  ],
  aluno:
    'Se você é aluno(a), pode ver e baixar seus dados e corrigir seu perfil direto em "Meus dados", na área do aluno. O arquivo traz perfil, contratações, encontros, lista de materiais e aceites. As respostas do questionário, as anotações da GESCOMP e o registro de e-mails não estão nele: peça a cópia completa pelo formulário abaixo. Este serviço é só para maiores de 18 anos.',
  canal: {
    titulo: 'Quem responde',
    texto:
      'A responsável pelo canal é a Gabriela Vieira. Quando um pedido chega por esta página, o sistema avisa a responsável por e-mail. Você também pode escrever para escritoriogescomp@gmail.com. A GESCOMP não nomeou encarregado formal e mantém este canal (Resolução CD/ANPD nº 2/2022, art. 11).',
  },
  exclusao: {
    titulo: 'Excluir seus dados',
    itens: [
      'Conta de aluno, sem crédito livre: peça em "Excluir conta", na área do aluno (a exclusão segue o fluxo normal).',
      'Conta de aluno, com crédito livre (encontro pago que você ainda não usou nem marcou): em até 7 dias da compra, você pede o reembolso dos créditos não usados e a exclusão; depois de 7 dias, você usa os créditos ou renuncia a eles, sem reembolso, confirmando na tela. As regras estão nas Regras da mentoria.',
      'Quem só preencheu o questionário: peça pelo formulário abaixo. Excluímos a sua ficha, os links de cadastro e os seus aceites. O registro de envio de e-mails continua, sem o seu endereço e sem o assunto. Se não for possível na hora (por exemplo, há pedido de pagamento ligado à ficha), explicamos o motivo e o próximo passo.',
      'Guardamos só o que a lei ou um prazo de defesa exigir (LGPD, art. 16), como o registro financeiro sem dado pessoal desnecessário. Cada exclusão fica registrada, sem copiar o dado apagado.',
    ],
  },
  formulario: {
    titulo: 'Faça seu pedido',
    ajudaEmail: 'Use o e-mail que você informou à GESCOMP, para conseguirmos localizar seus dados.',
    sucesso: (protocolo: string) =>
      `Pedido recebido. Seu protocolo é ${protocolo}. Respondemos em até ${PRAZO_DE_RESPOSTA_DIAS} dias, pelo e-mail informado.`,
  },
  anpd: 'Se achar que seu pedido não foi atendido, você pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD), em gov.br/anpd.',
} as const
