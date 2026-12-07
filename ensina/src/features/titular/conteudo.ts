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
    `Respondemos em até ${PRAZO_DE_RESPOSTA_DIAS} dias, contados do pedido (LGPD, art. 19).`,
    'Cada pedido recebe um número de protocolo. Se não pudermos atender, explicamos o motivo.',
    'Para proteger você, podemos pedir informações que confirmem que você é a pessoa titular dos dados. Usamos isso só para essa conferência.',
  ],
  aluno:
    'Se você é aluno(a), pode ver e baixar seus dados e corrigir seu perfil direto em "Meus dados", na área do aluno.',
  formulario: {
    titulo: 'Faça seu pedido',
    ajudaEmail: 'Use o e-mail que você informou à GESCOMP, para conseguirmos localizar seus dados.',
    sucesso: (protocolo: string) =>
      `Pedido recebido. Seu protocolo é ${protocolo}. Respondemos em até ${PRAZO_DE_RESPOSTA_DIAS} dias, pelo e-mail informado.`,
  },
  anpd: 'Se achar que seu pedido não foi atendido, você pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD), em gov.br/anpd.',
} as const
