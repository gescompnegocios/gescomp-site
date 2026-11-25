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

export const DADOS_DA_EMPRESA = {
  razaoSocial: 'GESCOMP - Gestão Empresarial e Planejamento Contábil Ltda',
  cnpj: '67.569.857/0001-06',
  crc: 'CRC 009186/SE',
  email: 'escritoriogescomp@gmail.com',
} as const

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
  titulo: 'Regras da mentoria',
  descricao:
    'Como funciona a mentoria contábil individual da GESCOMP Ensina: encontros de 1h30 ao vivo pelo Zoom, agendamento, material e o que ainda será definido.',
  situacao: 'minuta',
  avisoDeMinuta:
    'Texto provisório (minuta). Os pontos marcados como "A definir com a GESCOMP" ainda não têm regra definida e serão preenchidos antes da versão final.',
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
        'Seus dados pessoais são usados só para o atendimento da mentoria. Veja os detalhes na [política de privacidade](/privacidade).',
      ],
    },
  ],
}

/* ------------------------------------------------------------------------------------------ */
/* Política de privacidade                                                                     */
/* ------------------------------------------------------------------------------------------ */

export const PRIVACIDADE: DocumentoLegal = {
  titulo: 'Política de privacidade',
  descricao:
    'Como a GESCOMP Ensina trata os seus dados pessoais: o que coletamos, para quê, com quem compartilhamos, como funciona o Meta Pixel e como exercer os seus direitos.',
  situacao: 'minuta',
  avisoDeMinuta:
    'Texto provisório (minuta), elaborado com base na Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018). Ele ainda passará por revisão jurídica e pode mudar. Esta minuta não garante, por si só, a adequação à lei.',
  atualizadoEm: '19/11/2026',
  introducao: [
    'Esta política explica, de forma simples, como a GESCOMP Ensina trata os seus dados pessoais quando você responde ao questionário, se cadastra, agenda encontros e recebe materiais.',
  ],
  secoes: [
    {
      id: 'quem-somos',
      titulo: 'Quem é a responsável pelos dados',
      paragrafos: [
        `A responsável pelo tratamento dos seus dados (controladora) é a **${DADOS_DA_EMPRESA.razaoSocial}** (GESCOMP), CNPJ ${DADOS_DA_EMPRESA.cnpj}, ${DADOS_DA_EMPRESA.crc}.`,
        `Para falar sobre os seus dados, escreva para [${DADOS_DA_EMPRESA.email}](mailto:${DADOS_DA_EMPRESA.email}) ou use o WhatsApp da GESCOMP que você usou no seu atendimento.`,
      ],
      aDefinir: 'Nome e contato da pessoa encarregada pelo tratamento de dados (encarregado).',
    },
    {
      id: 'dados-coletados',
      titulo: 'Quais dados coletamos',
      itens: [
        '**Questionário (funil):** suas respostas (perfil, situação do CRC, tema de interesse, dificuldade, prazo), nome, WhatsApp, e-mail, cidade e estado, e a data do aceite desta política.',
        '**Cadastro na área do aluno:** nome, WhatsApp, e-mail, formação e situação profissional, o que você espera da mentoria e a senha (guardada de forma protegida). CPF, data de nascimento, instituição de ensino e CRC são opcionais.',
        '**Contratação:** formato escolhido, e valor, forma e data do pagamento, informados pela GESCOMP. O pagamento em si acontece fora desta plataforma.',
        '**Agenda e atendimento:** encontros marcados (datas, horários e situação), link do Zoom e anotações da GESCOMP sobre o atendimento.',
        '**Materiais:** os arquivos preparados para você e a data de envio.',
        '**Dados técnicos:** o seu IP **não é guardado**: ele é transformado em um código (hash) usado só para limitar envios repetidos e evitar abusos. Também guardamos a origem do anúncio ou do link pelo qual você chegou (parâmetros UTM).',
      ],
    },
    {
      id: 'finalidades',
      titulo: 'Para que usamos os dados',
      itens: [
        'Atender você: responder ao seu interesse e conversar sobre a mentoria.',
        'Criar e manter a sua conta na área do aluno.',
        'Agendar os encontros, realizá-los pelo Zoom e entregar o material.',
        'Enviar e-mails e mensagens sobre a sua mentoria (confirmações, lembretes e avisos de material).',
        'Medir o resultado dos anúncios, sem enviar dados pessoais (veja "Meta Pixel e cookies").',
        'Proteger a plataforma contra abusos e cumprir obrigações legais.',
      ],
    },
    {
      id: 'bases-legais',
      titulo: 'Em que situações a lei permite esse uso',
      paragrafos: [
        'Em geral, usamos os dados para realizar o atendimento que você pediu e para os passos que antecedem a contratação (execução de contrato e procedimentos preliminares, art. 7º, V, da LGPD). Para segurança e prevenção de abusos, podemos usar o legítimo interesse (art. 7º, IX). Quando algo depender da sua escolha, pediremos o seu consentimento (art. 7º, I), e você pode retirá-lo depois.',
        'A definição final da base legal de cada finalidade será confirmada na revisão jurídica deste texto.',
      ],
    },
    {
      id: 'fornecedores',
      titulo: 'Quem trata os dados junto com a GESCOMP',
      paragrafos: [
        'Para a plataforma funcionar, usamos serviços de terceiros, que tratam dados em nome da GESCOMP:',
      ],
      itens: [
        '**Supabase:** banco de dados e login.',
        '**Cloudflare:** hospedagem e entrega do site.',
        '**Resend:** envio dos e-mails.',
        '**Meta:** Meta Pixel, para a medição dos anúncios.',
        '**Zoom:** realização dos encontros.',
      ],
      depois: [
        'Alguns desses serviços podem tratar dados em servidores fora do Brasil. Essa transferência internacional será detalhada na versão final, depois da revisão jurídica.',
      ],
    },
    {
      id: 'pixel-e-cookies',
      titulo: 'Meta Pixel e cookies',
      paragrafos: [
        'A GESCOMP Ensina pode usar o **Meta Pixel**, uma ferramenta da Meta (Facebook e Instagram) que mede quantas pessoas chegam pelos anúncios e se interessam pela mentoria. Quando ele está ativo, a Meta pode receber informações do seu navegador, como endereço IP, tipo de aparelho e as páginas públicas que você visita, e pode usar cookies ou identificadores próprios. O tratamento feito pela Meta segue a política dela.',
        '**Não enviamos à Meta o seu nome, e-mail, WhatsApp ou qualquer dado das suas respostas.** Os eventos enviados são apenas: visita à página, visualização da página da mentoria, envio do questionário, clique para falar pelo WhatsApp e cadastro concluído.',
        'O Pixel não é usado na área do aluno, no painel nem na tela de cadastro.',
        'Nesta fase não há uma faixa de cookies na tela: este aviso é a forma de informar o uso. Você pode bloquear cookies e rastreadores nas configurações do seu navegador ou em extensões, e ajustar as preferências de anúncios na sua conta da Meta.',
        'Além disso, depois do login, o navegador guarda localmente os dados necessários para mantê-lo conectado.',
      ],
    },
    {
      id: 'seguranca',
      titulo: 'Como protegemos os dados',
      paragrafos: [
        'Adotamos medidas como acesso restrito por login, regras que permitem a cada aluno ver apenas os próprios dados, arquivos privados com link de download temporário e IP guardado somente como hash. Nenhum sistema é totalmente livre de riscos, mas trabalhamos para reduzi-los.',
      ],
    },
    {
      id: 'retencao',
      titulo: 'Por quanto tempo guardamos',
      paragrafos: [
        'Guardamos os dados enquanto houver relação com você como aluno(a), ou até um pedido de exclusão. Alguns dados poderão ser mantidos por mais tempo se a lei exigir.',
      ],
    },
    {
      id: 'direitos',
      titulo: 'Seus direitos e como exercê-los',
      paragrafos: [
        'A LGPD garante a você, entre outros direitos: confirmar se tratamos os seus dados e acessá-los; corrigir dados incompletos ou errados; pedir a eliminação de dados tratados com o seu consentimento; pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários; pedir a portabilidade; saber com quem compartilhamos os dados; e retirar o consentimento.',
        `Para exercer qualquer um deles, escreva para [${DADOS_DA_EMPRESA.email}](mailto:${DADOS_DA_EMPRESA.email}) ou fale com a GESCOMP pelo WhatsApp que você usou no seu atendimento. Se preferir, você também pode fazer uma reclamação à Autoridade Nacional de Proteção de Dados (ANPD).`,
      ],
    },
    {
      id: 'mudancas',
      titulo: 'Mudanças nesta política',
      paragrafos: [
        'Podemos atualizar este texto. A data da última atualização aparece no fim da página.',
      ],
    },
  ],
}
