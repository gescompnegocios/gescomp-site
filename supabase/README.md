# Supabase: Edge Functions do GESCOMP Ensina

Código das Edge Functions (Deno) e dos módulos compartilhados. Nesta fase (T-010) nada foi publicado: não há projeto Supabase nem conta Resend ativos, e tudo foi testado localmente com dados fictícios.

## Estrutura

```
supabase/
├── package.json               só para rodar os testes no Node (não tem dependências)
├── tsconfig.json              conferência de tipos dos módulos puros (usa o TypeScript do ensina/)
└── functions/
    ├── _shared/
    │   ├── texto.ts           escape, limpeza de texto, validação de URL e e-mail
    │   ├── datas.ts           datas em America/Sao_Paulo (só Intl)
    │   ├── ics.ts             .ics (RFC 5545) e link do Google Agenda (cópia idêntica em ensina/src/lib/ics.ts)
    │   ├── resend.ts          envio pela API REST do Resend + emails_log, sem lançar erro
    │   ├── cors.ts            CORS só para PUBLIC_SITE_URL
    │   ├── auth.ts            JWT e papel (admin / aluno)
    │   ├── supabaseAdmin.ts   casca Deno: lê variáveis de ambiente e cria o cliente service_role (sem teste no Node)
    │   └── emails/            layout base e modelos E1 a E10 (+ exemplos fictícios)
    └── notificar/
        ├── index.ts           casca Deno (Deno.serve), sem teste no Node
        ├── manipulador.ts     lógica da função
        ├── permissoes.ts      quem pode pedir o quê
        └── repositorio.ts     leitura dos dados e gravação do emails_log
```

Regra de arquitetura: todo módulo, exceto `index.ts` e `supabaseAdmin.ts`, é puro: sem `Deno.*`, sem `npm:` e sem `jsr:`, com dependências recebidas por parâmetro. Por isso roda igual no Deno e no Node.

## Como rodar os testes (sem Deno, sem Supabase, sem internet)

Precisa do Node 22.18 ou mais novo (usa `node --test` com remoção de tipos).

```bash
cd supabase
npm test                      # equivale a: node --test "functions/**/*.test.ts"
# ou, a partir de ensina/:
npm run test:funcoes
```

Conferência de tipos (usa o TypeScript instalado em `ensina/node_modules`; rode `npm ci` em `ensina/` antes):

```bash
cd supabase
../ensina/node_modules/.bin/tsc -p tsconfig.json
```

Os testes cobrem: modelos E1 a E10 (variáveis, ausência de `undefined`, HTML bem formado e sem imagem/script externos, escape de texto de pessoas, assuntos e textos do pacote), `.ics` (CRLF, dobra de linhas em 75 octetos, UTC correto para o horário de Brasília, 90 minutos, UID fixo, SEQUENCE), envio pelo Resend com `fetch` falso (sucesso, erro 4xx/5xx, rede, tempo esgotado, chave ausente, falha do próprio log, chave nunca vaza), CORS, JWT, e as permissões e os fluxos da função `notificar`.

## Pré-visualizar os e-mails

```bash
cd ensina
npm run emails:preview        # gera ensina/.preview/ (fora do Git) e imprime o caminho
```

Abra `ensina/.preview/index.html` no navegador. São dados fictícios; nenhum e-mail é enviado.

## A função `notificar`

`POST /functions/v1/notificar` com `Authorization: Bearer <jwt do usuário>` e corpo `{ "tipo": "...", "id": "<uuid>" }`:

| tipo | id | e-mails | quem pode |
|---|---|---|---|
| `encontro_confirmado` | encontro | E5 ao aluno (com `encontro.ics`); E7 à Gabriela se o encontro foi criado pelo aluno | admin; aluno só do próprio encontro, criado por ele há menos de 10 minutos (uma vez) |
| `encontro_remarcado` | encontro | E6 ao aluno (mesmo UID, SEQUENCE = remarcações) | admin |
| `material_disponivel` | material | E9 ao aluno | admin |
| `nova_contratacao` | contratação | E10 ao aluno | admin |

Resposta: `200 { ok, resultados: [{ modelo, enviado, erro? }] }`. Se o Resend falhar, a resposta continua 200 com `ok: false`; o erro fica em `emails_log` e a ação que disparou o aviso não é desfeita. Erros de acesso: 401 (sem login), 403 (sem permissão), 404, 409, 400.

E1, E2, E3, E4 e E8 têm os modelos prontos em `_shared/emails/`, mas serão enviados pelas funções `cadastro-concluir`, `funil-enviar`, `convite-gerar` e `lembretes` (outras tarefas), usando `enviarEmail` de `_shared/resend.ts`.

## Para a T-034 (publicar). Nada disto foi feito ainda

Só com o "sim" do Sr. Rafael, no projeto Supabase do cliente.

1. Secrets (nomes; os valores nunca vão para o Git nem para este arquivo):
   ```bash
   supabase secrets set RESEND_API_KEY=<chave com permissão "Sending access">
   supabase secrets set EMAIL_FROM="GESCOMP Ensina <ensina@gescompnegocios.com.br>"
   supabase secrets set EMAIL_REPLY_TO=escritoriogescomp@gmail.com
   supabase secrets set PUBLIC_SITE_URL=https://ensina.gescompnegocios.com.br
   ```
   `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` já são injetadas pelo Supabase. `CRON_SECRET` e `IP_HASH_SALT` são das outras funções.
2. Migração `emails_log` (já está em `0001_gescomp_ensina.sql`) aplicada antes da função.
3. Publicar: `supabase functions deploy notificar` (JWT obrigatório, que é o padrão; **não** usar `--no-verify-jwt`).
4. Domínio de envio verificado no Resend (SPF, DKIM, DMARC; ver `05-ensina/02-arquitetura/resend.md` e a dúvida Q-005).
5. Conferir no primeiro deploy (hipóteses não testadas aqui): `npm:@supabase/supabase-js@2.119.0` resolve no Deno do Supabase; `declare const Deno` em `index.ts` e `supabaseAdmin.ts` não conflita com o tipo global do Deno; a API do Resend aceita `reply_to`, `scheduled_at` e `attachments[].content` em base64 como no código.

## Pendente de ambiente real (critérios da T10)

Dependem de Resend e de caixas reais, por isso ficam para a T-034: ver `docs/ensina/progresso.md`, seção T-010.

## Consentimento versionado (T-050)

Tabela `public.consentimentos` (migração `20261205120000`): só acréscimo, RLS (aluno lê os próprios; admin lê tudo; nenhuma escrita pelo navegador). `UPDATE` e `TRUNCATE` são barrados por gatilho; `DELETE` só como cascata da exclusão do titular (`auth.users` ou `leads`, ex.: `excluir_conta_aluno`, T-043), pois a exclusão de conta apaga os dados do titular. Versões vigentes: `functions/_shared/versoes-legais.ts`; `versoes-legais.test.ts` recalcula o SHA-256 de `PRIVACIDADE` e `REGRAS` (`ensina/src/config/textos.ts`) e falha se o texto mudar sem trocar `versao` e `sha256`. `funil-enviar` grava o aceite do lead (`origem = funil`); `concluir_cadastro` grava privacidade e regras na mesma transação do cadastro (`origem = cadastro`). Revogação (`acao = 'revogado'`, `origem = painel`/`banner`), `cookies` e `maior_de_idade` já cabem na tabela, mas ainda não têm tela nem texto.

## A função `funil-enviar` (T-007)

Anônima (sem JWT): `supabase functions deploy funil-enviar --no-verify-jwt`. Secrets: `PUBLIC_SITE_URL`, `IP_HASH_SALT`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`. Arquivos: `index.ts` (casca Deno), `manipulador.ts` (CORS, honeypot, validação, limite de 5 envios por hash de IP por hora, dedupe de 30 dias, E3), `regras.ts` (qualificação, pontuação, código e mensagem; cópia de `ensina/src/config/funil.ts`, com teste de paridade), `validacao.ts`, `tipos.ts` (interface do repositório), `repositorio.ts` (Supabase real, nunca executado antes da T-034) e `memoria.ts` (repositório de testes, fiel ao SQL). Pedido: `POST` JSON; resposta: `{ qualificado, codigo, whatsapp_url }`. Detalhes em `docs/ensina/progresso.md` (T-007).

### Conferência de acesso e integração

Da raiz do repositório, com a URL do projeto e sua chave **publicável** nas variáveis de ambiente `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`, execute:

```sh
node supabase/verificar-integracao.mjs --origin https://ensina.gescompnegocios.com.br
```

A verificação consulta o estado do cadastro público e testa a sessão obrigatória, o cron protegido e o CORS. Usa GET e OPTIONS e retorna código 1 quando alguma checagem fica pendente. Repita depois de configurar `PUBLIC_SITE_URL` no Supabase. A criação de uma conta de teste e a confirmação de entrega pelo Resend fazem parte da validação integrada.


O arquivo `config.toml` declara as regras das Edge Functions. Verifique cada regra no projeto vinculado antes de abrir a prévia.

| Funções | Verificação |
| --- | --- |
| `funil-enviar` | Entrada pública. Conferir requisição válida e os limites do formulário. |
| `titular-pedido` (T-053) | Entrada pública (formulário de direitos do titular, mesmos secrets do funil). Conferir campo isca, limite de 5 pedidos por hora e o 429 no sexto. |
| `convite-validar` e `cadastro-concluir` | Entrada pública por token. Conferir convite inválido, vencido, consumido e válido. |
| `lembretes` | Execução pelo cron com `CRON_SECRET`. Conferir recusa sem o segredo e o acionamento em ambiente de teste. |
| `convite-gerar`, `notificar` e `aluno-boas-vindas` | JWT ativo na configuração. Os handlers também conferem a identidade e o papel conforme a operação. |

Primeiro, confirme o projeto em São Paulo, o Auth com cadastro direto desabilitado, as URLs de retorno e os perfis administrativos. Compare as migrações aplicadas com a pasta `migrations/`, verifique o domínio do Resend e confira as funções do projeto vinculado. Depois, use contas e endereços de teste para percorrer funil, convite, cadastro, agenda, materiais e recebimento de e-mails.

O cadastro envia o E1 pelo caminho normal. A ficha de aluno oferece o reenvio manual para administradores. Teste o aceite e a entrega com uma ficha de teste ativa, e confirme a recusa para conta sem permissão. A aplicação usa uma chave por tentativa para repetir a mesma requisição sem duplicar o envio durante a janela de idempotência do Resend.
