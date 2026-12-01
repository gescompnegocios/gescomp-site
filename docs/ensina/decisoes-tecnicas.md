# Decisões técnicas: GESCOMP Ensina

Formato: data, decisão, motivo, alternativa descartada, situação.

## D-001 · Hospedagem do app: Worker separado com assets estáticos (18/11/2026)
- **Decisão:** o app fica em `ensina/` no mesmo repositório e publica num segundo Worker (`gescomp-ensina`), com `ensina/wrangler.jsonc` próprio (`assets.directory = ./dist`, `not_found_handling = single-page-application`), diretório raiz `ensina` e Custom Domain `ensina.gescompnegocios.com.br`.
- **Motivo:** o site atual já usa Workers com assets (`wrangler.jsonc`); o Worker `gescomp-site` só serve `./publicar`, então `ensina/` e `supabase/` não vazam para o site contábil; o subdomínio isola o risco.
- **Alternativa descartada:** Cloudflare Pages (o pacote aceita, mas seria um segundo modelo de hospedagem para manter); servir o app dentro de `publicar/` (misturaria o app com o site contábil e o deploy dele).
- **Situação:** proposta; a criação do projeto na Cloudflare depende do "sim" do Sr. Rafael e da conta definida (ver `duvidas.md`).

## D-002 · Stack do app: Vite + React + TypeScript + Tailwind (18/11/2026)
- **Decisão:** seguir a stack do pacote (`arquitetura.md`): SPA com Vite, React Router, Tailwind e `@supabase/supabase-js`.
- **Motivo:** é o que o pacote do cliente especifica; o app é todo autenticado e protegido por RLS, sem necessidade de renderização no servidor; um SPA estático hospeda direto nos assets do Worker, sem adaptador.
- **Alternativa descartada:** Next.js (padrão da produtora), porque no Cloudflare exige adaptador (OpenNext) e um Worker com código, mais peças para pouco ganho neste app. A página pública `/` precisa de título, descrição e Open Graph próprios; isso cabe no `index.html` do Vite.
- **Situação:** confirmada na T-002 (19/11/2026). App criado com essa stack; build, tipos e lint passam.

## D-003 · Tokens visuais do app: usar os valores reais do CSS do site (18/11/2026)
- **Decisão:** o tema do Tailwind do app usa os tokens de `publicar/assets/css/site.css` (ex.: `#003F4A`, `#0B5963`, `#0A7A82`, laranja `#F28A1E`, âmbar `#FFB547`, fundo `#F1F5F4`, texto `#12292D`/`#45585B`, borda `#BFE6E2`, raio de card 20 px, botão 12 px e 48 px de altura, sombra `--sombra-card`, Bricolage Grotesque e Figtree) em vez das cores de `identidade-visual.md`, que não batem com o site. O botão laranja usa texto `#003F4A`, como no site.
- **Motivo:** o pacote manda conferir os tokens reais na T-001 e seguir o site; texto branco sobre o laranja reprova no contraste AA (cerca de 2,5:1 com `#F28A1E` e 4,0:1 com `#D87319`), enquanto `#003F4A` sobre `#F28A1E` dá cerca de 4,7:1.
- **Alternativa descartada:** a paleta literal de `identidade-visual.md` com texto branco no botão (diverge do site e reprova no contraste).
- **Situação:** confirmada na T-002 (19/11/2026). Os tokens estão em `ensina/src/index.css` (bloco `@theme`). O azul do encarte como acento continua possível, se a cliente quiser.

## D-004 · Site principal: Pixel só no app e nada de script inline novo (18/11/2026)
- **Decisão:** o Meta Pixel fica só no app (como na arquitetura do pacote). Na T-005, o comportamento da entrada dividida vai em arquivo de `/assets/js/`, sem `<script>` inline, e o link para o subdomínio é um `<a href>` comum.
- **Motivo:** a CSP de `publicar/_headers` aceita um único hash de script inline e não libera domínios da Meta; links comuns não são limitados pela CSP. Assim o `_headers` do site contábil não precisa mudar.
- **Alternativa descartada:** Pixel no site principal (exigiria mudar a CSP e o aviso de privacidade do site contábil); script inline com novo hash (mexe em `_headers` a cada ajuste).
- **Situação:** proposta para a T-005/T-008.

## D-005 · Versões exatas e dependências além do pacote (19/11/2026, T-002)
- **Decisão:** todas as dependências em `ensina/package.json` estão com versão exata (sem `^` nem `~`), mais `package-lock.json` e `.npmrc` com `save-exact=true`. A instalação foi feita com `--ignore-scripts`. No lock só há um pacote com script de instalação, o `fsevents` (opcional, só macOS, não instala no Windows nem no Linux do build).
- **Do pacote do cliente:** `react`, `react-dom`, `react-router-dom` 7.18.5, `@tanstack/react-query`, `react-hook-form`, `zod`, `date-fns`, `date-fns-tz`, `lucide-react`, `@supabase/supabase-js`. Tailwind 4.3.5 (via `@tailwindcss/vite`, tema no CSS com `@theme`, sem `tailwind.config.js`).
- **Acréscimos que o pacote não cita (justificativa):** `@hookform/resolvers` (liga o zod ao react-hook-form; sem ele não há validação por esquema). Ferramentas de desenvolvimento, que não vão para o navegador: `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `@types/node` (config do Vite), `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`, `prettier`.
- **TypeScript fixado em 6.0.3 (não 7.0.2, que é a última):** `typescript-eslint` 8.73.0 declara suporte a `>=4.8.4 <6.1.0`. Reavaliar quando o `typescript-eslint` aceitar a série 7.
- **FullCalendar não foi instalado:** só entra na tarefa da agenda, para não pesar agora.
- **Situação:** vigente.

## D-006 · `npm audit` da T-002: 11 avisos altos, todos em `picomatch`, sem correção disponível (19/11/2026)
- **Fato:** `npm audit` aponta `picomatch` 4.0.7 (GHSA-fc5q-39xc-vjpf, ReDoS em extglobs repetidos, faixa `<=4.0.7`). A 4.0.7 é a última versão publicada. Ele entra por `tinyglobby` e `fdir`, usados pelo Vite e pelo `typescript-eslint`, ou seja, só em ferramentas de desenvolvimento e no build. **Não vai para o código entregue ao navegador.**
- **Por que não corrigi:** a única "correção" oferecida pelo npm é `npm audit fix --force`, que rebaixaria o Vite para 6.2.7 e o plugin do React (regressão). Não foi usado `--force`.
- **Risco:** baixo (só afeta quem passa padrões maliciosos ao glob durante o build). **Ação:** rodar `npm audit` de novo na T-027 e atualizar quando sair `picomatch` corrigido.
- **Situação:** aceita, a reavaliar na T-027.

## D-007 · Tokens extras, componentes e estrutura do app (19/11/2026, T-002)
- **Tokens que o site não tem, acrescentados ao tema:** `borda-campo` `#70868A` (borda de campos com contraste 3:1 sobre branco; o `#BFE6E2` do site é claro demais para campo), `erro` `#B3261E` e `sucesso` `#1E6B47` com fundos claros (AA sobre branco). O restante vem do site (D-003). Largura do container 1180 px, como no site.
- **Visual:** sem tema escuro nesta fase (o site tem, o app não). Selo (`Badge`) com cantos de 6 px, sem formato de pílula; `EmptyState` sem moldura; `Card` só onde houver conteúdo.
- **Fontes:** só os arquivos `latin` (Bricolage Grotesque e Figtree), copiados de `publicar/assets/fonts/` para `ensina/public/fonts/` com as licenças OFL; `font-display: swap`; preload dos dois no `index.html`. Se algum texto precisar de `latin-ext`, copiar o arquivo correspondente.
- **Modal e Sheet:** feitos com o elemento nativo `<dialog>` (foco preso e tecla Esc do navegador), sem biblioteca. O menu do celular é um Sheet pela esquerda.
- **Nome do app:** escrito em texto (`GESCOMP Ensina`). O logotipo do Ensina não existe no pacote; o `favicon-48x48.png` é o do site contábil, copiado só como provisório.
- **Situação:** vigente.

## D-008 · Cabeçalhos, robots e CSP do app (19/11/2026, T-002)
- **`public/_headers`:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'` (só essa diretiva, que não quebra o Vite), `Permissions-Policy` fechada, HSTS sem `includeSubDomains` (igual ao site), cache longo e imutável em `/assets/*` e `/fonts/*`, e `X-Robots-Tag: noindex` nas rotas privadas.
- **CSP completa: fica para a T-027.** Ela precisa liberar o Supabase (`connect-src`), o Meta Pixel (`connect.facebook.net`) e o `frame-src` do vídeo/Zoom, e só dá para testar com o app completo.
- **A conferir no primeiro deploy (HIPÓTESE):** se o `_headers` vale também para as respostas do fallback de SPA (`/aluno/*`, `/painel/*`). O `robots.txt` já bloqueia essas rotas de qualquer forma.
- **`public/robots.txt`:** bloqueia `/aluno`, `/painel`, `/cadastro`, `/entrar`, `/redefinir-senha` (prefixos, o que cobre os subcaminhos) e também `/esqueci-a-senha`, que não estava na lista do pedido mas é o mesmo tipo de tela. Sem `Sitemap` por enquanto (tarefa de SEO).
- **Situação:** vigente.

## D-009 · Supabase, Pixel e proteção de rotas ainda não ligados (19/11/2026, T-002)
- **`lib/supabase.ts`:** o cliente é criado só na primeira chamada de `obterSupabase()`. Se faltar `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY`, lança `ErroDeConfiguracao` com mensagem em português; as rotas que não usam o banco não são afetadas (hoje nenhuma usa). Recusa chave que não seja a pública (JWT com papel diferente de `anon` ou prefixo de chave secreta).
- **`lib/pixel.ts`:** sem ID válido, tudo é no-op. Mesmo com ID, nenhuma tela chama `iniciarPixel()` ainda: falta definir o consentimento (LGPD) e o texto de privacidade (T-008/T-023).
- **Rotas `/aluno` e `/painel`:** ainda abertas, sem login. A proteção por sessão e papel vem na tarefa de autenticação (marcada com TODO nos layouts). A segurança real é a RLS do banco.
- **Situação:** vigente até as tarefas indicadas.

## D-010 · Entrada dividida dentro da abertura, só HTML e CSS (19/11/2026, T-005)
- **Decisão:** o bloco "Contabilidade | Mentorias e Cursos" fica dentro de `section#inicio.abertura`, antes de `div.abertura-grade`, com classes novas `.entrada*` no bloco "Abertura" de `site.css`. Sem JavaScript novo e sem `<script>` inline (D-004): os botões são `<a href>` comuns para `https://ensina.gescompnegocios.com.br/entrar` e `https://ensina.gescompnegocios.com.br/`, na mesma aba.
- **Motivo:** a abertura é a tela de entrada atual (diagnóstico seção 4); inserir antes da grade mantém H1, botões, prova do Google e onda como estavam (diff só com linhas adicionadas). CSP e `_headers` não precisam mudar.
- **Escolhas de visual:** filetes em vez de caixas; "Área do aluno" em branco com texto #003F4A (o laranja segue exclusivo do WhatsApp, para não haver dois botões principais na mesma dobra); contraste AA calculado em todos os pares. Contabilidade é o lado "atual" (filete laranja) e leva a `#servicos`.
- **Verificação do Rio:** SHA-256 por conteúdo de 10 trechos (index.html: `section#rio` e `<defs>`; site.css: l.19, l.20, l.37–52 e regra das ondas; site.js: l.3–7, 47, 481 e 493–502), antes e depois, todos idênticos (valores em `progresso.md`, T-005). O script de apoio ficou fora do repositório; vale refazer a prova a cada mudança futura em `site.css` ou `site.js`.
- **Não feito (decisão do Sr. Rafael):** `<template id="secao-cursos">` e o `[LINK-DA-PLATAFORMA]` ficam como estão (Q-004 aberta); `llms.txt`, `sitemap.xml` e `robots.txt` não foram alterados nesta tarefa (a linha do Ensina no `llms.txt`, do diagnóstico 9.8, segue como proposta).
- **Situação:** aplicada localmente, não publicada.

## D-011 · Páginas legais em `src/config/textos.ts`, como minuta (19/11/2026, T-008)
- **Decisão:** o texto de `/regras` e `/privacidade` fica em `ensina/src/config/textos.ts` (dados estruturados, com `**negrito**` e `[link](destino)` em texto simples; renderizado por `PaginaLegal`/`TextoInline`, sem HTML cru). Os dois documentos têm `situacao: 'minuta'` e mostram "Minuta provisória" no topo e a data da última atualização. Pontos sem regra definida (P2: remarcação, falta sem aviso, cancelamento e reembolso; mais prazo vencido para marcar, uso do material e encarregado de dados) usam o campo `aDefinir` e aparecem como "A definir com a GESCOMP". Nada foi inventado.
- **Dados da empresa usados:** razão social, CNPJ e CRC (públicos no site contábil) e o e-mail do pacote. O WhatsApp aparece só como "o WhatsApp que você usou no seu atendimento", porque o número vem de `configuracoes` (T-014) e não foi dado no pacote.
- **Linguagem:** "elaborado com base na LGPD", com base legal citada com cautela e transferência internacional marcada para a revisão jurídica. Nunca "adequado" ou "garantido".
- **Situação:** vigente até o texto final do jurídico (T-023 a T-026). Ao receber, trocar `situacao` para `'final'`.

## D-012 · Meta Pixel: sem banner nesta fase, só em páginas públicas, sem configuração automática (19/11/2026, T-008)
- **Decisão 1, sem banner de cookies:** o aviso fica na política (seção "Meta Pixel e cookies"), conforme `seguranca.md`. O Pixel carrega assim que há `VITE_META_PIXEL_ID`, sem consentimento prévio. Isso é um risco jurídico a decidir na revisão (T-023/T-024): ver Q-009.
- **Decisão 2, onde roda:** `config/seo.ts` marca cada rota com `rastrear`. Só `/`, `/quero-minha-mentoria`, `/regras`, `/privacidade` e o agradecimento do funil enviam PageView. `/cadastro/:token` e `/redefinir-senha` nunca (o endereço leva token, e o Pixel enviaria a URL à Meta), nem `/aluno`, `/painel`, `/entrar`, `/esqueci-a-senha` e a 404.
- **Decisão 3, sem dado pessoal por construção:** `lib/pixel-nucleo.ts` só aceita eventos sem parâmetros, ou `ViewContent` com `content_name` de uma lista fechada (`'pagina-da-mentoria' | 'funil'`); o compilador barra o resto (teste com `@ts-expect-error`). Antes do `init` é enviado `fbq('set','autoConfig',false,ID)`, que desliga o rastreio automático de cliques e a correspondência avançada da Meta (leitura de campos de formulário).
- **Decisão 4, uso pelas outras tarefas:** `import { pixel } from '@/lib/pixel'` e chamar `pixel.lead()` (T-007, ao enviar o funil), `pixel.contato()` (clique no WhatsApp) e `pixel.cadastroConcluido()` (cadastro do aluno). PageView e ViewContent da página da mentoria saem de `app/RaizDoApp.tsx`. O ID nunca é gravado; sem ele nada carrega.
- **Situação:** vigente. A CSP completa da T-027 precisa liberar `connect.facebook.net` e `www.facebook.com`.

## D-013 · SEO e noindex por rota, no navegador e nos cabeçalhos (19/11/2026, T-008)
- **Decisão:** `config/seo.ts` é a tabela única (título, descrição, canonical, indexar, rastrear). `app/RaizDoApp.tsx` (raiz do roteador) aplica a cada rota: título, `meta description`, `meta robots` (`noindex, nofollow` nas privadas, na 404 e no agradecimento do funil), canonical e Open Graph básico (`og:title/description/url/type/site_name/locale`, `twitter:card=summary`). Sem `og:image`: a imagem 1200x630 depende da cliente. O `index.html` traz o padrão (home) para quem não executa JavaScript.
- **Reforço no servidor:** `public/_headers` ganhou `X-Robots-Tag: noindex, nofollow` também em `/aluno`, `/painel` (a raiz, porque `/x/*` pode não casar com `/x`), `/esqueci-a-senha` e `/quero-minha-mentoria/obrigado`.
- **Detalhe consciente:** o `robots.txt` bloqueia as áreas privadas e, por isso, o buscador não lê o `noindex` delas; o `noindex` vale como cinto de segurança (links externos, robôs que ignoram o robots). O agradecimento do funil NÃO está no `robots.txt`, para o `noindex` ser lido.
- **Limite do SPA:** o `noindex` por rota é aplicado por JavaScript (o Google executa; outros robôs talvez não), por isso o reforço em `_headers`, a conferir no primeiro deploy (HIPÓTESE de D-008: se `_headers` vale nas respostas do fallback de SPA).
- **Teste:** `npm test` (`node --test`, Node 22.18 ou mais novo, sem pacote novo) roda `src/lib/pixel-nucleo.test.ts`; `tsc -b` também confere esse arquivo (via `tsconfig.node.json`).
- **Situação:** vigente.

## D-014 · Lógica de e-mail em módulos puros, sem Deno nem pacotes (20/11/2026, T-010)
- **Decisão:** tudo o que é lógica (modelos, `.ics`, montagem e envio ao Resend, CORS, JWT/papel, permissões e fluxos do `notificar`) fica em módulos TypeScript sem `Deno.*`, `npm:` ou `jsr:`, com dependências por parâmetro. `index.ts` e `_shared/supabaseAdmin.ts` são a única casca Deno (sem teste no Node). Testes: `node --test` (Node 22.18+), sem pacote novo; `supabase/package.json` não tem dependências e só existe para o Node tratar os `.ts` como módulos.
- **Resend por `fetch` na API REST** (`POST https://api.resend.com/emails`, campos `reply_to`, `scheduled_at`, `attachments[].content` em base64 UTF-8), em vez do SDK `npm:resend` do `resend.md`: o módulo roda e é testado igual no Deno e no Node, sem dependência. O `btoa(ics)` do exemplo do pacote quebra com acentos; usamos UTF-8 para base64. Os nomes dos campos seguem a API REST conforme conhecida; **a conferir no primeiro envio real (T-034)**.
- **Datas:** `_shared/datas.ts` usa só `Intl` (fuso `America/Sao_Paulo`), porque `ensina/src/lib/datas.ts` depende de `date-fns`/`date-fns-tz`. Mesmo formato (dd/mm/aaaa, 24 h).
- **Situação:** vigente.

## D-015 · `.ics` em UTC, sem VTIMEZONE; duas cópias idênticas (20/11/2026, T-010)
- **Decisão:** `DTSTART`/`DTEND` em UTC (`Z`), como manda `emails.md`; o evento aparece no horário de Brasília para quem usa Brasília (sem horário de verão desde 2019, e o instante UTC não depende de regra de fuso). `UID = encontro-<id>@gescompnegocios.com.br` (fixo), `SEQUENCE = encontros.remarcacoes`, 90 minutos (ou o `fim` do encontro), linhas com CRLF dobradas em 75 octetos sem partir caractere UTF-8, textos escapados, só links http(s). O link do Google Agenda leva as datas em UTC e `ctz=America/Sao_Paulo`.
- **Duas cópias:** `supabase/functions/_shared/ics.ts` e `ensina/src/lib/ics.ts` são idênticas e sem imports (o Vite e o Deno não compartilham pasta). Um teste falha se divergirem. **Formatar com o Prettier do `ensina/`** (config copiada em `supabase/.prettierrc.json`); quem editar uma cópia, copie para a outra.
- **Situação:** vigente.

## D-016 · Layout dos e-mails e textos que o pacote não define (20/11/2026, T-010)
- **Layout:** tabelas e CSS inline, 600 px (atributo `width` + `max-width`), sem imagem, fonte ou CSS externo, botão com cor e espaçamento na célula (funciona no Outlook), cores do site (D-003): petróleo escuro `#003F4A` no topo, laranja `#F28A1E` com texto `#003F4A`. **Não há logotipo do Ensina no pacote**: o topo é o nome em texto ("GESCOMP Ensina"). Todo texto de pessoa é escapado; URLs só http(s).
- **Onde `emails.md` é omisso (a aprovar pela Gabriela, ver Q-012 e Q-013):** corpo do E7 (só havia o assunto); botão "Entrar na área do aluno" no E10; linha do Zoom quando o encontro ainda não tem link; "encontro(s)" escrito no singular ou no plural; E6 sem botão (como no pacote).
- **`notificar`:** E7 sai junto com o E5 quando o encontro foi criado pelo aluno (o aluno só pode pedir `encontro_confirmado`); o aluno não repete a confirmação (409 se já houver `emails_log` enviado); falha do Resend devolve 200 com `ok: false`, erro em `emails_log`, sem desfazer a ação principal; encontro alheio ou inexistente dá a mesma resposta 403 para o aluno.
- **Situação:** vigente.

## D-017 · Página inicial: textos em arquivos de conteúdo, módulos fora do banco por enquanto (20/11/2026, T-006)
- **Decisão:** os textos de `/` ficam em `ensina/src/config/pagina-inicial.ts` e os módulos, temas complementares e material de apoio em `ensina/src/config/modulos.ts` (formato fácil de editar, mesmos campos de `modulos-e-temas.md`). Formatos e valores (R$ 150, R$ 270, R$ 500) estão em `FORMATOS`, em `pagina-inicial.ts`; a tela e o JSON-LD leem do mesmo lugar, então não divergem.
- **Divergência do pacote:** a T06 pede ler `temas` e `formatos` do Supabase. O banco ainda não está ligado ao app (D-009), então o critério "mudar um valor em `formatos` muda a página" fica para quando a leitura entrar; os dados já têm o formato certo para trocar a fonte sem mexer nas seções.
- **Layout:** `LayoutPublico` deixa a página inicial sem a coluna centralizada (as faixas coloridas vão de ponta a ponta); as demais rotas públicas não mudaram. Seções em `src/components/inicio/`, com `<details>` nativo nos módulos e nas perguntas (sem JavaScript extra, teclado e leitor de tela funcionam de graça).
- **Visual (padrao-premium):** tipografia editorial, filetes e números no lugar de cards com ícone; valores em linhas, com o pacote de 4 encontros em destaque (fundo claro e filete laranja, sem selo em pílula); duas faixas escuras só com texto ("O que muda" e a chamada final); sem foto da Gabriela (não há foto aprovada), a seção dela usa só tipografia; o vídeo é a única imagem.
- **Situação:** vigente.

## D-018 · Vídeo: variável `VITE_VIDEO_URL`, arquivo fora do repositório e capa de um quadro do vídeo (20/11/2026, T-006)
- **Decisão:** `VideoApresentacao` usa `VITE_VIDEO_URL` (https ou caminho do site) ou, sem ela, `/video-apresentacao.mp4`. No segundo caso confere com um `HEAD` se o arquivo existe de verdade (o fallback de SPA responde 200 com HTML, então só o tipo `video/*` vale). Sem vídeo, mostra a capa com "Vídeo de apresentação em breve". Com vídeo: `<video preload="none">` com capa, botão "Assistir" e nenhum byte do vídeo antes do clique (testado: só o `HEAD` antes, `GET` depois do clique).
- **Repositório público:** `ensina/.gitignore` ganhou `public/*.mp4` e `public/**/*.mp4`; o .mp4 de 12 MB NÃO foi copiado. O vídeo é vertical (576x1024, cerca de 1 min 38 s), por isso o player é 9:16. O vídeo já traz legendas na imagem; o resumo em texto ao lado do player só repete o que o vídeo e a página dizem (não é transcrição completa).
- **Capa:** `public/img/video-capa.webp` (432x768, 17 kB), um quadro sem legenda tirado do vídeo da Gabriela com `ffmpeg` (leitura do arquivo de `05-referencias`, que não foi copiado). É a única imagem dela no repositório público: avisar a cliente (Q-015).
- **A conferir no deploy:** como o .mp4 não vai pelo Git, em produção o vídeo precisa vir por `VITE_VIDEO_URL` ou ser enviado à hospedagem à parte (P10, T-022). A CSP da T-027 precisa liberar `media-src` para o endereço escolhido.
- **Situação:** vigente.

## D-019 · UTMs repassadas ao funil pelos botões e JSON-LD enxuto (20/11/2026, T-006)
- **Decisão 1:** os três botões "Quero minha mentoria" (abertura, formatos e chamada final, componente `BotaoDoFunil`) levam a `/quero-minha-mentoria` com só `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` e `fbclid` da visita (`lib/utm.ts`, com teste); qualquer outro parâmetro da URL (por exemplo um token) fica para trás. A T-007 continua dona da captura em `sessionStorage`.
- **Decisão 2:** o endereço do funil é `/quero-minha-mentoria` (`ROTAS.funil`), como em `telas.md`; o pedido citava `/funil`, que não existe.
- **Decisão 3:** JSON-LD `Course` (online, provedor GESCOMP Ensina, instrutora Gabriela com CRC, uma `Offer` por formato em BRL), gerado dos mesmos dados da tela, sem avaliações e sem FAQPage. Teste no navegador: nome, descrição, formatos, preços, cargo e CRC aparecem no texto visível.
- **Pixel:** o `ViewContent` ('pagina-da-mentoria') já sai da `RaizDoApp` via `config/seo.ts` (T-008); nada novo foi preciso.
- **Situação:** vigente.

## D-T09-1 · Autenticação atrás de `ApiAuth`, com simulação desligada em produção (20/11/2026, T-009)
- **Decisão:** `features/auth/api.ts` define `ApiAuth`; `api-real.ts` usa o supabase-js e `api-simulada.ts` (contas `@ensina.test`, sem rede) só existe com `VITE_AUTH_SIMULADA=true` **e** sem `VITE_SUPABASE_URL`/chave pública (com o Supabase configurado, a simulação é ignorada). Sem Supabase e sem simulação, o login diz que o acesso não está configurado. A implementação é carregada sob demanda: as páginas públicas não baixam o supabase-js.
- **Sessão:** quem guarda o token é o supabase-js (`persistSession`, no armazenamento próprio dele). O nosso código nunca escreve token, senha ou e-mail em localStorage, sessionStorage ou cookie; a simulação guarda só o e-mail fictício em sessionStorage. Ao sair ou expirar, o cache do React Query é esvaziado.
- **Guardas:** a decisão é uma função pura (`decidirAcesso`), testada em todas as combinações; a RLS continua sendo a barreira real. Quem acabou de sair vai a `/entrar` sem `voltar`; sessão expirada guarda a rota.
- **Sem dependência nova.** Conversão `as unknown as ClienteAuthMinimo` em `cliente.ts` porque comparar o `SupabaseClient` com a interface mínima estoura o TypeScript (TS2589); a T-034 confere no projeto real.
- **Situação:** vigente.

## D-T09-2 · `voltar` só aceita caminhos de `/aluno` e `/painel` (20/11/2026, T-009)
- **Decisão:** `voltarSeguro` recusa qualquer coisa fora de caminho interno dessas duas áreas e normaliza com `new URL`; depois do login, `voltar` só vale na área do papel (aluno nunca é levado a `/painel`). Lista de ataques testada em `redirecionamento.test.ts`.
- **Situação:** vigente.

## D-T09-3 · Redefinição só pelo link do e-mail; troca de senha exige a senha atual (20/11/2026, T-009)
- **Decisão:** `/redefinir-senha` só mostra o formulário se a página foi aberta pelo link (`#access_token...&type=recovery`, `?code=` ou `?token_hash=`, lido na 1ª renderização, antes de o supabase-js limpar o endereço) e há sessão. Sem isso (acesso direto, link vencido, `#error=...otp_expired`), mostra "Este link expirou..." e "Pedir novo link". Assim, uma sessão roubada não consegue trocar a senha sem a atual por essa rota. Recarregar a página depois de abrir o link pede um novo link (limitação aceita).
- **Meus dados:** a troca confere a senha atual com um novo `signInWithPassword` do mesmo e-mail antes de `updateUser`. Senha: mínimo de 8 caracteres, máximo de 72 bytes (limite do bcrypt), espaços contam, sem trim.
- **Após redefinir:** a pessoa entra direto na própria área (fluxo padrão do Supabase). **"Esqueci a senha"** mostra sempre a mesma resposta; só falha de rede e excesso de pedidos aparecem.
- **Nova rota:** `/painel/meus-dados`; `/painel/configuracoes` continua para as configurações. O `/aluno/perfil` ("Dados e senha") fica com a tarefa do aluno e pode reaproveitar `FormularioTrocarSenha`.
- **Situação:** vigente.

## D-020 · Funil: regra no servidor, cópia no navegador e teste de paridade (21/11/2026, T-007)
- **Decisão:** a qualificação e a pontuação são calculadas só em `supabase/functions/funil-enviar/regras.ts`. `ensina/src/config/funil.ts` tem a mesma regra para mostrar as perguntas, para a simulação e para os testes do navegador. O teste `funil-enviar.test.ts` importa as duas cópias e falha se perguntas, opções, pontos, regra, temas, UFs ou mensagem divergirem. Quem mudar uma pergunta ou pontuação edita as duas.
- **O que se grava:** em `leads` vão os **rótulos** legíveis (`perfil`, `crc_situacao`, `quando`, `investimento`) e o tema em `tema_slug` (ou `tema_outro`, com `tema_slug` nulo, em "Outro assunto"). O navegador só manda `id`s; qualquer `qualificado`, `pontuacao`, `status` ou `codigo` enviado por ele é ignorado.
- **Pixel `Lead`** só para qualificados (como em `fluxo-completo.md`, passo 2), sem dado pessoal (D-012). `Contact` no clique do botão do WhatsApp.
- **Mensagem do WhatsApp:** "Olá, Gabriela! Sou [Nome completo] e respondi o questionário da GESCOMP Ensina (código GE-XXXX). Tenho interesse no tema [Tema]. [frase do perfil]". A frase do perfil é por opção ("Sou estudante de Ciências Contábeis.", "Sou recém-formado(a).", "Já atuo na área contábil.", "Tenho empresa e quero entender a parte contábil.", "Meu perfil: outro."), para a frase não ficar gramaticalmente torta.
- **Situação:** vigente (perguntas e regra aguardam a aprovação da Gabriela, P1, ver Q-018).

## D-021 · Funil: limite por IP, deduplicação e o que o SQL não tem (21/11/2026, T-007)
- **Limite de 5 envios por hash de IP por hora:** o IP vira HMAC-SHA256 com `IP_HASH_SALT` (`leads.ip_hash`); o IP puro nunca é gravado nem registrado em log. Sem o sal a função recusa gravar (500). Como o SQL não tem tabela de envios, o limite **conta fichas** com aquele `ip_hash` gravadas ou atualizadas na última hora. Limitação conhecida: reenvios do mesmo WhatsApp atualizam uma ficha só e contam como 1. Para contar cada envio, a T-034/T-003 pode acrescentar uma tabela `funil_envios (ip_hash, criado_em)` com RLS (ver Q-019); `RepositorioFunil.contarEnviosDoIp` isola essa troca.
- **Sem IP na requisição** (não deve ocorrer atrás do Supabase): todos caem num mesmo grupo e o limite vale igual.
- **Deduplicação (30 dias, por `criado_em`):** só fichas `novo`, `em_conversa` ou `convite_enviado` (regra do pacote). A ficha recebe as respostas novas, uma linha em `observacoes` ("dd/mm/aaaa às hh:mm · Novo envio do funil (...)"), `ip_hash` e aceite atualizados; **a origem (UTM) da primeira visita é mantida**; `novo` acompanha o novo resultado (pode virar `nao_qualificado`); `em_conversa` e `convite_enviado` não mudam. O resultado mostrado é o do novo envio, com o código da ficha. Ficha `nao_qualificado`, `cadastrado` ou `perdido` **não** é reaproveitada: gera ficha nova (ver Q-020). O E3 não é reenviado na atualização.
- **Honeypot:** campo `site_empresa` (fora da tela, `tabindex -1`, `aria-hidden`). Preenchido, a função responde como se tivesse dado certo (código falso, sem link) e não grava, não avisa e não conta no limite.
- **Validação própria (sem pacote no Deno):** nome e cidade só com letras (acentos, espaço, apóstrofo, ponto, hífen; barra `<`, `>` e números); nome exige 2 palavras; WhatsApp com DDD (10 ou 11 dígitos, celular com 9), com ou sem 55; corpo até 10 KB; `Content-Type: application/json` obrigatório (força o preflight do CORS); campos desconhecidos são descartados; `referrer` guardado sem consulta nem fragmento. `dificuldade` aceita qualquer texto (escapado nos e-mails).
- **E3:** enviado só para lead **novo** qualificado e com `configuracoes.aviso_novo_lead` ligado, pelo modelo e pelo `enviarEmail` do `_shared`; falha do Resend não perde o lead (fica em `emails_log`).
- **Código `GE-XXXX`:** gerado no servidor com `crypto.getRandomValues` (sem viés), alfabeto de 31 letras e números sem I, L, O, 0 e 1 (o mesmo de `gerar_codigo_lead()`); em colisão (23505) tenta de novo, até 8 vezes.
- **Situação:** vigente.

## D-022 · Funil no navegador: API atrás de interface, simulação desligada em produção (21/11/2026, T-007)
- **Decisão:** a tela só conhece `ApiFunil`. `criarApiReal` chama `POST {VITE_SUPABASE_URL}/functions/v1/funil-enviar` (cabeçalho `apikey` com a chave pública, se houver). `api-simulada.ts` só é carregada com `VITE_FUNIL_SIMULADO=true` (import dinâmico): sem a variável, o pacote de produção não contém a simulação (conferido por `grep` no `dist`). A simulação não faz rede, usa um número de WhatsApp fictício, aplica a mesma regra, mantém o código por WhatsApp e recusa o 6º envio da sessão. Com ela ligada a tela mostra "Modo de teste: nada é enviado nem gravado."
- **Respostas e resultado** ficam no `sessionStorage` (try/catch; formato conferido na leitura; o link do resultado só vale se começar com `https://wa.me/`). O rascunho some depois do envio. `/quero-minha-mentoria/obrigado` sem resultado volta ao funil.
- **Origem da visita** (UTMs, `fbclid`, referrer externo sem consulta) capturada em `main.tsx` na primeira visita da sessão (`lib/atribuicao.ts`); se a primeira visita não tinha campanha e a seguinte tem, a campanha passa a valer.
- **Acessibilidade e toque:** o foco vai ao título a cada passo; o erro de um campo some assim que ele é corrigido (sem isso o texto que desaparecia ao sair do campo empurrava o botão no meio do toque e o toque no aceite se perdia: bug achado nos testes de navegador); o `Checkbox` compartilhado passou a ter a linha inteira com 48 px de altura (mudança visual mínima).
- **`AvisoLegal` no funil:** trocado pelo link dentro do aceite ("Li e aceito a política de privacidade", abre em outra aba com `LinkLegal`), para não repetir a mesma frase duas vezes na tela.
- **Situação:** vigente.

## D-010b · Abertura dividida refeita; a versão 1 foi substituída (21/11/2026, T-005 v2)
- **Decisão:** a D-010 (faixa "Contabilidade | Mentorias e Cursos" antes de `div.abertura-grade`, só HTML e CSS) foi **substituída**. A abertura agora é `section#inicio.abertura-dividida`: no computador duas metades 50/50 (Contabilidade em #0A7A82, GESCOMP Ensina em #003F4A); no celular duas abas com `entrada.js`.
- **Por quê:** o Sr. Rafael reprovou a v1 ("horrível e saturada de informação"): duas aberturas empilhadas, cinco selos, cartão de avaliação e quatro botões. A cliente (Gabriela) pediu a divisão ao meio, só na abertura.
- **JavaScript:** `assets/js/entrada.js`, arquivo externo com `defer` (a CSP só aceita um hash inline, D-004; `_headers` não mudou). Progressive enhancement: sem JavaScript as metades ficam empilhadas e o seletor do topo vira dois links de âncora (`#contabilidade`, `#ensina`). Com JavaScript e menos de 900 px o script põe `.abas-ativas` na seção e os papéis ARIA de abas; a partir de 900 px remove tudo e as duas metades ficam visíveis.
- **Visual:** a divisa é a troca de fundo; botão principal da Ensina é branco (o laranja segue exclusivo do WhatsApp); um grifo-pincel por título e em nenhum outro lugar; sem sombra, cartão ou pílula; o token `--fundo-ensina` vive só dentro de `.abertura-dividida` (não toca `:root`).
- **Rio Sergipe:** 10 trechos por SHA-256 por conteúdo, antes e depois, 10/10 iguais (valores em `progresso.md`).
- **Situação:** aplicada localmente, não publicada. Título e frase da metade Ensina aguardam a Gabriela.

## D-023 · Painel de interessados: API atrás de interface, transições no navegador e planilha segura (21/11/2026, T-011)
- **Decisão:** a tela só conhece `ApiInteressados` (`features/painel/interessados/api.ts`). `api-real.ts` usa o supabase-js sob a RLS `admin_all` e nunca foi executada; `api-simulada.ts` (13 fichas fictícias, e-mails `@example.com`, WhatsApp inventados) só existe com `VITE_PAINEL_SIMULADO=true` e é ignorada se o Supabase estiver configurado. Sem Supabase e sem simulação, a lista diz que o banco não está ligado. O pacote de produção não contém a simulação (conferido no `dist`). Uma anotação com `[falhar]` faz a gravação simulada falhar, para ver a reversão.
- **Status:** a Gabriela escolhe só Novo, Em conversa e Perdido. `novo` exige `qualificado`; `nao_qualificado` pode ir a `em_conversa` (regra do pacote) ou `perdido`; `convite_enviado` e `cadastrado` são só do sistema. As regras estão em `status.ts` e valem no navegador; o banco só tem o `check` das seis opções (ver Q-021).
- **Busca:** nome e e-mail sem acento nem maiúsculas (todas as palavras precisam aparecer); só números comparam com o WhatsApp (com ou sem máscara e 55, a partir de 3 dígitos); código completo (`GE-4F7K`, `ge 4f7k`, `4f7k`, alfabeto sem I, L, O, 0 e 1) acha a ficha direto, SEM os filtros (mesmo perdida ou antiga); código parcial cai na busca de texto, com os filtros. Período conta dias do calendário de Brasília.
- **Atualização otimista (TanStack Query):** a lista muda antes da resposta; em erro, só os campos daquela ficha voltam ao valor anterior (não desfaz outra gravação em andamento) e a tela avisa; só a última gravação pendente recarrega a lista. Transição proibida é recusada antes de chamar o servidor. O aviso aparece dentro da ficha, porque a janela (`<dialog>`) cobre os avisos da página.
- **Planilha (CSV):** UTF-8 com BOM, `;`, CRLF, datas dd/mm/aaaa de Brasília, WhatsApp formatado `(79) 90000-0000` (evita notação científica no Excel). Texto que começa com `=`, `+`, `-`, `@`, tabulação ou retorno ganha `'` (sem fórmula injetável); `;`, aspas e quebras de linha vão entre aspas. Exporta a lista como está filtrada e ordenada.
- **Visto:** abrir a ficha grava `visto_em` (uma vez por abertura, sem aviso se falhar) e há "Marcar como não visto". `visto_em` real depende do banco (T-034).
- **Pacote:** a página é carregada sob demanda (`lazy` no `router.tsx`); `Modal` ganhou o lado `direita-larga`. Sem dependência nova.
- **Situação:** vigente.

## D-024 · Link de cadastro (convite): só o hash no banco, função única e painel atrás da mesma interface (25/11/2026, T-012)
- **Token:** 32 bytes aleatórios (43 caracteres base64url); só o SHA-256 vai à coluna `token_hash`. O token existe na resposta de `convite-gerar` (dentro da `url`) e no e-mail E4 agendado; nunca em banco, log ou erro. Por isso a ficha NÃO consegue mostrar o link de novo: ela mostra o convite ativo (tema, formato, valor, validade) e oferece "Gerar novo link". O aviso está na janela de sucesso.
- **Função:** `convite-gerar` (JWT + papel `admin` em `perfis`: 401 sem sessão, 403 para aluno) tem duas ações no mesmo endereço, `gerar` e `cancelar`. Gerar cancela os ativos do lead (e os lembretes deles no Resend), cria o convite, muda a ficha para `convite_enviado` e agenda o E4 para 48 h depois (só com e-mail e se couber na validade). Se mudar a ficha falhar, o convite criado é desfeito. Cancelar devolve `convite_enviado` para `em_conversa`. Lead `cadastrado`: 409 (usa-se a ficha do aluno). Validade vem de `configuracoes.convite_validade_dias` (1 a 60). Valor em centavos no navegador e na função, `numeric` em reais no banco.
- **`convite-validar`:** anônima (`--no-verify-jwt`), devolve só nome, WhatsApp, e-mail, tema, formato e validade do convite válido; `usado`, `expirado` e `invalido` não devolvem dado; cancelado, inexistente e token torto respondem igual; hash comparado em tempo constante; 10 tentativas inválidas por hash de IP por hora (Q-023).
- **Painel:** `ApiInteressados` ganhou `conviteAtivo`, `gerarConvite` e `cancelarConvite`. A API real chama SÓ `supabase.functions.invoke('convite-gerar')` para gerar e cancelar (sem `service_role`, sem escrever em `convites` pelo navegador) e lê `convites` sob a RLS `admin_all` com colunas seguras (sem `token_hash`, `observacao` nem `criado_por`). Erros: 401/403 viram "sem permissão"; 400/404/409 mostram a frase em português do servidor; o resto é genérico. A simulação (`VITE_PAINEL_SIMULADO`) faz tudo em memória, com link `https://ensina.exemplo.test/cadastro/<token>` (a tela de cadastro é a T-013).
- **Cliques:** Gerar link de cadastro (1) → Gerar link, com o formulário já preenchido pelo tema da ficha, 1 encontro, valor do encarte, InfinitePay e hoje (2) → Enviar pelo WhatsApp (3). Trocar o formato troca o valor enquanto ele não foi editado à mão. Regras do formulário em `convite.ts`, com teste de paridade contra o servidor.
- **Situação:** vigente. Nada executado contra Supabase, Resend ou Deno (T-034).

## D-025 · Agenda do painel (disponibilidade, bloqueios, configurações): API atrás de interface, WhatsApp único e janela dentro de janela (25/11/2026, T-014)
- **API:** `ApiAgenda` (`features/painel/agenda/api.ts`) com implementação real (supabase-js sob a RLS `admin_all` em `configuracoes`, `disponibilidade`, `bloqueios`, `formatos`, nunca executada) e simulada (`VITE_PAINEL_SIMULADO=true`, ignorada se o Supabase estiver configurado). `horariosLivres()` (TypeScript) espelha `public.horarios_livres()` só para a pré-visualização "Próximos horários livres"; quem manda é o SQL (conferir na T-034). A semana é salva na ordem criar, alterar, remover, para a Gabriela nunca ficar sem horários se algo falhar no meio.
- **Rotas:** `/painel/disponibilidade` e `/painel/configuracoes` carregadas sob demanda (`lazy`), como a de interessados.
- **Valores dos formatos:** ficam em Configurações, com botão próprio (grava na tabela `formatos`, só o `valor`; nome, destaque e ordem seguem o encarte). Valor em centavos na tela, `numeric` em reais no banco (leitura aceita número ou texto). Limite R$ 10.000,00 (o mesmo do convite) e zero é recusado. LIMITAÇÃO: a página inicial (D-017) e o formulário do link de cadastro (D-024) ainda leem os valores do encarte em `config/pagina-inicial.ts`, não do banco; ligar os dois ao banco é pendência da T-034 (ver progresso).
- **WhatsApp em todos os botões:** o número é `whatsapp_mentorias` ou, se vazio, `whatsapp_escritorio`. No servidor, `funil-enviar`, `convite-gerar` e `notificar` já usavam esse cálculo (e-mails e links do funil). No app, `features/contato/` (`useWhatsAppDasMentorias`, `BotaoWhatsAppDaGabriela`) lê `config_publica()` (RPC pública, devolve só o número); salvar as configurações invalida a consulta. Já usado na tela de erro e no aviso de acesso desativado. As telas futuras (T-015 em diante) devem usar o hook, nunca um número escrito no código. Sem número, o botão fica escondido (nada inventado).
- **Correção de bug (T-012):** `Modal` não impedia o `close` de uma janela interna de chegar à externa (o React o repassa pela árvore). Fechar o formulário "Gerar link de cadastro" com Esc fechava também a ficha. Agora `onClose` chama `stopPropagation()`. Conferido no navegador (antes: restavam 0 janelas; depois: resta a ficha).
- **Situação:** vigente. Nada executado contra Supabase real.

### T-013 — conclusão de cadastro e resposta incerta
- A criação no Auth é externa à transação SQL. Quando a resposta da transação for perdida, excluir o usuário imediatamente pode apagar uma conta já concluída. O núcleo parcial preserva o usuário e retorna `incerto`; falta implementar reconciliação e tratamento operacional antes da entrega.
- A migração local bloqueia convite e lead, grava os dados do aplicativo atomicamente e restringe execução à service_role. A Edge Function futura precisa validar dados novamente, conferir a identidade retornada pelo Auth e tratar erros confirmados versus resultado desconhecido.


## D-026 · Entrada do site principal ajustada ao Adendo 01 (27/11/2026, T-035)

- A versão desktop mantém a divisão 50/50 e os tokens aprovados na T-005. A versão móvel tem os painéis estáticos em sequência, com Contabilidade antes de GESCOMP Ensina.
- Os destinos `#contabilidade` e `#ensina` continuam disponíveis. A chamada «Saber mais» de Ensina leva a `https://ensina.gescompnegocios.com.br/`. No celular, o botão usa a largura do conteúdo e tem alvo mínimo de 50 px.
- Os hashes SHA-256 da marcação de Rio Sergipe, dos seletores CSS e de `assets/js/site.js` permaneceram iguais. A verificação local e o Lighthouse pareado estão concluídos. A prévia Cloudflare e o aceite visual seguem pendentes.


## D-T16-1 · Confirmação de agendamento por destinatário (27/11/2026)

A reserva pelo RPC precede os avisos. Quando um envio falha, o agendamento permanece válido e a tela orienta a confirmação dos detalhes por contato. A função identifica os avisos já aceitos e permite uma nova solicitação para completar o envio pendente. Solicitações repetidas pelo aluno usam uma chave estável por tipo de aviso e encontro. O anexo E5 usa a data de criação do encontro para manter o DTSTAMP estável entre tentativas. [Resend](https://resend.com/changelog/idempotency-keys)

O estado fictício compartilhado entre a área do aluno e a agenda administrativa é usado apenas com a simulação habilitada. Os testes de SQL são revertidos ao terminar.

## D-T17-1 · Identidade de envio do lembrete (27/11/2026)

O lembrete usa chave de idempotência por encontro e contagem de remarcações, mantendo a mesma chave em tentativas da mesma versão e alterando-a em uma remarcação. A atualização do marcador exige que status, horário e versão continuem iguais aos consultados. A idempotência depende do prazo e das regras do provedor; não equivale a uma garantia transacional permanente entre banco e e-mail. O agendamento fica em SQL separado e não contém segredos.


## D-T20-1 · Contratações e acesso compartilhados na simulação (27/11/2026)

O painel, a guarda de rota e a área da aluna compartilham o cadastro fictício na mesma origem. O evento de armazenamento revalida a sessão e atualiza a lista de mentorias de outra aba. A conexão real usa o Supabase e requer verificação de acesso na T-034. O reenvio e a exclusão da ficha têm operação demonstrativa nesta etapa.

### Direção visual · interface do Ensina (27/11/2026)

O site principal é a referência. O menu logado e o cartão do próximo encontro retomam o petróleo escuro da abertura da GESCOMP. O laranja marca a ação principal, e os indicadores do resumo usam a mesma linha de cor abaixo dos números da seção de resultados. As listas e áreas de leitura usam superfícies claras e espaçamento consistente.

## Verificação do artefato do Ensina para a prévia

Gere a saída atual em `ensina/dist` com `npm run build` a partir de `ensina/`. O Worker do Ensina serve esse diretório. O build copia `robots.txt` e `sitemap.xml` de `ensina/public` e gera `dist/_headers` a partir de `ensina/scripts/cloudflare-headers.template`. O `connect-src` permite apenas a origem do Supabase daquele build, sem embutir a origem oficial na homologação. Os arquivos `wrangler.jsonc` preparam o uso exclusivo dos domínios oficiais; antes de fechar aliases hospedados, verificar consumidores e rotas no Cloudflare.

Abra diretamente a entrada, o questionário, as páginas legais e as rotas de painel, aluno, convite e recuperação. As rotas privadas devem receber `X-Robots-Tag: noindex, nofollow`, e o sitemap deve listar apenas as páginas públicas. Para um vídeo ausente, confira pelo tipo `text/html` que recebeu o fallback da SPA. O player só deve aceitar resposta de mídia para o arquivo local padrão.

Repita as checagens na URL de prévia antes de validar a entrega na T-040. Confirme os links entre a abertura da Contabilidade e o Ensina com o subdomínio configurado.
