import { VERSOES_LEGAIS } from '../../../supabase/functions/_shared/versoes-legais.ts'
import { DADOS_DA_EMPRESA, METADADOS_PRIVACIDADE } from './metadados-legais.ts'
import type { DocumentoLegal } from './textos-tipos.ts'

/**
 * Política de Privacidade (minuta v0.4, de 07/12/2026), convertida de
 * `juridico/politicas/politica-de-privacidade.md` do pacote do cliente.
 *
 * Os marcadores de pendência (entre colchetes, com A DEFINIR, CONFIRMAR ou PREENCHER) são decisões ou
 * conferências que faltam. NÃO os apague nem os preencha com texto inventado: só com a decisão da GESCOMP
 * ou do advogado. `npm run verificar:textos-legais` lista os que sobraram e BLOQUEIA a publicação.
 * Mudou o texto? Troque versão, data e sha256 em `supabase/functions/_shared/versoes-legais.ts`.
 */
export const PRIVACIDADE: DocumentoLegal = {
  ...METADADOS_PRIVACIDADE,
  versao: VERSOES_LEGAIS.privacidade.versao,
  atualizadoEm: VERSOES_LEGAIS.privacidade.atualizadoEm,
  situacao: 'minuta',
  avisoDeMinuta:
    'Texto provisório (minuta), elaborado com base na Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018). Não é parecer jurídico, não garante, por si só, a adequação do site a qualquer norma e ainda passará por revisão de advogado(a). Os pontos entre colchetes ainda dependem de decisão ou de conferência.',
  introducao: [
    '**[A DEFINIR: razão social e CNPJ da GESCOMP Ensina]** · GESCOMP Ensina · vigência [A DEFINIR: data de vigência]',
    'Esta Política explica, em linguagem simples, como a **GESCOMP Ensina** ("nós") trata os dados pessoais de quem usa https://ensina.gescompnegocios.com.br (o "site"), conforme a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018, LGPD).',
  ],
  secoes: [
    {
      id: 'resumo',
      titulo: '1 Resumo em poucas linhas',
      itens: [
        'Pedimos só o que precisamos para responder seu interesse, marcar os encontros e entregar o material.',
        'O serviço é só para **maiores de 18 anos** (seção 4).',
        'O pagamento não é feito no site. É combinado pelo WhatsApp e feito fora daqui.',
        'O Meta Pixel (medição de anúncios) **só liga se você aceitar**, e você pode mudar de ideia quando quiser (seção 9).',
        'Você vê seus dados e baixa um arquivo com a maior parte deles na área do aluno, e pode pedir correção ou exclusão (seção 11).',
        'O banco de dados fica no Brasil, em São Paulo. Alguns outros fornecedores ficam no exterior (seções 6 e 7).',
        'Conta sem uso há mais de 90 dias, sem crédito livre e sem encontro marcado pode ser excluída por nós (seção 8).',
        'Não vendemos seus dados. [CONFIRMAR: a GESCOMP confirma que não vende nem cede dados a terceiros para uso próprio deles, além dos fornecedores listados.]',
      ],
    },
    {
      id: 'quem-somos',
      titulo: '2 Quem é a responsável pelos dados',
      paragrafos: [
        'A responsável (controladora, LGPD art. 5º) é **[A DEFINIR: razão social e CNPJ da GESCOMP Ensina]**.',
        'Endereço: [A DEFINIR: endereço completo e cidade/UF]. Atividade neste site: mentoria contábil individual, ao vivo pelo Zoom, com a mentora Gabriela Vieira.',
        '[CONFIRMAR: o Adendo 01 cita a Connect Hub nas mentorias. A GESCOMP e o advogado dizem qual empresa é controladora e qual o papel de cada uma; se houver duas, a seção 2 as identifica.]',
        'WhatsApp da mentoria: [A DEFINIR: número oficial das mentorias].',
      ],
    },
    {
      id: 'encarregado',
      titulo: '3 Encarregado ou canal de privacidade',
      paragrafos: [
        'A GESCOMP é a responsável pelos seus dados. Pela Resolução CD/ANPD nº 2/2022 (art. 11), agente de pequeno porte não é obrigado a indicar encarregado, mas mantém um canal de comunicação com o titular. Por isso, **a GESCOMP não nomeou encarregado formal** e mantém este canal. [CONFIRMAR: a GESCOMP se enquadra como agente de pequeno porte e não faz tratamento de alto risco; contador(a) e advogado(a) confirmam.]',
        `**Responsável pelo canal:** Gabriela Vieira. **E-mail:** [${DADOS_DA_EMPRESA.email}](mailto:${DADOS_DA_EMPRESA.email}). Você também pode usar a página [/privacidade/seus-direitos](/privacidade/seus-direitos). Quando um pedido chega por essa página, o sistema avisa a responsável por e-mail, para que o prazo de 15 dias não passe sem ninguém ver.`,
      ],
    },
    {
      id: 'idade',
      titulo: '4 Idade: só para maiores de 18 anos',
      paragrafos: [
        'A mentoria e este site são para pessoas com **18 anos ou mais**. Para enviar o questionário e para se cadastrar, você precisa declarar que tem 18 anos ou mais. O servidor confere a declaração.',
        'Se a declaração faltar ou indicar menos de 18 anos, o pedido é recusado e o dado recusado não é gravado.',
        'No cadastro, a data de nascimento é **opcional**. Se você a informar, o servidor confere se você tem 18 anos ou mais, e ela fica guardada no seu cadastro, onde aparece em "Meus dados". Ela serve a **duas finalidades**, e só a elas: (1) conferir a idade mínima de 18 anos; (2) mostrar à mentora a idade e a faixa etária do público, em estatística interna do painel. Se você não informar, nada muda no seu atendimento. Você pode apagá-la quando quiser em "Meus dados"; depois disso ela sai da estatística. O site **não pede CPF**.',
        'Guardamos também o resultado ("declarou ter 18 anos ou mais"), a data e a versão do texto. [CONFIRMAR: base legal da declaração; advogado(a) confirma.]',
        'A declaração é uma barreira simples, não uma prova de idade. Se você é responsável por alguém menor de 18 anos que enviou dados, avise-nos pelo canal da seção 11: bloqueamos o acesso e eliminamos os dados [A DEFINIR: prazo], guardando só o que a lei exigir. (LGPD, art. 14, a conferir com advogado(a) para o caso concreto.)',
      ],
    },
    {
      id: 'dados',
      titulo: '5 Quais dados tratamos, para quê e com que base',
      paragrafos: [
        'Cada cartão diz o que coletamos, por que, e em qual situação a LGPD (art. 7º) permite.',
      ],
      tabela: {
        colunas: ['Quando', 'Dados', 'Para quê', 'Base legal'],
        linhas: [
          [
            'Questionário (funil)',
            'perfil, situação do CRC, tema (ou outro tema, em texto livre), dificuldade (texto livre), prazo, faixa de investimento, nome, WhatsApp, e-mail, cidade, UF, declaração de 18 anos ou mais',
            'entender seu interesse, qualificar o contato e conversar sobre a mentoria',
            'procedimentos preliminares a contrato (art. 7º, V)',
          ],
          [
            'Questionário: pontuação',
            'pontuação e "qualificado/não", calculadas por regra fixa (seção 5.3)',
            'decidir se a tela final mostra o botão de WhatsApp',
            'procedimentos preliminares a contrato (art. 7º, V)',
          ],
          [
            'Segurança do formulário',
            'só um código (hash) do seu IP, nunca o IP em si; contagem de tentativas',
            'limitar envios repetidos e evitar abuso',
            'legítimo interesse em segurança (arts. 7º, IX, e 10); avaliação interna do legítimo interesse (LIA) em revisão',
          ],
          [
            'Origem do acesso',
            'parâmetros UTM e página de origem (referrer, sem a parte depois do "?")',
            'saber de qual link você veio',
            'legítimo interesse (art. 7º, IX)',
          ],
          [
            'Origem do acesso: `fbclid`',
            'identificador do clique no anúncio da Meta',
            'medir o anúncio',
            '**só com o seu consentimento** (art. 7º, I): sem aceite, não guardamos nem repassamos; com aceite, ele vai com o questionário para a sua ficha',
          ],
          [
            'Aviso ao escritório',
            'nome, tema, dificuldade, perfil, prazo e link do WhatsApp, por e-mail',
            'avisar quem vai atendê-lo',
            'procedimentos preliminares a contrato (art. 7º, V)',
          ],
          [
            'Convite de cadastro',
            'e-mail, tema, nº de encontros, valor, forma e data do pagamento; o link do convite é guardado só em hash',
            'dar acesso à área do aluno depois da contratação',
            'execução de contrato (art. 7º, V)',
          ],
          [
            'Cadastro de aluno',
            'nome, WhatsApp, e-mail, situação profissional, instituição, CRC (opcional), o que espera da mentoria, cidade, UF e senha (guardada de forma protegida). **Não pedimos CPF.**',
            'criar sua conta, atender você e executar o contrato',
            'execução de contrato (art. 7º, V)',
          ],
          [
            'Cadastro: data de nascimento (opcional)',
            'data de nascimento',
            '(1) conferir a idade mínima de 18 anos; (2) estatística interna de idade e faixa etária do público, no painel da mentora',
            '(1) legítimo interesse (art. 7º, IX), de impedir o uso por menores; (2) **consentimento** (art. 7º, I), porque informar é opcional e a estatística não é necessária para a mentoria. [CONFIRMAR com advogado(a): as duas bases e a avaliação do legítimo interesse (LIA) da finalidade (1), ainda por escrever.]',
          ],
          [
            'Login e sessão',
            'e-mail, senha, chave de sessão no seu navegador',
            'manter você conectado com segurança',
            'execução de contrato (art. 7º, V); segurança (arts. 46 e 47)',
          ],
          [
            'Contratação',
            'tema, formato, valor, forma e data do pagamento, informados pela GESCOMP',
            'registrar o que foi contratado e controlar o financeiro',
            'execução de contrato (art. 7º, V); [CONFIRMAR: obrigação legal ou fiscal (art. 7º, II) para guarda de nota ou recibo; contador(a) confirma]',
          ],
          [
            'Reembolso, renúncia e registro financeiro',
            'valor, data e forma de pagamento, créditos comprados, usados e não usados; data e quantidade de créditos do reembolso ou da renúncia',
            'devolver o valor no arrependimento, registrar a renúncia a créditos e cumprir a obrigação de guardar os registros financeiros',
            'execução de contrato (art. 7º, V) e obrigação legal (art. 7º, II) [CONFIRMAR: contador(a) e advogado(a)]',
          ],
          [
            'Agenda',
            'datas, horários, situação, remarcações e histórico dos encontros; link do Zoom',
            'marcar e realizar os encontros',
            'execução de contrato (art. 7º, V)',
          ],
          [
            'E-mails do serviço',
            'nome, e-mail, data do encontro, título do material',
            'confirmações, lembrete de 24 h, aviso de material, convite',
            'execução de contrato (art. 7º, V)',
          ],
          [
            'Registro de e-mails',
            'destinatário, tipo, assunto, situação do envio e erro',
            'comprovar envios e corrigir falhas',
            'legítimo interesse (art. 7º, IX); avaliação interna do legítimo interesse (LIA) em revisão',
          ],
          [
            'Materiais',
            'arquivos preparados para você, título e data',
            'entregar o material na área do aluno',
            'execução de contrato (art. 7º, V)',
          ],
          [
            'Anotações da GESCOMP',
            'texto livre da mentora sobre o seu atendimento, como interessado(a) ou aluno(a); só ela e o apoio técnico acessam',
            'acompanhar a mentoria',
            'legítimo interesse (art. 7º, IX); avaliação interna do legítimo interesse (LIA) em revisão; você pode pedir acesso a elas (seção 11)',
          ],
          [
            'Aceites e declarações',
            'qual texto e qual versão você aceitou (Política de Privacidade; no cadastro, também as Regras) e a declaração de 18 anos ou mais, com data e hora',
            'provar o que foi aceito e declarado',
            '[CONFIRMAR com advogado(a): legítimo interesse (art. 7º, IX) ou outra base; o aceite da Política é informação (art. 9º), não consentimento]',
          ],
          [
            'Pedido de direitos',
            'nome, e-mail, tipo de pedido, descrição, data e protocolo; código (hash) do IP para limitar envios',
            'registrar e responder o seu pedido no prazo; avisar a responsável por e-mail de que o pedido chegou',
            '[CONFIRMAR com advogado(a): obrigação legal (art. 7º, II) de atender o titular (art. 18)]',
          ],
          [
            'Planilhas exportadas pela GESCOMP',
            'dados de interessados e de alunos, baixados em planilha pela administradora',
            'acompanhar o atendimento',
            'a mesma base da atividade de origem; cada exportação fica registrada (quem, quando e quantas linhas)',
          ],
          [
            'Registro de ações da administradora',
            'quem fez, qual ação (inclui a exclusão de conta inativa, a conclusão de reembolso ou de renúncia e a exclusão de aluno), o identificador do registro afetado e a data, sem copiar o dado',
            'segurança e prestação de contas',
            'legítimo interesse (art. 7º, IX) [CONFIRMAR]',
          ],
          [
            'Meta Pixel',
            'eventos de uso do site (seção 9); a Meta recebe também IP e dados do navegador',
            'medir o resultado dos anúncios',
            '**consentimento** (art. 7º, I), antes de carregar',
          ],
          [
            'Registros técnicos dos fornecedores',
            'IP, navegador, data, hora e endereço acessado',
            'segurança e funcionamento',
            'legítimo interesse (art. 7º, IX) e, se couber, obrigação legal (Marco Civil, art. 15, a revisar à luz do Decreto nº 12.975/2026: [CONFIRMAR] se a GESCOMP é provedora)',
          ],
        ],
      },
      depois: [
        'Sua escolha sobre cookies fica só no seu navegador (seção 9). Não a guardamos nos nossos servidores.',
      ],
      subsecoes: [
        {
          id: 'dados-que-voce-envia',
          titulo: '5.1 Dados que você nos envia',
          paragrafos: [
            'Tratamos o que você preenche só para responder ao seu pedido, prestar a mentoria e cumprir a lei. E-mails sobre a sua mentoria fazem parte do serviço. [CONFIRMAR: a GESCOMP pretende enviar e-mails ou WhatsApp promocionais? Se sim, é preciso pedir consentimento à parte (LGPD, art. 8º), e esta Política muda.]',
          ],
        },
        {
          id: 'dados-sensiveis',
          titulo: '5.2 Dados sensíveis e campos de texto livre',
          paragrafos: [
            'O site não pede dados sensíveis (como saúde ou convicção religiosa) nem dados financeiros pessoais. Mas "dificuldade", "outro tema", o campo de observação e as anotações são de texto livre. **Pedimos que você não escreva dados desse tipo.**',
            '[CONFIRMAR: a GESCOMP já escreveu, ou pretende escrever, dado sensível ou financeiro nas anotações? Se sim, a base legal muda (LGPD, art. 11).]',
          ],
        },
        {
          id: 'pontuacao',
          titulo: '5.3 Pontuação automática do questionário',
          paragrafos: [
            'O questionário gera uma pontuação por regra fixa, sem inteligência artificial: somam pontos o prazo em que você quer começar, a faixa de investimento e o detalhamento da dificuldade. Ela define se a sua tela final mostra o botão de WhatsApp. [CONFIRMAR: quem não é "qualificado" ainda consegue falar com a GESCOMP por outro caminho? A Gabriela revisa os casos?] Você pode pedir a revisão dessa decisão pelo canal da seção 11 (LGPD, art. 20).',
          ],
        },
      ],
    },
    {
      id: 'fornecedores',
      titulo: '6 Com quem compartilhamos',
      paragrafos: [
        'Compartilhamos dados só quando necessário para o site e a mentoria funcionarem, e com autoridades quando a lei exigir. Os fornecedores abaixo ajudam a prestar o serviço e só recebem o que precisam. [CONFIRMAR: papel de cada um (operador ou controlador) depois da leitura dos contratos; advogado(a) valida.]',
      ],
      tabela: {
        colunas: ['Fornecedor', 'Para quê', 'Papel (a confirmar)', 'Onde'],
        linhas: [
          [
            'Supabase',
            'banco de dados, login e arquivos',
            'operador',
            'Brasil (São Paulo)',
          ],
          [
            'Cloudflare',
            'entrega do site; recebe IP e dados do navegador',
            'operador',
            'rede global',
          ],
          ['Resend', 'envio dos e-mails', 'operador', 'Estados Unidos'],
          [
            'Zoom',
            'realização dos encontros',
            '[CONFIRMAR: operador ou controlador independente]',
            'Estados Unidos. [A DEFINIR: se a reunião é gravada, onde fica a gravação e por quanto tempo; hoje o texto das regras diz que não é gravada]',
          ],
          [
            'Meta (Pixel)',
            'medição de anúncios, **só se você aceitar**',
            'controlador independente ou conjunto (a avaliar)',
            'Estados Unidos',
          ],
          [
            'WhatsApp (Meta)',
            'conversa, quando você clica no botão',
            'controlador independente; a conversa segue as regras do WhatsApp',
            'Estados Unidos/Irlanda [CONFIRMAR]',
          ],
          [
            'E-mail do escritório (Gmail) [CONFIRMAR: conta Gmail comum ou Google Workspace]',
            'recebe os avisos de novos interessados e as suas mensagens',
            'conta da GESCOMP',
            'Estados Unidos',
          ],
        ],
      },
      depois: [
        'O pagamento é feito pela InfinitePay [CONFIRMAR: meio de pagamento], por Pix ou cartão, **fora deste site**. O site não recebe nem guarda dados de cartão. O meio de pagamento trata os dados pelas regras dele. O reembolso, quando houver, também é feito pela GESCOMP fora deste site. [CONFIRMAR: a GESCOMP guarda comprovantes ou emite nota fora do sistema? Onde?]',
      ],
    },
    {
      id: 'transferencia-internacional',
      titulo: '7 Transferência para fora do Brasil',
      paragrafos: [
        'O **banco de dados fica no Brasil** (Supabase, São Paulo): guardar seus dados lá não é transferência para o exterior. [CONFIRMAR: suporte técnico e subprocessadores do Supabase podem acessar dados de fora do Brasil; o contrato (DPA) diz.]',
        'Outros serviços guardam ou acessam dados em outros países, como os Estados Unidos (Resend, Zoom, Meta, e-mail do escritório e, em parte, Cloudflare). A LGPD permite isso em casos definidos (arts. 33 a 36). Para o Brasil, a ANPD publicou o regulamento de transferência internacional e as cláusulas-padrão (Resolução CD/ANPD nº 19/2024).',
        '[A DEFINIR: qual contrato de cada fornecedor traz as cláusulas-padrão ou outro mecanismo; a GESCOMP precisa aceitar e arquivar os termos de cada um. Advogado(a) confere.]',
        '[CONFIRMAR: se algum dado ficar na União Europeia, citar a Resolução CD/ANPD nº 32/2026 só depois de conferida (ainda marcada para verificação na base legal).]',
        'Você pode pedir mais informações pelo canal da seção 3.',
      ],
    },
    {
      id: 'retencao',
      titulo: '8 Por quanto tempo guardamos',
      paragrafos: [
        'Guardamos os dados pelo tempo necessário para a finalidade, para cumprir a lei e para nos defender em caso de disputa (LGPD, arts. 15 e 16). Depois, eliminamos ou anonimizamos.',
        'Uma rotina automática do sistema roda todo dia e apaga ou anonimiza o que passou do prazo nas categorias abaixo marcadas "automática". As demais categorias são eliminadas quando você pede (seção 11) ou quando a GESCOMP exclui.',
      ],
      itens: [
        '**Tentativas de cadastro que não viraram conta:** 30 dias (automática).',
        '**Quem preencheu o questionário e não virou aluno:** 12 meses (automática).',
        '**Código (hash) do IP do questionário:** no máximo 12 meses (automática). [CONFIRMAR: prazo final na configuração do sistema, T-069.]',
        '**Registro de e-mails enviados:** 12 meses; depois, o endereço e o assunto são apagados e fica só o registro de que houve envio (automática).',
        '**Conta de aluno:** enquanto houver relação com a GESCOMP. Conta **sem acesso nem agendamento há mais de 90 dias, sem crédito livre e sem encontro futuro** pode ser excluída pela GESCOMP, com os dados dela, e a ação fica registrada. Conta com crédito livre não é excluída por inatividade. [A DEFINIR: a GESCOMP avisa o aluno por e-mail antes? Com quantos dias?]',
        '**Registros financeiros (compras, reembolsos, renúncias a crédito):** 5 anos, sem dado pessoal além do necessário [CONFIRMAR: contador(a), prazo e base fiscal; se a nota exige guardar o nome do comprador].',
        '**Aceites e consentimentos e registro das ações da administradora:** enquanto houver conta e mais 5 anos [CONFIRMAR: advogado(a); o prazo de 5 anos tem apoio na prescrição do CDC, art. 27, a confirmar].',
        '**Pedidos do titular (protocolo, data e resposta):** 5 anos depois da resposta [CONFIRMAR: advogado(a)].',
        '**Registros de acesso:** [CONFIRMAR: 6 meses, se o art. 15 do Marco Civil se aplicar à GESCOMP; a revisar à luz do Decreto nº 12.975/2026; advogado(a) confirma].',
        '**Cópias de segurança (backups) dos fornecedores:** [A DEFINIR: ciclo]; o dado eliminado pode permanecer nelas até o ciclo vencer.',
        '**Materiais:** o aluno mantém acesso enquanto a conta estiver ativa; são apagados com a conta. Detalhes: documento interno de retenção.',
      ],
    },
    {
      id: 'pixel-e-cookies',
      titulo: '9 Meta Pixel, cookies e armazenamento no navegador',
      paragrafos: [
        'Se o site usar o Meta Pixel, uma faixa de cookies aparece nas páginas públicas até você escolher. **O Meta Pixel só carrega depois de você clicar em "Aceitar".** "Recusar" tem o mesmo destaque, e o site funciona do mesmo jeito. Enquanto você não escolher, o Pixel não carrega. Sem aceite, o site não guarda o `fbclid` nem o repassa no endereço do questionário. Você muda a escolha a qualquer momento em **"Preferências de cookies"**, no rodapé das páginas públicas.',
        'Guardamos a sua escolha só no seu navegador, com a versão da política e a data. Dois itens são essenciais e dispensam consentimento: a sessão do aluno (armazenamento local do navegador) e o rascunho do questionário (armazenamento da sessão: nome, WhatsApp e e-mail digitados ficam só na sua aba até você enviar ou fechar). O rascunho é apagado ao enviar.',
        'Com o aceite, o Pixel envia eventos de visita e de uso (página vista, visualização da página da mentoria, questionário enviado por pessoa qualificada e clique no WhatsApp), mais o IP e dados do navegador, que a Meta recebe pelo próprio Pixel. Nenhum nome, e-mail, WhatsApp ou resposta do questionário é enviado. O Pixel é acionado só nas páginas públicas (início, questionário, página de obrigado, regras e privacidade); a navegação para a área do aluno, para o painel e para as páginas com link de convite ou cadastro não é contada, e não há evento de cadastro concluído. [CONFIRMAR em navegador, com e sem aceite, depois da T-066.]',
        'Detalhes: [Política de Cookies e Pixel](/cookies).',
      ],
    },
    {
      id: 'seguranca',
      titulo: '10 Como protegemos os dados e o que fazemos se houver incidente',
      paragrafos: [
        'Usamos conexão criptografada (HTTPS), login com senha, regras que deixam cada aluno ver só os próprios dados, arquivos em área privada com link temporário e IP guardado só em hash. O acesso ao painel é restrito à GESCOMP e ao apoio técnico. Ficam registradas, com quem fez, o quê e quando, sem copiar o dado: as planilhas de interessados e de alunos exportadas, as exclusões de interessados, a exclusão de contas inativas, a conclusão de pedidos de exclusão de alunos e de reembolsos ou renúncias e as respostas a pedidos de titulares.',
        'Nenhum sistema está livre de incidentes. Temos um roteiro interno para agir. Se houver incidente que traga risco ou dano relevante, avisaremos você e a ANPD, conforme a LGPD (art. 48). O prazo e o conteúdo do aviso seguem a Resolução CD/ANPD nº 15/2024 [CONFIRMAR: conteúdo e prazo; advogado(a) confere o texto].',
      ],
    },
    {
      id: 'direitos',
      titulo: '11 Seus direitos e como exercê-los',
      paragrafos: [
        'Pelo art. 18 da LGPD, você pode pedir: confirmação de que tratamos seus dados; acesso; correção; anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou ilegais; portabilidade; eliminação dos dados tratados com seu consentimento; informação sobre com quem compartilhamos; informação sobre a possibilidade de não consentir e as consequências; e revogação do consentimento. O pedido é gratuito.',
      ],
      itens: [
        '**Na área do aluno, "Meus dados":** você vê seus dados, corrige os do perfil (o e-mail só pela GESCOMP; a data de nascimento você mesmo(a) pode apagar) e baixa um arquivo com perfil, contratações, encontros, lista de materiais e aceites. As respostas do questionário, as anotações da GESCOMP e o registro de e-mails não estão no arquivo: peça em [/privacidade/seus-direitos](/privacidade/seus-direitos) para receber a cópia completa.',
        '**Excluir a conta:** você mesmo(a) pede em "Excluir conta". Sem crédito livre, a exclusão segue o fluxo normal. **Com crédito livre**, a conta não é excluída na hora: se a compra tem menos de 7 dias, você pede o reembolso dos créditos não usados (arrependimento) e a exclusão; depois de 7 dias, você usa os créditos ou renuncia a eles, sem reembolso, confirmando na tela. As regras, com exemplos, estão nas [Regras da Mentoria](/regras) (seção 3.1). A GESCOMP guarda só o que a lei ou um prazo de defesa exigir (registros financeiros sem dado pessoal desnecessário).',
        '**Quem só preencheu o questionário:** use a página [/privacidade/seus-direitos](/privacidade/seus-direitos). A administradora exclui a sua ficha, os links de cadastro e os seus aceites. O registro de envio de e-mails continua, sem o seu endereço e sem o assunto. Em alguns casos a exclusão não é imediata; explicamos o motivo no [Canal do Titular](/privacidade/seus-direitos).',
        '**Prazo:** respondemos em até **15 dias** (LGPD, art. 19, II, para confirmação e acesso; usamos o mesmo prazo para os outros pedidos). [CONFIRMAR: prazo para agente de pequeno porte, se a ANPD fixou prazo diferente.]',
        'Se não pudermos atender, explicamos o motivo.',
      ],
      depois: [
        'Veja o [Canal do Titular](/privacidade/seus-direitos). Você também pode reclamar à ANPD (gov.br/anpd).',
      ],
    },
    {
      id: 'versoes',
      titulo: '12 Versões e alterações',
      paragrafos: [
        'Podemos atualizar esta Política. A versão vigente fica nesta página, com número e data. O site guarda qual versão você aceitou, e a versão mostrada na página é a mesma que fica gravada. Mudanças relevantes serão avisadas de forma destacada.',
      ],
      itens: [
        '**0.1 · 20/11/2026:** primeira minuta.',
        '**0.2 · 05/12/2026:** idade 18+; Pixel só com aceite; transferências e papéis dos fornecedores; retenção com sugestões; direitos e incidentes.',
        '**0.3 · 07/12/2026:** texto alinhado ao código: CPF e nascimento no cadastro; sem limpeza automática até os prazos; pedidos do titular, exportações e registro de ações; faixa e Pixel; exclusão de conta e de interessado; seção Referências.',
        '**0.4 · 07/12/2026:** sem CPF; data de nascimento com duas finalidades; exclusão de conta com crédito; conta sem uso há mais de 90 dias; prazos de guarda e limpeza automática; banco no Brasil (São Paulo); canal com responsável e e-mail; aviso de pedido à responsável; aluno pode apagar a data de nascimento.',
      ],
    },
    {
      id: 'vigencia',
      titulo: '13 Vigência e contato',
      paragrafos: [
        `Vale a partir de [A DEFINIR: data de vigência]. Dúvidas e pedidos: [${DADOS_DA_EMPRESA.email}](mailto:${DADOS_DA_EMPRESA.email}) (Gabriela Vieira, responsável pelo canal) ou [/privacidade/seus-direitos](/privacidade/seus-direitos).`,
      ],
    },
  ],
  referencias: [
    'AUTORIDADE NACIONAL DE PROTEÇÃO DE DADOS (Brasil). **Resolução CD/ANPD nº 2, de 27 de janeiro de 2022**. Regulamento de aplicação da LGPD para agentes de tratamento de pequeno porte. Brasília, DF: ANPD, 2022. Disponível em: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022. Acesso em: 5 dez. 2026.',
    'AUTORIDADE NACIONAL DE PROTEÇÃO DE DADOS (Brasil). **Resolução CD/ANPD nº 15, de 24 de abril de 2024**. Regulamento de comunicação de incidente de segurança. Brasília, DF: ANPD, 2024. Disponível em: https://www.in.gov.br/en/web/dou/-/resolucao-cd/anpd-n-15-de-24-de-abril-de-2024-556243024. Acesso em: 5 dez. 2026. [CONFIRMAR: texto não conferido na fonte oficial.]',
    'AUTORIDADE NACIONAL DE PROTEÇÃO DE DADOS (Brasil). **Resolução CD/ANPD nº 19, de 23 de agosto de 2024**. Regulamento de transferência internacional de dados e conteúdo das cláusulas-padrão contratuais. Brasília, DF: ANPD, 2024. Disponível em: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024. Acesso em: 5 dez. 2026.',
    'AUTORIDADE NACIONAL DE PROTEÇÃO DE DADOS (Brasil). **Resolução CD/ANPD nº 32, de 26 de janeiro de 2026**. Reconhecimento de adequação da União Europeia/EEE. Brasília, DF: ANPD, 2026. Disponível em: https://www.in.gov.br/web/dou/-/resolucao-n-32-de-26-de-janeiro-de-2026-683334547. Acesso em: [CONFIRMAR: não conferida na fonte oficial; a base legal não traz data de verificação].',
    'BRASIL. **Decreto nº 12.975, de 20 de maio de 2026**. Altera o Decreto nº 8.771/2016 (deveres de provedores de aplicações). Brasília, DF: Presidência da República, 2026. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12975.htm. Acesso em: 5 dez. 2026.',
    'BRASIL. **Lei nº 12.965, de 23 de abril de 2014**. Marco Civil da Internet. Brasília, DF: Presidência da República, 2014. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm. Acesso em: 5 dez. 2026.',
    'BRASIL. **Lei nº 13.709, de 14 de agosto de 2018** [CONFIRMAR: data não consta na base-legal.json]. Lei Geral de Proteção de Dados Pessoais (LGPD). Brasília, DF: Presidência da República, 2018. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm. Acesso em: 26 out. 2026.',
  ],
}
