import { VERSOES_LEGAIS } from '../../../supabase/functions/_shared/versoes-legais.ts'
import { METADADOS_REGRAS } from './metadados-legais.ts'
import type { DocumentoLegal } from './textos-tipos.ts'

/**
 * Regras da Mentoria / Termos de Uso (minuta v0.4, de 07/12/2026), convertidas de
 * `juridico/politicas/regras-da-mentoria.md` do pacote do cliente.
 *
 * Os marcadores de pendência (entre colchetes, com A DEFINIR, CONFIRMAR ou PREENCHER) são regras que a
 * GESCOMP ainda não definiu ou pontos a conferir. NÃO os apague nem invente a regra: só a decisão da GESCOMP
 * ou do advogado entra aqui. `npm run verificar:textos-legais` lista os que sobraram e BLOQUEIA a publicação.
 * Mudou o texto? Troque versão, data e sha256 em `supabase/functions/_shared/versoes-legais.ts`.
 */
export const REGRAS: DocumentoLegal = {
  ...METADADOS_REGRAS,
  versao: VERSOES_LEGAIS.regras.versao,
  atualizadoEm: VERSOES_LEGAIS.regras.atualizadoEm,
  situacao: 'minuta',
  avisoDeMinuta:
    'Texto provisório (minuta), elaborado com base na legislação brasileira (LGPD e Código de Defesa do Consumidor). Não é parecer jurídico e ainda passará por revisão de advogado(a). Onde falta decisão da GESCOMP, o texto traz um ponto entre colchetes.',
  introducao: [
    '**[A DEFINIR: razão social e CNPJ da GESCOMP Ensina]** · GESCOMP Ensina · vigência [A DEFINIR: data de vigência]',
    'Estas regras valem para quem contrata a mentoria da **[A DEFINIR: razão social e CNPJ da GESCOMP Ensina]** e usa https://ensina.gescompnegocios.com.br. [CONFIRMAR: o Adendo 01 cita a Connect Hub nas mentorias; a GESCOMP e o advogado dizem qual empresa contrata, recebe e emite nota.]',
  ],
  secoes: [
    {
      id: 'aceite',
      titulo: '1 Aceite e idade',
      paragrafos: [
        'A mentoria é só para pessoas com **18 anos ou mais**. Ao enviar o questionário, você declara que tem 18 anos ou mais e que leu a Política de Privacidade. Ao se cadastrar, declara de novo a idade e aceita estas regras e a Política de Privacidade.',
        'O aceite fica registrado com data, hora e a **versão do texto aceito**, que aparece no próprio documento. Se não concordar, não se cadastre.',
      ],
    },
    {
      id: 'oferta',
      titulo: '2 O que a GESCOMP oferece',
      paragrafos: [
        'Mentoria contábil **individual**, em encontros **ao vivo e online pelo Zoom**, com a Gabriela Vieira. O site reúne o questionário, o cadastro, a agenda e a área do aluno, onde ficam os materiais. As informações do site são de apresentação. O que vale para você é o que foi combinado antes do pagamento, por escrito.',
      ],
      subsecoes: [
        {
          id: 'formatos',
          titulo: '2.1 Formatos',
          paragrafos: [
            'São três: **1, 2 ou 4 encontros**. Cada encontro dura **1h30**. Cada encontro do pacote é um **crédito**. Crédito **livre** é o que você ainda não usou nem marcou. Crédito **usado** é o de um encontro marcado, realizado ou com falta. O assunto de cada encontro é combinado antes do agendamento. Os valores são informados pela GESCOMP, por WhatsApp, antes do pagamento. A GESCOMP apresenta por escrito, **antes da contratação**, o preço total, o que está incluso, estas regras e o caminho para desistir (CDC, art. 31; Decreto nº 7.962/2013, art. 2º). [A DEFINIR: o modelo da mensagem com essas informações.]',
          ],
        },
        {
          id: 'pagamento',
          titulo: '2.2 Pagamento',
          paragrafos: [
            'O pagamento é combinado pelo WhatsApp e feito pela **InfinitePay** (Pix ou cartão) [CONFIRMAR: meios aceitos], **antes do cadastro**. Este site não recebe pagamentos nem guarda dados de cartão. **Não há mensalidade.** [A DEFINIR: a GESCOMP emite recibo ou nota fiscal? Como? Se a nota exigir dados do comprador, a GESCOMP pede só o necessário, fora deste site.]',
          ],
        },
        {
          id: 'agendamento',
          titulo: '2.3 Agendamento',
          paragrafos: [
            'Depois do cadastro, você escolhe um horário livre na área do aluno. O sistema mostra os horários dos próximos 7 dias, com pelo menos 12 horas de antecedência [CONFIRMAR: valores de configuração do sistema; a GESCOMP mantém]. Você marca **um encontro por vez**: para marcar o próximo, o anterior precisa ter sido realizado ou cancelado. Pedimos que o primeiro encontro seja marcado **em até 7 dias após o cadastro**: a data aparece na sua área e no e-mail de boas-vindas. Hoje o sistema **não bloqueia** quem marca depois desse prazo. [A DEFINIR: o que acontece se os 7 dias passarem sem marcação.]',
          ],
        },
        {
          id: 'encontro',
          titulo: '2.4 O encontro',
          paragrafos: [
            'É individual, ao vivo e pelo Zoom. **Não é gravado.** [CONFIRMAR: a GESCOMP confirma que não grava; se gravar, muda a Política de Privacidade.] A GESCOMP informa o link do Zoom. O botão "Entrar no Zoom" fica ativo de 15 minutos antes até 2 horas depois do início. Você precisa de internet, câmera e microfone. **Encontro que já começou não pode ser cancelado pela área do aluno**: o crédito dele conta como usado (veja a seção 2.6).',
          ],
        },
        {
          id: 'material',
          titulo: '2.5 Material',
          paragrafos: [
            'Depois do encontro, a GESCOMP prepara um material com o que foi trabalhado. Ele é entregue **em até 7 dias após o encontro**, na área do aluno, com aviso por e-mail. Você baixa pelo link temporário. Enquanto a conta estiver ativa, mantém acesso aos materiais. [A DEFINIR: o acesso é vitalício, ou por quanto tempo? Ajustar com a página de vendas e o e-mail.]',
          ],
        },
        {
          id: 'remarcacao-falta-cancelamento',
          titulo: '2.6 Cancelamento, remarcação e falta',
          paragrafos: ['O que o sistema já faz hoje:'],
          itens: [
            '**Cancelar um encontro marcado:** você cancela pela área do aluno, a qualquer momento **antes de ele começar**. O crédito **volta para o mesmo pacote**. Cancelar o encontro **não cancela a compra e não gera reembolso**.',
            '**Remarcar:** você cancela o encontro e marca outro horário livre (o crédito volta e você usa de novo), ou pede à GESCOMP pelo WhatsApp, que muda o horário na agenda.',
            '**Encontro realizado ou com falta:** o crédito conta como **usado** e não volta. Hoje o sistema registra a falta como encontro usado. [CONFIRMAR: a GESCOMP confirma que a falta consome o crédito.]',
            '**Validade dos créditos:** o sistema não vence os créditos.',
          ],
        },
        {
          id: 'cancelamento-pendencias',
          titulo: 'O que a GESCOMP ainda não definiu',
          itens: [
            'Antecedência mínima para cancelar ou remarcar sem perder o crédito (o sistema hoje não exige nenhuma): [A DEFINIR: a definir com a GESCOMP].',
            'Falta sem aviso (o que vale como aviso, se há exceção): [A DEFINIR: a definir com a GESCOMP].',
            'Remarcação ou cancelamento feito pela GESCOMP (mentora indisponível): [A DEFINIR: a definir com a GESCOMP].',
            'Prazo de validade dos créditos: [A DEFINIR: a GESCOMP diz se há prazo e qual].',
            'Reembolso fora do direito de arrependimento: a regra da exclusão de conta está na seção 3.1; para outros casos, [A DEFINIR: a definir com a GESCOMP, com advogado(a)].',
          ],
        },
        {
          id: 'arrependimento',
          titulo: '2.7 Direito de arrependimento',
          paragrafos: [
            'O Código de Defesa do Consumidor (art. 49) dá 7 dias para desistir de contrato feito fora do estabelecimento comercial, como por telefone ou internet. O prazo conta da assinatura ou do recebimento. Se isso se aplicar, o valor pago é devolvido de imediato, com correção (CDC, art. 49). Pelo Decreto nº 7.962/2013 (art. 5º), você pode desistir pelo mesmo meio usado na contratação e recebe a confirmação imediata do pedido. Se pagou com cartão, a GESCOMP avisa a administradora do cartão ou o meio de pagamento para que a cobrança seja cancelada ou estornada.',
            '**Como fica na prática:** se você pede em até 7 dias da compra, a GESCOMP devolve o valor dos **créditos que você não usou**, pela mesma forma de pagamento da compra. A devolução é feita pela GESCOMP **fora deste site**, na InfinitePay. Depois, a conta pode ser excluída (seção 3.1). O prazo conta da data em que a GESCOMP registra a sua compra, e o 7º dia ainda vale. O valor devolvido é proporcional aos créditos não usados: valor pago ÷ créditos da compra × créditos não usados.',
            '[CONFIRMAR COM ADVOGADO(A): se esse direito vale para uma mentoria contratada por WhatsApp; o cálculo proporcional quando algum encontro já ocorreu dentro dos 7 dias; e se o prazo deve contar do registro da compra ou do pagamento. A GESCOMP não deve restringir esse direito em regra interna sem parecer.]',
            'Para desistir, use "Excluir conta", na área do aluno (desistência com exclusão da conta; a tela confirma o pedido na hora), ou peça pelo mesmo canal usado na contratação ou pelo e-mail escritoriogescomp@gmail.com.',
          ],
        },
        {
          id: 'atendimento',
          titulo: '2.8 Atendimento',
          paragrafos: [
            '[A DEFINIR: canal de atendimento ao consumidor (e-mail e WhatsApp) e prazos de resposta.] [CONFIRMAR: o Decreto nº 13.135/2026 (atendimento ao consumidor) revogou o Decreto nº 11.034/2022; se ele alcança este serviço, o advogado diz. Usar como boa prática até lá.]',
          ],
        },
      ],
    },
    {
      id: 'cadastro',
      titulo: '3 Cadastro e conta',
      paragrafos: [
        'O cadastro nasce de um link enviado pela GESCOMP. O link vale 7 dias e só pode ser usado uma vez. Você cria a sua senha e informa dados verdadeiros. A senha é pessoal: guarde bem e avise a GESCOMP se suspeitar de uso indevido. Se descobrirmos que a conta é de pessoa com menos de 18 anos, suspendemos o acesso e iniciamos a exclusão dos dados, com explicação ao responsável (veja a [Política de Privacidade](/privacidade)).',
        '**Excluir a conta:** você mesmo(a) pode excluir a conta, em "Excluir conta", na área do aluno. Se você tem créditos livres, valem as regras da seção 3.1.',
        '**Desativação:** a GESCOMP pode desativar a conta, por exemplo se houver descumprimento destas regras. Com a conta desativada, você entra no site, mas não vê encontros nem materiais, e aparece o aviso para falar com a GESCOMP. [A DEFINIR: hipóteses de desativação, aviso prévio e explicação do motivo.]',
      ],
      subsecoes: [
        {
          id: 'excluir-conta-com-credito',
          titulo: '3.1 Excluir a conta quando há crédito',
          paragrafos: [
            'A regra é simples: **conta com crédito livre não é excluída na hora**, porque o crédito é algo que você pagou. Você escolhe o que fazer com ele.',
            '**Sem crédito livre:** a conta é excluída. Exemplo: você comprou 2 encontros e fez os 2. Pode excluir a conta quando quiser.',
            '**Com encontro marcado:** cancele o encontro antes (o crédito volta ao pacote e passa a ser crédito livre). Depois, siga um dos caminhos abaixo.',
            '**Com crédito livre, em até 7 dias da compra (arrependimento):**',
          ],
          itens: [
            'Você pede o reembolso e a exclusão na tela "Excluir conta".',
            'A GESCOMP devolve o valor dos créditos que você **não usou**, pela mesma forma de pagamento da compra. A devolução é feita pela GESCOMP, **fora deste site**.',
            'Depois da devolução, a GESCOMP conclui a exclusão da sua conta.',
            'Enquanto o pedido estiver aberto, não é possível marcar novos encontros.',
            'Se você também tem créditos livres de compra feita há mais de 7 dias, eles não entram no reembolso: para pedir a desistência, você renuncia a eles na mesma tela, com a confirmação descrita abaixo.',
            'Exemplo 1: você comprou 4 encontros há 3 dias e não usou nenhum. Recebe de volta o valor dos 4.',
            'Exemplo 2: você comprou 4 encontros há 3 dias e já fez 1. Recebe de volta o valor dos 3 que não usou. O valor é proporcional: se pagou R$ 400,00 por 4 encontros, recebe R$ 300,00. [CONFIRMAR COM ADVOGADO(A): crédito parcialmente usado dentro dos 7 dias.]',
          ],
          depois: [
            '**Com crédito livre, depois de 7 dias da compra:** não há reembolso automático. Você escolhe uma destas duas saídas: (1) **usar os créditos**: marque e faça os encontros que faltam e, quando não houver mais crédito livre, exclua a conta; (2) **renunciar aos créditos**: você abre mão dos créditos que sobraram, **sem reembolso**, e a GESCOMP conclui a exclusão da conta. Para isso, a tela mostra um texto claro com quantos créditos você perde e pede que você digite a frase "RENUNCIO AOS MEUS CRÉDITOS". **A renúncia não pode ser desfeita.** A GESCOMP registra a renúncia (data, hora e quantos créditos).',
            'Exemplo 3: você comprou 4 encontros há 20 dias, fez 2 e tem 2 livres. Pode marcar e fazer os 2, ou renunciar aos 2 e excluir a conta, sem receber nada de volta.',
            '[CONFIRMAR COM ADVOGADO(A): a validade da renúncia a crédito já pago e a compatibilidade com o CDC, art. 51.]',
            '**O que a GESCOMP guarda depois da exclusão:** o registro financeiro da compra e do reembolso ou da renúncia (valor, data, forma de pagamento e quantidade de créditos), pelo prazo que a lei exigir, **sem dados pessoais além do necessário**. Prazo previsto: 5 anos [CONFIRMAR com contador(a); LGPD, art. 16]. [CONFIRMAR com contador(a): se a nota fiscal exige guardar o nome do comprador.] Veja a [Política de Privacidade](/privacidade) (seção 8).',
          ],
        },
        {
          id: 'conta-sem-uso',
          titulo: '3.2 Conta sem uso há mais de 90 dias',
          paragrafos: [
            'A GESCOMP pode excluir a conta e os dados do aluno que **não acessa nem marca encontro há mais de 90 dias**, **não tem crédito livre** e **não tem encontro futuro**. A GESCOMP vê esses casos como "inativos" no painel, e cada exclusão fica registrada. Quem tem crédito livre **não** é excluído por inatividade. [A DEFINIR: a GESCOMP avisa o aluno por e-mail antes de excluir? Com quantos dias de antecedência?]',
          ],
        },
      ],
    },
    {
      id: 'uso-adequado',
      titulo: '4 Uso adequado e conduta',
      paragrafos: ['Você se compromete a:'],
      itens: [
        'tratar a mentora e o encontro com respeito;',
        'não usar o site para fins ilegais, nem tentar entrar em área ou dado que não é seu;',
        'não enviar código malicioso nem sobrecarregar o site;',
        'não passar o seu login a outra pessoa;',
        'não gravar o encontro nem compartilhar o link do Zoom. [A DEFINIR: a GESCOMP confirma a proibição de gravação pelo aluno.]',
      ],
      depois: [
        'Nos campos de texto livre, **não escreva dados de saúde, religião, política ou financeiros pessoais**. Não precisamos deles.',
      ],
    },
    {
      id: 'propriedade-intelectual',
      titulo: '5 Propriedade intelectual e uso do material',
      paragrafos: [
        'O material é produzido pela GESCOMP e é entregue para o seu estudo e consulta profissional. Os direitos autorais continuam com a GESCOMP (Lei nº 9.610/1998). [A DEFINIR: o aluno pode usar o material no trabalho com clientes? Pode compartilhar, revender ou publicar?] [CONFIRMAR: "o material é seu", como diz a página de vendas, precisa ser alinhado com esta regra, para o texto não se contradizer.]',
      ],
    },
    {
      id: 'responsabilidades',
      titulo: '6 Limites de responsabilidade',
      paragrafos: [
        'A mentoria orienta a prática. Ela não garante aprovação, contratação de clientes nem resultado financeiro. [CONFIRMAR: advogado(a) revisa esta frase.] A GESCOMP não responde por falha de internet, do Zoom ou de outro serviço de terceiros fora do controle dela. [CONFIRMAR com advogado(a): redação compatível com o CDC, art. 51, I.] Nada aqui limita direitos que o Código de Defesa do Consumidor garante.',
      ],
    },
    {
      id: 'terceiros',
      titulo: '7 Links e serviços de terceiros',
      paragrafos: [
        'O encontro usa o Zoom, a conversa usa o WhatsApp e o pagamento usa [A DEFINIR: meio de pagamento]. Cada um tem seus próprios termos e política de privacidade.',
      ],
    },
    {
      id: 'dados',
      titulo: '8 Seus dados',
      paragrafos: [
        'Os dados pessoais são usados para o atendimento da mentoria. Veja a [Política de Privacidade](/privacidade), a [Política de Cookies e Pixel](/cookies) e o [Canal do Titular](/privacidade/seus-direitos). Você vê seus dados em "Meus dados" e baixa um arquivo com perfil, contratações, encontros, lista de materiais e aceites; as respostas do questionário, as anotações da GESCOMP e o registro de e-mails ficam de fora, e a cópia completa se pede no Canal do Titular. O site **não pede CPF**. A data de nascimento é opcional e tem finalidade explicada na Política de Privacidade.',
      ],
    },
    {
      id: 'versoes',
      titulo: '9 Alterações e versões',
      paragrafos: [
        'A GESCOMP pode mudar estas regras. A versão vigente fica nesta página, com número e data. Para quem já contratou, vale a regra da data da contratação, salvo mudança a favor do aluno. [CONFIRMAR: advogado(a) valida.]',
      ],
      itens: [
        '**0.1 · 20/11/2026:** primeira minuta.',
        '**0.2 · 05/12/2026:** idade 18+; aceite com versão; exclusão de conta e saldo; informações antes da contratação; atendimento.',
        '**0.3 · 07/12/2026:** aceite do questionário (só Política); versão do texto no próprio documento; arrependimento com confirmação imediata e aviso ao cartão; exclusão de conta com saldo encaminhada ao Canal; seção Referências.',
        '**0.4 · 07/12/2026:** regras do que o sistema já faz (créditos, agendamento, cancelamento, falta); exclusão de conta com crédito (arrependimento, uso ou renúncia); conta sem uso há mais de 90 dias; pagamento pela InfinitePay; sem CPF; desistência com prazo, cálculo proporcional e canal; pedido aberto impede novo agendamento.',
      ],
    },
    {
      id: 'lei-foro',
      titulo: '10 Lei aplicável e foro',
      paragrafos: [
        'Aplica-se a lei brasileira. Como consumidor, você pode propor ação no foro do seu domicílio (CDC, art. 101, I). Foro da GESCOMP para os demais casos: [A DEFINIR: cidade/UF].',
      ],
    },
  ],
  referencias: [
    'BRASIL. **Decreto nº 7.962, de 15 de março de 2013** [CONFIRMAR: data não consta na base-legal.json]. Comércio eletrônico. Brasília, DF: Presidência da República, 2013. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm. Acesso em: 26 out. 2026.',
    'BRASIL. **Decreto nº 13.135, de 9 de outubro de 2026**. Serviço de Atendimento ao Consumidor. Brasília, DF: Presidência da República, 2026. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13135.htm. Acesso em: 5 dez. 2026. [CONFIRMAR: alcance, art. 1º.]',
    'BRASIL. **Lei nº 8.078, de 11 de setembro de 1990** [CONFIRMAR: data não consta na base-legal.json]. Código de Defesa do Consumidor. Brasília, DF: Presidência da República, 1990. Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm. Acesso em: 26 out. 2026.',
    'BRASIL. **Lei nº 9.610, de 19 de fevereiro de 1998**. Lei de Direitos Autorais. [CONFIRMAR: norma fora da base-legal.json; pedir ao atualizador-da-base-legal a fonte e a data.]',
    'BRASIL. **Lei nº 13.709, de 14 de agosto de 2018** [CONFIRMAR: data não consta na base-legal.json]. Lei Geral de Proteção de Dados Pessoais (LGPD). Brasília, DF: Presidência da República, 2018. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm. Acesso em: 26 out. 2026.',
  ],
}
