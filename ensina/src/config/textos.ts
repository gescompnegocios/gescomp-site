import { METADADOS_PRIVACIDADE, METADADOS_REGRAS } from './metadados-legais.ts'

/**
 * Textos das páginas /regras e /privacidade, num só lugar para editar com facilidade.
 *
 * COMO EDITAR
 * - Cada documento tem seções com `titulo`, `paragrafos` (texto corrido) e/ou `itens` (lista).
 * - Dentro de qualquer texto: `**negrito**` e `[texto do link](destino)`. O destino pode ser
 *   um caminho do app (`/privacidade`), `mailto:...` ou `https://...`.
 * - `aDefinir` marca um ponto que a GESCOMP ainda não decidiu. Aparece na página como
 *   "A definir com a GESCOMP". NUNCA preencha com uma regra inventada: só com a decisão dela.
 *
 * SITUAÇÃO: os dois documentos são MINUTAS PROVISÓRIAS. O texto final virá da revisão jurídica
 * (tarefas T-023 a T-026) e das respostas da GESCOMP (P2). Quando o texto final entrar, troque
 * `situacao` para 'final' e atualize `atualizadoEm`.
 *
 * Dados da empresa: só os que já são públicos no rodapé do site contábil e no pacote do cliente.
 */

export type SecaoDeTexto = {
  /** Âncora da seção (sem espaços). */
  id: string
  titulo: string
  paragrafos?: readonly string[]
  itens?: readonly string[]
  /** Parágrafos mostrados depois da lista de `itens`. */
  depois?: readonly string[]
  /** Se preenchido, a seção mostra "A definir com a GESCOMP" com esta explicação. */
  aDefinir?: string
}

export type DocumentoLegal = {
  titulo: string
  /** Descrição para buscadores (meta description). */
  descricao: string
  situacao: 'minuta' | 'final'
  /** Aviso de minuta mostrado no topo enquanto `situacao` for 'minuta'. */
  avisoDeMinuta: string
  /** Data da última atualização, no formato dd/mm/aaaa. */
  atualizadoEm: string
  introducao: readonly string[]
  secoes: readonly SecaoDeTexto[]
}

/* ------------------------------------------------------------------------------------------ */
/* Regras da mentoria                                                                          */
/* ------------------------------------------------------------------------------------------ */

export const REGRAS: DocumentoLegal = {
  ...METADADOS_REGRAS,
  situacao: 'minuta',
  avisoDeMinuta:
    'Texto provisório (minuta). Os pontos marcados como [A DEFINIR] ainda não têm regra definida e serão preenchidos antes da versão final.',
  atualizadoEm: '19/11/2026',
  introducao: [
    'Estas são as regras da mentoria contábil individual da GESCOMP Ensina. Elas valem para quem contrata a mentoria e se cadastra na área do aluno.',
  ],
  secoes: [
    {
      id: 'formatos',
      titulo: 'Formatos',
      paragrafos: [
        'A mentoria pode ser contratada em **1, 2 ou 4 encontros**. Cada encontro dura **1h30**.',
        'O assunto de cada encontro é combinado com a GESCOMP antes do agendamento.',
      ],
    },
    {
      id: 'pagamento',
      titulo: 'Pagamento',
      paragrafos: [
        'O pagamento é combinado diretamente com a GESCOMP, pelo WhatsApp, com Pix ou cartão. Ele é feito antes do seu cadastro na área do aluno, e esta plataforma não recebe pagamentos.',
        'Não há mensalidade.',
      ],
    },
    {
      id: 'agendamento',
      titulo: 'Agendamento',
      paragrafos: [
        'Depois do cadastro, você escolhe um dos horários disponíveis na sua área do aluno. A marcação deve ser feita **em até 7 dias após o cadastro**.',
      ],
      aDefinir: 'O que acontece quando o prazo de 7 dias para marcar termina sem agendamento.',
    },
    {
      id: 'encontro',
      titulo: 'O encontro',
      paragrafos: [
        'O encontro é **individual, ao vivo e online, pelo Zoom**, e é direcionado à sua necessidade. Ele **não é gravado**.',
      ],
    },
    {
      id: 'material',
      titulo: 'Material',
      paragrafos: [
        'Depois do encontro, a GESCOMP prepara um material com o conteúdo trabalhado com você. Ele é entregue **em até 7 dias após o encontro**, na sua área do aluno, e você recebe um aviso por e-mail.',
        'O material é seu, para relembrar e consultar sempre que precisar.',
      ],
      aDefinir: 'Regras de uso e de compartilhamento do material com outras pessoas.',
    },
    {
      id: 'remarcacao',
      titulo: 'Remarcação',
      aDefinir: 'Prazo e condições para remarcar um encontro.',
    },
    {
      id: 'falta',
      titulo: 'Falta sem aviso',
      aDefinir: 'O que acontece quando o aluno não comparece e não avisa.',
    },
    {
      id: 'cancelamento',
      titulo: 'Cancelamento e reembolso',
      aDefinir: 'Condições para cancelar a mentoria e para eventual reembolso.',
    },
    {
      id: 'dados',
      titulo: 'Seus dados pessoais',
      paragrafos: [
        'Veja como usamos seus dados no atendimento, na área do aluno e na mentoria na [política de privacidade](/privacidade).',
      ],
    },
  ],
}

/* ------------------------------------------------------------------------------------------ */
/* Política de privacidade                                                                     */
/* ------------------------------------------------------------------------------------------ */

export const PRIVACIDADE: DocumentoLegal = {
  ...METADADOS_PRIVACIDADE,
  situacao: 'minuta',
  avisoDeMinuta:
    'A identificação jurídica da operação de mentoria está em confirmação. Enquanto esta minuta está em revisão, Gabriela Vieira recebe os pedidos pelo canal indicado abaixo.',
  atualizadoEm: '09/12/2026',
  introducao: [
    'Este aviso acompanha sua jornada na GESCOMP Ensina, da primeira pergunta sobre a mentoria ao acesso à agenda e aos materiais. Você pode consultar a oferta sem criar conta.',
  ],
  secoes: [
    {
      id: 'quem-somos',
      titulo: 'Quem atende você',
      paragrafos: [
        'GESCOMP Ensina é a marca da mentoria contábil individual com Gabriela Vieira. A empresa responsável pela oferta dos cursos usa o nome Connect Negócios. Para assuntos sobre os seus dados na mentoria, escreva para [gescompnegocios@gmail.com](mailto:gescompnegocios@gmail.com). O [aviso do escritório contábil](/privacidade/institucional) descreve o uso do site institucional.',
        'Identificação do controlador da mentoria (nome ou razão social e CNPJ, quando aplicável): [A DEFINIR]. Papel da Connect Negócios no tratamento dos dados da mentoria: [A DEFINIR].',
      ],
    },
    {
      id: 'dados-coletados',
      titulo: 'O que usamos em cada etapa',
      itens: [
        '**Ao pedir informações.** Usamos o nome e os contatos que você informa para responder. As respostas sobre formação, momento profissional, CRC, tema e dificuldades ajudam a encaminhar o atendimento. Conforme o questionário, as respostas também podem determinar o próximo passo exibido. Você pode falar com Gabriela para pedir esclarecimento ou revisão de uma decisão exclusivamente automatizada que afete seus interesses.',
        '**Ao criar sua conta.** O cadastro pede dados de contato e perfil profissional e registra a ciência das regras e da política. CPF, data de nascimento, instituição de ensino e CRC podem ficar em branco. O serviço de autenticação cuida da senha e da recuperação de acesso.',
        '**Durante a mentoria.** Usamos o formato contratado, o registro da contratação, os horários marcados ou remarcados e os materiais ligados ao seu cadastro para organizar os encontros e liberar seus arquivos. Os e-mails de serviço podem incluir convites, recuperação de senha e avisos sobre a agenda ou o material.',
      ],
    },
    {
      id: 'bases-legais',
      titulo: 'Por que podemos usar esses dados',
      paragrafos: [
        'Quando você pede uma proposta ou contrata a mentoria, usamos os dados necessários para responder ao pedido e executar o contrato. Registros que a lei exige são mantidos para cumprir a obrigação correspondente. Em uma disputa, podemos conservar o necessário para exercer ou defender direitos.',
        'Medidas para proteger contas e evitar envios abusivos podem se apoiar no legítimo interesse, respeitados a necessidade e os seus direitos. Quando uma finalidade depender do seu consentimento, a escolha deve ser específica e você pode revogá-la. A ciência desta política no cadastro não autoriza publicidade.',
      ],
    },
    {
      id: 'pixel-e-cookies',
      titulo: 'O que fica no navegador e como identificamos a origem',
      paragrafos: [
        'O navegador pode manter a sessão de login e, na aba do questionário, guardar respostas temporárias para você continuar de onde parou. Em computador compartilhado, saia da conta ao terminar.',
        'Quando você chega por um link de campanha, a plataforma pode guardar na sessão os parâmetros do anúncio, o identificador de clique e a página de origem. Esses dados podem acompanhar seu pedido. Um identificador pode passar a se relacionar com você quando associado ao seu cadastro. Você pode consultar pelo nosso canal quais informações de origem foram recebidas.',
      ],
    },
    {
      id: 'medicao',
      titulo: 'Medição de anúncios',
      paragrafos: [
        'O Meta Pixel não foi observado na página inicial nem neste aviso na verificação de 9 de dezembro de 2026. Os parâmetros que acompanham um link de campanha podem existir mesmo sem o Pixel. Caso a GESCOMP adote rastreadores de publicidade, a ativação requer uma revisão das escolhas oferecidas a você e deste aviso.',
      ],
    },
    {
      id: 'fornecedores',
      titulo: 'Quem participa do atendimento',
      paragrafos: [
        'O Supabase dá suporte ao login, ao banco de dados e aos arquivos. A Cloudflare entrega as páginas. O envio de mensagens de serviço pode passar pelo Resend. Se você conversar pelo WhatsApp, enviar um e-mail ou participar de um encontro pelo Zoom, o serviço escolhido também trata dados necessários à comunicação, como seu contato ou nome de exibição.',
        'Prestadores de hospedagem, comunicação e suporte podem processar dados fora do Brasil. Você pode pedir informações sobre os destinatários, os países envolvidos e as garantias aplicáveis à transferência.',
        'Países de destino e garantias de transferência aplicáveis aos prestadores: [A DEFINIR].',
      ],
    },
    {
      id: 'seguranca',
      titulo: 'Como protegemos o acesso',
      paragrafos: [
        'A área do aluno exige login. O acesso aos materiais depende das permissões do cadastro e pode usar links com validade limitada. Para entregar as páginas e manter a segurança, os serviços técnicos podem processar endereço IP, dados do navegador e registros de acesso.',
      ],
    },
    {
      id: 'retencao',
      titulo: 'Por quanto tempo guardamos os dados',
      paragrafos: [
        'Enquanto atendemos ao seu pedido ou prestamos o serviço, usamos as informações necessárias para dar continuidade a ele. Depois, a conservação depende de uma finalidade que ainda exista, como cumprir uma obrigação fiscal ou resguardar direitos durante o prazo aplicável. Encerrada a finalidade, os dados devem ser eliminados ou anonimizados, salvo hipótese legal de conservação. Você pode perguntar qual critério se aplica ao seu caso pelo canal abaixo.',
        'Prazos de conservação por categoria de dados: [A DEFINIR].',
      ],
    },
    {
      id: 'direitos',
      titulo: 'Como exercer seus direitos',
      paragrafos: [
        'Gabriela Vieira recebe os pedidos de privacidade pelo e-mail [gescompnegocios@gmail.com](mailto:gescompnegocios@gmail.com). Informe o serviço que usou e o que deseja consultar ou corrigir. Evite enviar senhas, documentos ou dados de terceiros no primeiro contato.',
        'Você pode saber se tratamos seus dados, acessar uma cópia, corrigir informações e saber com quem as compartilhamos. Pode pedir a portabilidade, conforme a regulamentação, e a anonimização, o bloqueio ou a eliminação de dados excessivos, desnecessários ou tratados em desacordo com a lei. Quando o tratamento depende do seu consentimento, você pode recusá-lo, saber as consequências, revogá-lo e pedir a eliminação dos dados, respeitadas as hipóteses legais de conservação.',
        'O pedido é gratuito. Podemos pedir o mínimo necessário para confirmar sua identidade. Para confirmação ou acesso, a LGPD prevê uma resposta simplificada imediata ou uma declaração completa em até 15 dias a partir do pedido. Se não pudermos atender ao que você pediu, explicaremos o motivo. Se a questão continuar em aberto, você pode [recorrer à ANPD](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados-1/direito-dos-titulares).',
      ],
    },
  ],
}
