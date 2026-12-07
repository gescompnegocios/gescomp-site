import { VERSOES_LEGAIS } from '../../../supabase/functions/_shared/versoes-legais.ts'
import { DADOS_DA_EMPRESA, METADADOS_COOKIES } from './metadados-legais.ts'
import type { DocumentoLegal } from './textos-tipos.ts'

/**
 * Política de Cookies e Pixel (minuta v0.4, de 07/12/2026), convertida de
 * `juridico/politicas/politica-de-cookies-e-pixel.md` do pacote do cliente.
 *
 * Os marcadores de pendência (entre colchetes, com A DEFINIR, CONFIRMAR ou PREENCHER) são decisões ou
 * conferências que faltam. NÃO os apague nem os preencha com texto inventado.
 * `npm run verificar:textos-legais` lista os que sobraram e BLOQUEIA a publicação.
 * Mudou o texto? Troque versão, data e sha256 em `supabase/functions/_shared/versoes-legais.ts`
 * (a versão também é a da escolha guardada no navegador: ver `lib/consentimento-cookies.ts`).
 */
export const COOKIES: DocumentoLegal = {
  ...METADADOS_COOKIES,
  versao: VERSOES_LEGAIS.cookies.versao,
  atualizadoEm: VERSOES_LEGAIS.cookies.atualizadoEm,
  situacao: 'minuta',
  avisoDeMinuta:
    'Texto provisório (minuta), elaborado com base na LGPD (Lei nº 13.709/2018). Não é parecer jurídico e ainda passará por revisão de advogado(a). Os pontos entre colchetes ainda dependem de decisão ou de conferência.',
  introducao: [
    '**[A DEFINIR: razão social e CNPJ da GESCOMP Ensina]** · GESCOMP Ensina · vigência [A DEFINIR: data de vigência]',
    'Esta Política explica como https://ensina.gescompnegocios.com.br usa cookies e tecnologias parecidas. Ela complementa a [Política de Privacidade](/privacidade).',
  ],
  secoes: [
    {
      id: 'o-que-sao',
      titulo: '1 O que são cookies',
      paragrafos: [
        'Cookies são pequenos arquivos que o site grava no seu navegador. O armazenamento local, o armazenamento da sessão e os pixels de medição fazem algo parecido: guardam ou leem um identificador ou uma informação. Servem para manter você conectado, lembrar escolhas e medir anúncios.',
      ],
    },
    {
      id: 'categorias',
      titulo: '2 Categorias que usamos',
      itens: [
        '**Essenciais:** mantêm o login do aluno e guardam o rascunho do questionário na sua aba. Não dependem de consentimento.',
        '**Funcionais:** guardam, só na sua aba, de qual link ou campanha você veio (UTM e página de origem). Base: legítimo interesse (LGPD, art. 7º, IX).',
        '**Marketing:** o Meta Pixel mede o resultado dos anúncios. Para esse tipo, pedimos o seu **consentimento antes** (LGPD, arts. 7º, I, e 8º). O Guia de Cookies da ANPD trata o tema [CONFIRMAR: o guia ainda não foi lido pela produtora; advogado(a) valida o texto].',
        'O site **não** usa Google Analytics nem outra ferramenta de audiência. [CONFIRMAR no código.]',
      ],
    },
    {
      id: 'lista',
      titulo: '3 Lista de cookies e tecnologias',
      tabela: {
        colunas: ['Nome', 'Categoria', 'Para quê', 'Duração', 'Quem'],
        linhas: [
          [
            'Sessão do Supabase (armazenamento local do navegador, chave `sb-…-auth-token`)',
            'essencial',
            'manter o aluno conectado',
            'até sair da conta ou a sessão vencer [CONFIRMAR: duração; o app limita a 12 h e 30 min sem uso no navegador]',
            'GESCOMP / Supabase',
          ],
          [
            'Marcas de horário da sessão (`ensina:sessao-inicio`, `ensina:sessao-ultimo-uso`, armazenamento local)',
            'essencial',
            'aplicar o limite de tempo da sessão; sem dado pessoal',
            'até sair da conta',
            'GESCOMP',
          ],
          [
            'Rascunho do questionário (`gescomp-ensina:funil:rascunho`, armazenamento da sessão)',
            'essencial',
            'não perder as respostas se a página recarregar; guarda nome, WhatsApp e e-mail digitados só na sua aba',
            'até enviar o questionário ou fechar a aba',
            'GESCOMP',
          ],
          [
            'Resultado do questionário (`gescomp-ensina:funil:resultado`, armazenamento da sessão)',
            'essencial',
            'mostrar a página de "obrigado"',
            'até fechar a aba',
            'GESCOMP',
          ],
          [
            'Origem do acesso (`gescomp-ensina:atribuicao`, armazenamento da sessão): UTM e página de origem',
            'funcional',
            'saber de qual link você veio',
            'até fechar a aba',
            'GESCOMP',
          ],
          [
            '`fbclid` (guardado em `gescomp-ensina:atribuicao`, armazenamento da sessão)',
            'marketing',
            'identificar o clique no anúncio da Meta',
            '**só é guardado se você aceitar**; até fechar a aba',
            'GESCOMP',
          ],
          [
            'Sua escolha de cookies (`gescomp-ensina:cookies`, armazenamento local)',
            'essencial',
            'lembrar se você aceitou ou recusou, com a versão desta política e a data',
            'até você mudar a escolha ou até a versão desta política mudar [A DEFINIR: se a cliente quer validade de 12 meses; exige mudança no sistema]',
            'GESCOMP',
          ],
          [
            '`_fbp`, `_fbc` e similares [CONFIRMAR: nomes reais, vistos em navegador real]',
            'marketing',
            'medir anúncios da Meta',
            '[CONFIRMAR: duração conforme a Meta; ainda não medida]',
            'Meta',
          ],
        ],
      },
    },
    {
      id: 'base-legal',
      titulo: '4 Base legal e consentimento',
      paragrafos: [
        'Para cookies de marketing, a base é o **consentimento** (LGPD, art. 7º, I). Ele precisa ser livre, informado e inequívoco (art. 8º).',
        'O site funciona assim:',
      ],
      itens: [
        'Se o site usar o Meta Pixel, a faixa aparece nas páginas públicas, com "Aceitar" e "Recusar" **com o mesmo destaque**.',
        'O Meta Pixel **não carrega** antes do aceite. Enquanto você não escolher, ele continua desligado.',
        'Recusar não tira nenhuma função do site.',
        'A escolha fica só no seu navegador, com a versão da política e a data. Quando a versão mudar de forma relevante, perguntamos de novo.',
      ],
      depois: [
        'A decisão "só com aceite" é do Sr. Rafael e da GESCOMP, de 05/12/2026. [CONFIRMAR: advogado(a) valida a faixa, o texto e a duração da escolha.]',
      ],
    },
    {
      id: 'como-gerenciar',
      titulo: '5 Como gerenciar e retirar o consentimento',
      paragrafos: [
        'Você retira o aceite a qualquer momento, tão fácil quanto deu: clique em **"Preferências de cookies"** no rodapé das páginas públicas (LGPD, art. 8º, § 5º). Ao retirar, o Pixel para de enviar eventos, e o site apaga os cookies `_fbp` e `_fbc` gravados neste domínio e o `fbclid` guardado nesta aba. Se você enviou o questionário depois de aceitar, o `fbclid` foi junto e fica na sua ficha; para apagá-lo, faça um pedido em [/privacidade/seus-direitos](/privacidade/seus-direitos). Cookies que a Meta grava nos domínios dela (por exemplo, facebook.com) não são alcançados pelo site.',
        'Você também pode bloquear ou apagar cookies nas configurações do navegador e ajustar as preferências de anúncios na sua conta da Meta. Os itens essenciais seguem funcionando.',
      ],
    },
    {
      id: 'pixel',
      titulo: '6 O que o Pixel envia',
      paragrafos: [
        'Só depois do aceite. Eventos: visita à página, visualização da página da mentoria, questionário enviado por pessoa qualificada (Lead) e clique no WhatsApp (Contact). A Meta recebe também IP e dados do navegador, pelo próprio Pixel. Nenhum nome, e-mail, WhatsApp ou resposta do questionário vai à Meta. O Pixel é acionado só nas páginas públicas (início, questionário, página de obrigado, regras e privacidade); a navegação para a área do aluno, para o painel e para as páginas com link de convite ou cadastro não é contada, e não há evento de cadastro concluído. [CONFIRMAR em navegador, com e sem aceite, depois da T-066: a Meta não registra a navegação para a área do aluno.]',
      ],
    },
    {
      id: 'atualizacoes',
      titulo: '7 Atualizações',
      paragrafos: ['Esta Política muda quando mudarmos as tecnologias usadas.'],
      itens: [
        '**0.1 · 20/11/2026:** primeira minuta.',
        '**0.2 · 05/12/2026:** Pixel só com aceite; Recusar com o mesmo destaque; link "Preferências de cookies"; itens essenciais separados.',
        '**0.3 · 07/12/2026:** categoria funcional definida e nomes das chaves; faixa só nas páginas públicas; o que o site apaga ao retirar o aceite; Pixel sem contar a área do aluno; seção Referências.',
        '**0.4 · 07/12/2026:** só a versão e o contato do canal de privacidade; sem mudança nos cookies.',
      ],
      depois: [
        `Vigência: [A DEFINIR: data de vigência]. Dúvidas: [${DADOS_DA_EMPRESA.email}](mailto:${DADOS_DA_EMPRESA.email}) (Gabriela Vieira, responsável pelo canal).`,
      ],
    },
  ],
  referencias: [
    'AUTORIDADE NACIONAL DE PROTEÇÃO DE DADOS (Brasil). **Guia orientativo**: cookies e proteção de dados pessoais. 1. ed. Brasília, DF: ANPD, out. 2022. Disponível em: https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf. Acesso em: 5 dez. 2026.',
    'BRASIL. **Lei nº 13.709, de 14 de agosto de 2018** [CONFIRMAR: data não consta na base-legal.json]. Lei Geral de Proteção de Dados Pessoais (LGPD). Brasília, DF: Presidência da República, 2018. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm. Acesso em: 26 out. 2026.',
  ],
}
