import type { DocumentoLegal } from './textos.ts'

export const PRIVACIDADE_INSTITUCIONAL: DocumentoLegal = {
  titulo: 'Privacidade no site da GESCOMP',
  descricao:
    'Saiba como o escritório usa os dados de quem acessa o site, pede atendimento ou assiste aos vídeos do Instagram.',
  situacao: 'minuta',
  avisoDeMinuta:
    'Versão em revisão pelo escritório. O canal para pedidos de privacidade está disponível abaixo.',
  atualizadoEm: '09/12/2026',
  introducao: [
    'Você pode ler as páginas de serviços e as notícias sem abrir uma conta. Este aviso explica o que acontece quando você navega pelo site institucional ou decide falar com o escritório.',
  ],
  secoes: [
    {
      id: 'escritorio',
      titulo: 'Quem responde pelo site',
      paragrafos: [
        'O site institucional é da GESCOMP – Gestão Empresarial e Planejamento Contábil Ltda., CNPJ 67.569.857/0001-06. Para a área do aluno e os encontros de mentoria, consulte a [política da GESCOMP Ensina](/privacidade).',
      ],
    },
    {
      id: 'contato',
      titulo: 'Quando você pede atendimento',
      paragrafos: [
        'O formulário prepara uma mensagem de WhatsApp com os campos que você preenche, como nome, telefone, serviço de interesse e sua dúvida. Ao abrir o WhatsApp, a mensagem preparada é encaminhada ao aplicativo. Você decide se a envia ao escritório. Se preferir, também pode usar o e-mail de contato.',
        'Usamos esses dados para responder, preparar uma proposta que você solicitou ou prestar um serviço contratado. Evite incluir senhas, documentos fiscais ou dados de outras pessoas no primeiro contato. Se o serviço contábil exigir documentos, a equipe combinará o canal com você.',
      ],
    },
    {
      id: 'navegacao',
      titulo: 'Vídeos, acessibilidade e serviços externos',
      paragrafos: [
        'A hospedagem pode receber seu endereço IP, horário do acesso e informações do navegador para entregar a página e protegê-la. Quando você se aproxima da seção de vídeos, a página pode carregar conteúdo do Instagram automaticamente. Nesse momento, mesmo antes de apertar o play, seu navegador se conecta à Meta, que pode receber dados técnicos e usar cookies conforme suas configurações.',
        'O recurso de acessibilidade em Libras carrega componentes do serviço VLibras. Ao abrir um mapa, uma avaliação no Google ou um perfil em rede social, você segue para o respectivo serviço. O aviso de privacidade desse serviço também se aplica ao que você fizer nele.',
        'Se você chegar por um anúncio e seguir para a mentoria, o link pode levar consigo os parâmetros da campanha para identificar a origem da visita.',
      ],
    },
    {
      id: 'compartilhamento',
      titulo: 'Uso, acesso e conservação',
      paragrafos: [
        'A equipe que cuida do atendimento e os prestadores de hospedagem e comunicação recebem os dados necessários às respectivas funções. Serviços como WhatsApp, Instagram e e-mail podem envolver tratamento fora do Brasil. Você pode pedir informações sobre destinatários, países e garantias aplicáveis.',
        'Além dos procedimentos solicitados por você, podemos usar dados necessários à segurança do site com base no legítimo interesse, observados os seus direitos. Obrigações legais e defesa de direitos também podem exigir que guardemos determinados registros.',
        'Países de destino e garantias de transferência aplicáveis aos prestadores: [A DEFINIR].',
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
        'Gabriela Vieira recebe os pedidos de privacidade pelo e-mail [escritoriogescomp@gmail.com](mailto:escritoriogescomp@gmail.com). Informe o serviço que usou e o que deseja consultar ou corrigir. Evite enviar senhas, documentos ou dados de terceiros no primeiro contato.',
        'Você pode saber se tratamos seus dados, acessar uma cópia, corrigir informações e saber com quem as compartilhamos. Pode pedir a portabilidade, conforme a regulamentação, e a anonimização, o bloqueio ou a eliminação de dados excessivos, desnecessários ou tratados em desacordo com a lei. Quando o tratamento depende do seu consentimento, você pode recusá-lo, saber as consequências, revogá-lo e pedir a eliminação dos dados, respeitadas as hipóteses legais de conservação.',
        'O pedido é gratuito. Podemos pedir o mínimo necessário para confirmar sua identidade. Para confirmação ou acesso, a LGPD prevê uma resposta simplificada imediata ou uma declaração completa em até 15 dias a partir do pedido. Se não pudermos atender ao que você pediu, explicaremos o motivo. Se a questão continuar em aberto, você pode [recorrer à ANPD](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados-1/direito-dos-titulares).',
      ],
    },
  ],
}
