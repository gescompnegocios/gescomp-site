# Progresso: GESCOMP Ensina

Uma entrada por tarefa: o que foi feito, como foi conferido e o que ficou pendente.

## T-001 · Diagnóstico do repositório atual (18/11/2026)

**Situação:** feita (aguarda conferência do orquestrador).

**O que foi feito**
- Mapeados tecnologia, build, deploy, tela de entrada, Rio Sergipe, tokens visuais e DNS em `docs/ensina/diagnostico.md`.
- Criados `progresso.md`, `decisoes-tecnicas.md` e `duvidas.md` nesta pasta.
- Nenhum arquivo do site foi criado, alterado ou apagado.

**Como foi conferido**
- Mapa local do site (`graphify-out/MAPA-DO-SITE.md`) e `graphify query` com `GRAPHIFY_BACKEND=none`; trechos lidos só nas linhas indicadas.
- Git só leitura: `status`, `log`, `remote -v`, `branch -a`, `ls-files`.
- DNS por `nslookup` no resolvedor público 1.1.1.1 (NS, SOA, A, AAAA, MX, TXT, `_dmarc`, `resend._domainkey`, `send.`, `ensina.`). Nenhum painel aberto.
- `git status --short` no fim: só `docs/ensina/` como novo, nada modificado.

**Pendências**
- Confirmar no painel da Cloudflare (com acesso dado pela cliente): integração do GitHub, diretório raiz, filtro de caminhos e Custom Domain do `gescomp-site`.
- Dúvidas abertas em `duvidas.md` (repositório público ou privado, conta Cloudflare, bloco "Cursos e comunidade", e-mail no domínio, filtro de caminhos).
- `.gitignore` ainda sem `dist/` e pastas locais do Supabase CLI (fazer na T-002/T-003). **Feito na T-002.**

## T-002 · Criar o app `ensina/` (esqueleto) (18 e 19/11/2026)

**Situação:** feita (aguarda conferência do orquestrador). A primeira execução foi interrompida pelo limite de uso e retomada em 19/11; o que já existia foi conferido antes de continuar.

**O que foi feito** (tudo em `02-site/ensina/`)
- Vite 8 + React 19 + TypeScript 6 + Tailwind 4, React Router, TanStack Query, react-hook-form + zod, date-fns e date-fns-tz, lucide-react e `@supabase/supabase-js`, com versões exatas e `package-lock.json` (D-005).
- Tema com os tokens reais do site (D-003/D-007) em `src/index.css`; fontes Bricolage Grotesque e Figtree (latin) em `public/fonts/` com as licenças OFL.
- Componentes base em `src/components/ui/`: Button (e BotaoLink), Input, Select, Textarea, Checkbox, Card, Badge, Modal/Sheet, Toast, Skeleton, EmptyState.
- Três layouts (Público, Aluno, Painel; barra lateral no computador, menu deslizante no celular) e as 20 rotas de `telas.md` como páginas vazias (título e aviso curto), mais página 404 e tela de erro.
- `lib/supabase.ts`, `lib/whatsapp.ts`, `lib/datas.ts` (fuso America/Sao_Paulo, pt-BR), `lib/pixel.ts` (no-op sem ID), `config/rotas.ts`, `config/ambiente.ts`, alias `@/`, ESLint e Prettier (inclui regra que barra `dangerouslySetInnerHTML`).
- `wrangler.jsonc` (`gescomp-ensina`, `./dist`, fallback de SPA), `public/robots.txt`, `public/_headers`, `.env.example` (sem valores), `.node-version` (22).
- `.gitignore` da raiz: acrescentados `dist/`, `ensina/dist/`, `supabase/.temp/`, `supabase/.branches/` (nada removido).

**Como foi testado** (com `NODE_OPTIONS=--max-old-space-size=768`, um comando pesado por vez)
- `npm run lint`: 0 erros, 0 avisos. `npx prettier --check .`: tudo formatado.
- `npm run build` (`tsc -b && vite build`, ou seja, com checagem de tipos): sucesso; `dist/` com `index.html`, 21 kB de CSS e 358 kB de JS (112 kB gzip), `_headers`, `robots.txt` e fontes.
- `npm run preview`: as 20 rotas de `telas.md` mais uma inexistente responderam 200 com o `index.html`, carregando direto (equivale a refresh). Com o Playwright, cada rota mostrou o `<h1>` esperado e houve 0 erros de console; a inexistente mostra "Página não encontrada". O menu do celular abre, navega e fecha. `wrangler.jsonc` tem o fallback `single-page-application` (o wrangler **não** foi executado).
- Capturas em 360 px e 1440 px de uma página por layout (`/entrar`, `/aluno`, `/painel`) com `ferramentas/capturar.js`: 0 problemas, 6 avisos (todos o link "Ir para o conteúdo", que só aparece com foco e mede 1x1 por ficar escondido: falso positivo). Em `Projetos/gescomp-ensina/desempenho/capturas-2026-11-18/`. Na primeira captura o botão "Área do aluno" quebrava linha em 360 px; corrigido e recapturado.
- Varredura de segredos no `ensina/` (sem `node_modules`): nenhuma ocorrência de `service_role`, JWT, chaves `sb_*`, Resend ou padrões de chave. Não existe `.env` no app; `.env` e `ensina/dist/` estão ignorados (`git check-ignore`).
- `npm audit`: 11 avisos altos, todos `picomatch` em ferramentas de build, sem correção disponível (D-006).
- `git status --short` (só leitura): ` M .gitignore`, `?? docs/ensina/`, `?? ensina/`. Nada em `publicar/`, `_headers` nem `wrangler.jsonc` da raiz.
- Servidor de preview encerrado ao final (nada escutando na porta 4173).

**Limitações**
- A primeira captura passou `/entrar` pelo Git Bash, que converteu o caminho; foi refeita com `MSYS_NO_PATHCONV=1` e as duas imagens erradas foram apagadas.
- Não testado no Cloudflare (sem deploy nem wrangler): fallback de SPA e `_headers` valem pelo que a documentação e o `wrangler.jsonc` dizem.

**Pendências**
- `.node-version` em 22: confirmar que o build do Cloudflare aceita (desenvolvido com Node 24).
- Logotipo e favicon próprios do Ensina (hoje texto e o favicon do site). O Instagram do rodapé público ficou de fora: o endereço aparece truncado no HTML do site e a cliente precisa confirmar.
- Rotas `/aluno` e `/painel` sem proteção até a tarefa de login; o botão "Sair" só leva a `/entrar`.
- CSP completa e revisão do `_headers` na T-027; `npm audit` de novo na T-027.
- Q-001 (repositório privado?) precisa de resposta antes do primeiro commit.

## T-005 · Entrada dividida no site principal (19/11/2026) — edição local, nada publicado
**O que foi feito**
- Em `publicar/index.html`, dentro de `section#inicio.abertura`, antes de `div.abertura-grade`: bloco `div.container.entrada` (19 linhas novas, nenhuma removida). Lado **Contabilidade** (título, uma linha com dados que já estão no site, link "Conhecer os serviços" para `#servicos`) e lado **Mentorias e Cursos** (texto baseado em `pagina-da-mentoria.md` e dois `<a href>` comuns: **Área do aluno** → `https://ensina.gescompnegocios.com.br/entrar`; **Mais informações** → `https://ensina.gescompnegocios.com.br/`, um abaixo do outro).
- Em `publicar/assets/css/site.css`: 27 linhas novas (bloco "Entrada dividida (T-005)", logo depois de `.abertura .onda`), só com classes `.entrada*`. Sem JavaScript novo (nenhum `<script>` novo; continuam os 5 de antes). `_headers`, `wrangler.jsonc`, `llms.txt`, sitemap e `<template id="secao-cursos">` intactos.
- Visual: tipografia Bricolage/Figtree, filetes em vez de caixas (laranja no lado atual, branco translúcido no outro), sem pílulas. **Área do aluno** em branco com texto #003F4A; **Mais informações** com contorno branco; o laranja continua só no WhatsApp. Duas colunas a partir de 900 px; empilhado abaixo disso; abaixo de 600 px some só a linha de apoio da Contabilidade (título e link ficam).

**Como foi testado (evidência)**
- **Rio Sergipe intocado:** SHA-256 do texto exato de cada trecho (por conteúdo, não por linha), antes e depois, **10 de 10 idênticos**. Colunas: SHA-256, bytes, linhas (referência), trecho.
    ce2a842ce68c416b2b7a60506763b5f9672858a244435d929ba11a1e91e78c89 26397 - index.html section#rio
    e3f7aa175edf48ce013bccb5c691da30f1b302bf67eca0eaa9884cee9be67e2d 1755 - index.html <defs> filtros
    e2ef8d7bfdcf2d45cd6e1cfee830e1da256cd3c69de0b35599472f39d3786f99 227 l.19-19 site.css vars claro (l.19)
    51c3425718a86d1e601c306f5ec96b15f45ccf512ae47205bc98bdaaacef174a 240 l.20-20 site.css vars escuro (l.20)
    8c9b2061f2483851de79a8d3beeac069272882f72772635cc55afe890f598b0d 883 l.37-52 site.css bloco .rio-* (l.37-52)
    275b2d6add824b44b6125dc6f4e101a5c7558a9ebb55fbffe57aaab996c7f838 120 l.195-196 site.css regra das ondas (l.195-196)
    9f4d8b8d090dd1f080ada1ecc25fb970ac4e7cdf02441fb2edeae1567a96c180 298 l.3-7 site.js retomarRio (l.3-7)
    b3898ee9cdbfb2f03d5f7570d7d679dafe2d5502330bb2b8a8833b6e23561615 163 l.47-47 site.js reduzir-movimento (l.47)
    26be56298bda63e6d4d187025e6e86dfa9966ecf84753eb9cc00a0c334415068 125 l.481-481 site.js fotos ignoram #rio (l.481)
    b710e83304b76738509d1580f49477e7abf56e43fc95db3fc9ca7cded32908c0 913 l.493-502 site.js revelacao exclui #rio (l.493-502)
- **Capturas (375, 768, 1280 e 1440 px, home inteira, antes e depois):** `Empresa/Produtoras/02-Sites-e-Sistemas/Projetos/gescomp-ensina/desempenho/capturas-2026-11-19-T005/{antes,depois}/` (`index-*.png`, recortes `topo-*.png` e `rio-1440.png`). A cena do rio segue animada (barco, gaivota e ondas em quadros diferentes entre as duas fotos). O relatório automático do `capturar.js` é idêntico antes e depois (114 erros e 49 avisos, todos já existentes: carrossel de avaliações fora da tela e sobreposições do texto para leitor de tela); nenhum item novo cita a entrada.
- **Links:** `grep` em `index.html` mostra exatamente as duas URLs acima (linhas 459 e 460), sem `target` e sem JavaScript.
- **Conteúdo contábil:** `git diff --numstat -- publicar` = `27 0 site.css` e `19 0 index.html` (0 linhas removidas); hunks `@@ -445,0 +446,19 @@` (index.html) e `@@ -241,0 +242,27 @@` (site.css). Nenhum texto, preço ou contato existente foi tocado. (O `.gitignore` com 6 linhas novas é da T-002, não desta tarefa.)
- **Contraste (cálculo WCAG):** branco sobre #0A7A82 = 5,10:1; #F3FBFA sobre #0A7A82 = 4,85:1; #003F4A sobre branco = 11,60:1; no tema escuro (#075F66) 7,40:1 e 7,04:1. Todos AA. Foco visível herda a regra global (contorno #E8952F + sombra #003F4A). Alvos de 48 px nos botões e 44 px no link.
- **Peso (Lighthouse não medido: não há Lighthouse instalado nesta máquina e a regra era não instalar):** index.html 108.584 → 109.493 B (+909 B; gzip 19.886 → 20.109, +223); site.css 51.958 → 54.271 B (+2.313 B; gzip 11.844 → 12.277, +433); site.js e demais JS iguais (40.054 B); nenhuma imagem nova e nenhuma requisição nova. Efeito esperado em Performance: desprezível (só texto e CSS).
- Mapa do site regenerado em `GESCOMP/graphify-out/MAPA-DO-SITE.md` (20 páginas, 0 órfãs; o único link "quebrado" segue sendo `[LINK-DA-PLATAFORMA]` dentro do `<template>`, Q-004 aberta; `ensina.gescompnegocios.com.br` aparece como domínio externo). O Chrome rodou com o cadeado de memória e foi encerrado; nenhum servidor ficou aberto.

**Pendências**
- Os dois links só funcionam depois que o app estiver publicado no subdomínio (hoje sem DNS): não publicar esta mudança antes disso (Q-008).
- Tema escuro da entrada não foi fotografado (o site força o claro ao carregar); só o contraste foi calculado.
- Lighthouse real a medir quando houver ferramenta e permissão (T-027 / desempenho).

## T-008 · Regras, privacidade, Pixel e SEO (19/11/2026) — edição local, nada publicado

**Situação:** feita localmente (aguarda conferência). Dois critérios dependem de deploy e de ID real (ver Pendências).

**O que foi feito** (tudo em `02-site/ensina/`)
- `src/config/textos.ts`: texto de `/regras` e `/privacidade` (minuta provisória, "A definir com a GESCOMP" onde falta decisão, ver D-011); componentes `PaginaLegal` e `TextoInline` (negrito e links sem HTML cru); páginas `PaginaRegras` e `PaginaPrivacidade`.
- Rodapé do `LayoutPublico`: links Regras e Privacidade (já existiam) e linha com razão social, CNPJ e CRC (dados públicos do site). `AvisoLegal` e `LinkLegal` (abrem em nova aba) visíveis em `PaginaFunil` (privacidade) e `PaginaCadastro` (regras e privacidade); a T-007 e a tarefa do cadastro devem mantê-los junto do aceite.
- Pixel: `lib/pixel-nucleo.ts` (testável) e `lib/pixel.ts`; `pixel.pageView/viewContent/lead/contato/cadastroConcluido`, sem parâmetros pessoais por tipo (D-012). `app/RaizDoApp.tsx` envia PageView a cada rota pública e ViewContent na página da mentoria.
- SEO e noindex: `config/seo.ts`, `lib/meta-tags.ts`, `RaizDoApp` e `index.html` (Open Graph básico, sem imagem); `_headers` com `X-Robots-Tag` nas rotas privadas (D-013). `robots.txt` conferido: já bloqueava `/aluno`, `/painel`, `/cadastro`, `/entrar`, `/esqueci-a-senha` e `/redefinir-senha`, sem mudança.
- `package.json`: script `test` (`node --test`); `tsconfig.app.json` exclui `*.test.ts` e `tsconfig.node.json` os confere.

**Como foi testado** (`NODE_OPTIONS=--max-old-space-size=768`, um processo pesado por vez, com o cadeado)
- `npm test`: 11 testes passam (sem ID nada carrega; com ID: `set autoConfig false`, `init` e os 5 eventos; PageView sem repetir; só `content_name` fixo).
- `npm run lint`: 0 erros. `npm run build` (`tsc -b && vite build`): ok, 373 kB de JS (118 kB gzip). `prettier --check .`: ok.
- `vite preview` + Playwright (Chromium, 14 rotas): `/regras` e `/privacidade` mostram o texto (1h30, Zoom, sem gravação, 7 dias, sem mensalidade, pontos "a definir"; os 5 fornecedores, hash de IP, e-mail, Meta Pixel); `/`, `/regras`, `/privacidade` e o funil sem `robots` (indexáveis, com canonical e título próprios); `/aluno`, `/aluno/agendar`, `/painel`, `/painel/alunos`, `/cadastro/abc123`, `/entrar`, `/esqueci-a-senha`, `/redefinir-senha`, o agradecimento do funil e a 404 com `noindex, nofollow`. Na navegação dentro do app, o `noindex` aparece ao ir de `/regras` a `/entrar` e some ao voltar. 0 erros de console.
- Sem `VITE_META_PIXEL_ID`: nenhuma `<script>` da Meta e 0 requisições a `facebook`. Com um ID FALSO só na linha de comando (build temporário fora de `dist`, apagado depois; nenhum `.env` criado): o script é injetado só em `/`, `/regras`, `/privacidade`, funil e agradecimento; nunca em `/aluno`, `/painel`, `/cadastro/*`, `/entrar`, `/esqueci-a-senha`, `/redefinir-senha` nem na 404. Fila do `fbq` em `/`: `set autoConfig false`, `init`, `track PageView`, `track ViewContent {content_name: pagina-da-mentoria}`. O script da Meta foi interceptado (nada saiu para a Meta).
- Nenhum processo `node` ficou ativo; o cadeado foi liberado.

**Pendências**
- "Publicadas" (critério 1): só depois do deploy. "Pixel Helper" (critério 2): precisa do ID real e do deploy; `lead`, `contato` e `cadastroConcluido` ficam prontos, mas só serão chamados pelas telas da T-007 e do cadastro.
- `_headers` (`X-Robots-Tag`) só confirmável no primeiro deploy (HIPÓTESE de D-008 continua aberta).
- Texto final: Q-009 (faixa de cookies), Q-010 (pontos "a definir" e revisão jurídica), Q-011 (imagem Open Graph). A CSP da T-027 precisa liberar `connect.facebook.net`.
- Não tocados: `publicar/`, `.env`, Git, Cloudflare, Supabase, Meta.

## T-010 · Base de e-mails e função `notificar` (20/11/2026) — edição local, nada publicado, nenhum e-mail enviado

**Situação:** feita localmente (aguarda conferência). Dois critérios dependem de ambiente real e ficam para a T-034 (ver Pendências).

**O que foi feito** (`02-site/supabase/` e `02-site/ensina/`)
- `supabase/functions/_shared/`: `resend.ts` (envio por `fetch` à API REST do Resend, HTML e texto, anexo `.ics`, envio agendado, log em `emails_log`, resultado tipado, nunca lança, a chave nunca vaza para log ou resposta), `emails/` (layout base com cores do site, modelos E1 a E10, `exemplos.ts` fictícios), `ics.ts`, `cors.ts` (só `PUBLIC_SITE_URL`), `auth.ts` (JWT e papel), `texto.ts`, `datas.ts`, `supabaseAdmin.ts` (casca Deno).
- `supabase/functions/notificar/`: `manipulador.ts`, `permissoes.ts`, `repositorio.ts`, `index.ts` (casca). Admin pode tudo; aluno só `encontro_confirmado` de encontro próprio criado por ele há menos de 10 minutos, uma vez.
- `ensina/src/lib/ics.ts` (cópia idêntica de `_shared/ics.ts`: `criarIcs`, `linkGoogleAgenda`, `enderecoDeDadosIcs`) e `ics.test.ts`. `ensina/scripts/emails-preview.ts` e `npm run emails:preview` (gera `ensina/.preview/`, ignorado em `ensina/.gitignore` e no Prettier). `npm run test:funcoes`. `supabase/README.md` (testes, permissões, secrets e deploy para a T-034). Decisões D-014 a D-016; dúvidas Q-012 a Q-014.

**Como foi testado** (`node --test`, sem Deno, sem rede, sem chave real, dados fictícios)
- `cd supabase && npm test`: 177 testes passam (modelos E1 a E10: todas as variáveis presentes, sem `undefined`, HTML com tags balanceadas, sem `<img>`, `<script>` ou CSS externo, escape de `<script>` e aspas, assuntos e textos do pacote; `.ics`: CRLF, linhas com até 75 octetos sem partir UTF-8, 19:00 de Brasília = 22:00Z, 90 min, UID fixo, SEQUENCE; Resend com `fetch` falso: sucesso, 422, 429, 500, rede, tempo esgotado, sem chave, log falhando; CORS; JWT; permissões e fluxos do `notificar`). Red-green: removendo a regra dos 10 minutos, 2 testes falham; restaurada, passam.
- `tsc -p supabase/tsconfig.json` (estrito, módulos puros): 0 erros. No `ensina`: `tsc -b` 0 erros, `eslint` 0 erros nos arquivos novos, `npm test` 23 testes, `prettier --check` ok. `npm run emails:preview`: 10 modelos e 2 `.ics` gerados em `.preview/`. Varredura: nenhuma chave, e-mail, telefone ou valor real nos arquivos. Cadeado de memória usado e liberado.

**Critérios do arquivo T10**
- Falha no Resend registrada em `emails_log` sem desfazer a ação: **atendido nos testes** (fetch falso; `notificar` devolve 200 com `ok:false`).
- Templates no Gmail (computador e celular) e no Outlook: **PENDENTE (T-034)**. Feito: HTML só com tabelas e CSS inline, 600 px, sem imagem externa, botão compatível com Outlook, tags balanceadas. Falta ver em caixas reais (exige enviar).
- `.ics` abrindo no Google Agenda, Apple Calendar e Outlook em horário de Brasília: **PENDENTE (T-034)**. Feito: formato RFC 5545 e horário UTC conferidos por teste; falta importar nos três aplicativos.

**Pendências para a T-034 (só com o "sim" do Sr. Rafael)**
- Publicar `notificar` (`supabase functions deploy notificar`, com JWT) e criar os secrets `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `PUBLIC_SITE_URL` (nomes em `supabase/README.md`); domínio de envio no Resend (Q-005 e Q-014).
- Rodar no Deno real (nunca executado aqui): `index.ts`, `supabaseAdmin.ts` e a resolução de `npm:@supabase/supabase-js@2.119.0`; conferir que `declare const Deno` não conflita; conferir os nomes de campos da API REST do Resend no primeiro envio.
- Teste manual: E1 a E10 para Gmail (web e celular), Outlook e iCloud; `.ics` no Google Agenda, Apple Calendar e Outlook; mail-tester (nota 9 ou mais).
- Respostas da Gabriela: Q-012 (corpo do E7) e Q-013 (encontro sem link do Zoom). O logotipo do Ensina não existe (topo em texto).
- Outras funções devem usar os modelos E1, E2, E3, E4 e E8 com `enviarEmail` (funil, cadastro, convites, lembretes).

## T-006 · Página da GESCOMP Ensina (20/11/2026) — edição local, nada publicado

**Situação:** feita localmente (aguarda conferência). Dois critérios dependem de deploy/banco (ver Pendências).

**O que foi feito** (tudo em `02-site/ensina/`)
- Página `/` completa, 10 seções na ordem de `telas.md`: abertura com a proposta, vídeo, "Você se identifica?", como funciona (4 passos), "O que muda", módulos (6, abrem a lista) e temas complementares (6), material de apoio, formatos e valores (R$ 150, 270 e 500; "sem mensalidade"), quem está à frente (só tipografia), perguntas frequentes (8) e chamada final com "Já sou aluno(a)" para `/entrar`. Componentes em `src/components/inicio/`, textos em `src/config/pagina-inicial.ts` e `src/config/modulos.ts`.
- Vídeo: `VideoApresentacao` (`VITE_VIDEO_URL` ou `/video-apresentacao.mp4`, `preload="none"`, capa, "Vídeo de apresentação em breve" se o arquivo não existir); `public/*.mp4` no `.gitignore` de `ensina`; mp4 não copiado (D-018). `lib/video.ts` e `lib/utm.ts` com testes.
- Botões do funil levam `/quero-minha-mentoria` com as UTMs; JSON-LD `Course` com os mesmos dados da tela (D-017 a D-019). `LayoutPublico`: só a página inicial usa faixas de ponta a ponta.

**Como foi testado** (`NODE_OPTIONS=--max-old-space-size=768`, um processo pesado por vez, com o cadeado)
- `npm run lint`: 0 erros. `npm test`: 23 testes passam (eram 11; entram `utm` e `video`). `npm run build`: ok, JS 399 kB (125 kB gzip), CSS 30 kB (7 kB gzip), capa 17 kB. `prettier --check .`: ok.
- Chromium (Playwright) contra `vite preview`: `/?utm_source=ig&utm_campaign=x&token=zzz` gera 3 botões com `/quero-minha-mentoria?utm_source=ig&utm_campaign=x` (o token fica de fora) e o clique leva ao funil; os únicos outros links são `/regras` e `/entrar`; 1 h1 e 9 h2; título, descrição e canonical de `config/seo.ts`; sem `noindex`; módulo abre com a lista de conteúdos; 0 falhas de rede e 0 erros de console sem o vídeo. JSON-LD: nome, descrição, formatos, preços, cargo e CRC aparecem no texto visível. Com o vídeo simulado por rota (sem copiar o arquivo): só `HEAD` antes do clique, `preload="none"`, capa e botão "Assistir"; `GET` só depois do clique, com controles. Sem rolagem lateral em 360 e 1280.
- Capturas 360, 768, 1280 e 1440 px em `Empresa/Produtoras/02-Sites-e-Sistemas/Projetos/gescomp-ensina/desempenho/capturas-2026-11-19-T006/` (`index-*.png`, `relatorio.md`): 0 problemas e 4 avisos (o link "Ir para o conteúdo", invisível até receber foco). Olhei as imagens e corrigi: quadro da capa sem legenda, espaçamento do título de "O que muda", sobreposição de linhas desse título e o ruído de rede do `HEAD`.
- Peso (Lighthouse não medido: sem ferramenta local e sem instalar): HTML 1,8 kB, JS 125 kB gzip, CSS 7 kB gzip, 2 fontes `latin` com preload (D-007), 1 imagem de 17 kB; sem animação nem Rio Sergipe.

**Pendências**
- Critério "Lighthouse mobile (Performance ≥ 85, Acessibilidade ≥ 95)": não medido; rodar na T-027/T-028 com a página publicada. Critério "formatos e módulos vêm do banco": adiado até ligar o Supabase (D-017); hoje vêm de arquivos de conteúdo.
- O vídeo real não está no repositório: definir `VITE_VIDEO_URL` ou enviar o arquivo à hospedagem (P10, T-022) e liberar `media-src` na CSP (T-027). Q-015 (capa com o rosto da Gabriela em repositório público), Q-016 (foto e transcrição), Q-017 (aprovar os textos novos), Q-006 (Instagram e logotipo; o rodapé ainda não tem o link do Instagram) e Q-011 (imagem Open Graph) seguem abertas.
- O servidor `vite preview` (porta 4173, PID 11768) usado nas capturas continua ligado: o sistema negou eu encerrá-lo; precisa fechar à mão. Nenhum `.env` foi lido; o cadeado de memória foi liberado.

## T-009 · Login, senha e proteção de rotas (20/11/2026) — edição local, SEM Supabase, nada publicado

**Situação:** feita localmente com cliente de autenticação simulado; a parte real está escrita e testada só com cliente falso. Dois critérios dependem do Supabase real (ver Pendências, T-034).

**O que foi feito** (tudo em `02-site/ensina/src/`)
- `features/auth/`: interface `ApiAuth` (`api.ts`); implementação real sobre o supabase-js (`api-real.ts`: `signInWithPassword`, `signOut`, `resetPasswordForEmail` com `redirectTo = SITE_URL + /redefinir-senha`, `updateUser`, `onAuthStateChange`, `getSession`, leitura de `perfis` e de `alunos.ativo`), escrita e NUNCA executada contra um projeto real; implementação simulada (`api-simulada.ts`: 4 contas fictícias `@ensina.test`, bloqueio após 5 erros, link de redefinição simulado) ligada só por `VITE_AUTH_SIMULADA=true` e ignorada se o Supabase estiver configurado; `cliente.ts` (escolha preguiçosa: as páginas públicas não baixam o supabase-js, que ficou em chunk próprio de 56 kB gzip).
- `controlador.ts` (estado da sessão sem React) + `sessao-contexto.ts` (`useSessao`: usuário, perfil, papel; estados carregando, sem sessão, perfil indisponível, autenticado; aluno desativado vem de `perfil.ativo`) + `ProvedorDeSessao.tsx` (esvazia o cache do React Query ao sair ou expirar).
- Guardas (`guardas.ts`, `GuardaDeRota.tsx`): aluno só em `/aluno`, admin só em `/painel`, sem sessão vai a `/entrar?voltar=<rota segura>`, aluno em `/painel` e admin em `/aluno` são redirecionados sem renderizar nada, aluno desativado vê "Seu acesso está desativado. Fale com a GESCOMP.", esqueleto enquanto carrega. `voltar` validado em `redirecionamento.ts` (só `/aluno` e `/painel`; recusa `//`, URL absoluta, `javascript:`, barra invertida crua ou codificada, controles, `..` que escapa).
- Telas: `/entrar`, `/esqueci-a-senha` (resposta neutra), `/redefinir-senha` (link vencido ou aberto direto não mostra formulário), react-hook-form + zod, senha mínima de 8, olho de mostrar/ocultar de 48 px, inputs de 16 px. "Sair" nos dois layouts. Nova rota `/painel/meus-dados` ("Meus dados": nome, e-mail e troca de senha com confirmação da senha atual).
- Arquivos compartilhados (só acréscimos): `router.tsx` (1 rota), `Provedores.tsx` (provedor da sessão), `config/rotas.ts` (`painel.meusDados`), `vite-env.d.ts` e `.env.example` (`VITE_AUTH_SIMULADA`), `LayoutComMenuLateral.tsx` (Sair real e nome da pessoa).

**Como foi testado** (`NODE_OPTIONS=--max-old-space-size=768`, cadeado de memória)
- `npm test`: 256 testes passam (156 novos em `features/auth/*.test.ts`: guardas em todas as combinações estado x papel x área, `voltar`, tradução de erros, regras de senha, fluxo simulado entra/persiste/sai, redefinição, bloqueio por tentativas e a API real com cliente falso). `eslint .`: 0. `prettier --check .`: ok. `npm run build`: ok; o pacote de produção não contém contas nem API simulada (busca por `ensina.test` sem resultado).
- Chromium (Playwright) contra build com `VITE_AUTH_SIMULADA=true`: 29 verificações passaram, 0 erros de console: aluna entra e cai em `/aluno`; `/painel` a redireciona a `/aluno`; recarregar mantém a sessão; Sair volta a `/entrar`; admin cai em `/painel`, volta a `/painel/agenda` com `voltar` válido e ignora `//evil.com`, `https://evil.com`, `javascript:` e `/\evil.com`; admin em `/aluno` vai a `/painel`; aluna desativada vê o aviso sem menu; troca de senha (senha atual errada, curta, sucesso); "esqueci a senha" idêntico para e-mail existente e inexistente; link simulado, confirmação diferente e conclusão; link vencido e acesso direto a `/redefinir-senha`. localStorage vazio; sessionStorage só com o e-mail fictício.
- Capturas 360 e 1440 em `Empresa/Produtoras/02-Sites-e-Sistemas/Projetos/gescomp-ensina/desempenho/capturas-2026-11-20-T009/` (`entrar-*`, `painel-redirecionado-*`, meus dados, desativada, esqueci, redefinir). Olhei as imagens: a primeira rodada pegou o esqueleto; esperei o formulário e refiz.

**Critérios do arquivo T09**
- Gabriela entra e cai em `/painel`; aluno de teste cai em `/aluno`: **atendido com contas simuladas**; com o Supabase real, **PENDENTE (T-034)**.
- Aluno em `/painel` é redirecionado sem ver dado: **atendido** (guarda do navegador, testada); a barreira real é a RLS, a conferir na T-034.
- "Esqueci a senha" de ponta a ponta com e-mail real: **PENDENTE (T-034)**. Feito: tela, resposta neutra, `redirectTo` e tradução de erros (testados com cliente falso).
- Sessão persiste ao recarregar e Sair encerra: **atendido na simulação**; no Supabase real, **PENDENTE (T-034)**.

**Pendências para a T-034 (só com o "sim" do Sr. Rafael)**
- Login real da Gabriela devolvendo `is_admin() = true` (e conferir que ela cai em `/painel`); login de um aluno de teste real e de um aluno desativado real.
- "Esqueci a senha" de ponta a ponta com e-mail real (SMTP do Resend configurado no Supabase): conferir a chegada, o link abrir `/redefinir-senha` (fluxo implícito ou PKCE) e a nova senha valer.
- No painel do Supabase: Site URL e Redirect URLs (`https://ensina.gescompnegocios.com.br/**` e `http://localhost:5173/**`), signup público DESATIVADO, senha mínima de 8 (e proteção contra senhas vazadas, se o plano permitir).
- Primeira execução real de `api-real.ts` (nenhuma linha dela rodou contra o Supabase); conferir o evento `PASSWORD_RECOVERY`, o `signOut` com a rede caída (o supabase-js pode manter a sessão local se a revogação falhar) e a mensagem de "muitas tentativas".
- Pacote principal subiu para 570 kB (178 kB gzip) por causa das telas, dos formulários e do funil de outro agente; avaliar divisão por rota na T-027.

## T-007 · Funil de perguntas e função `funil-enviar` (20 e 21/11/2026) — edição local, nada publicado, nada gravado em banco

**Situação:** feita localmente (aguarda conferência). Gravação real, limite real e E3 real dependem do Supabase e do Resend vivos e ficam para a T-034.

**O que foi feito** (`02-site/ensina/` e `02-site/supabase/`)
- `src/config/funil.ts`: 7 passos, opções, pontuação, regra e textos do resultado (do arquivo `funil-de-perguntas.md`, sem invenção). `features/funil/`: validação (react-hook-form + zod, mensagens em português), passos, `sessionStorage` (`armazenamento.ts`), `ApiFunil` com `criarApiReal` (fetch) e `api-simulada.ts` (só com `VITE_FUNIL_SIMULADO=true`), `cliente.ts`. `lib/atribuicao.ts` (UTMs, `fbclid` e referrer na primeira visita, chamado em `main.tsx`). Telas `PaginaFunil` e `PaginaFunilObrigado` (duas versões do resultado; Pixel `Lead` só para qualificados e `Contact` no clique). Acréscimos mínimos em arquivos compartilhados: `utm.ts` (exporta a lista de parâmetros), `ui/Checkbox.tsx` (linha de 48 px), `vite-env.d.ts`, `.env.example`, `main.tsx`, `tsconfig.node.json`.
- `supabase/functions/funil-enviar/`: `index.ts` (casca), `manipulador.ts`, `regras.ts`, `validacao.ts`, `tipos.ts` (interface `RepositorioFunil`), `repositorio.ts` (Supabase real, NUNCA executado), `memoria.ts` (repositório de testes fiel ao SQL), `funil-enviar.test.ts`. Reaproveita o `_shared` (cors, texto, datas, resend, modelo E3). Decisões D-020 a D-022; dúvidas Q-018 a Q-020.

**Como foi testado** (cadeado de memória usado e liberado; servidor de teste encerrado)
- `npm test` (ensina): 256 testes passam. `cd supabase && npm test`: 252 passam (75 novos: os 9 caminhos de qualificação, perfil e CRC que não desqualificam, pontuação 0 a 100, 6º envio do mesmo IP recusado com 429 e `Retry-After`, outro IP e depois de 1 h liberados, só o hash do IP gravado, dedupe de 30 dias com observações, honeypot, validação incluindo XSS em nome, cidade e dificuldade, corpo grande, CORS, `whatsapp_url` com nome, tema, perfil e código, código sem I, L, O, 0 e 1, colisão de código, E3 ligado, desligado e com Resend falhando, repositório Supabase com cliente falso, paridade com `ensina/src/config/funil.ts`).
- `tsc -p supabase` 0 erros; `tsc -b` 0 erros; `eslint .` 0 erros e 0 avisos; `prettier --check` ok; `npm run build` ok. A simulação não entra no pacote de produção (conferido no `dist`).
- Navegador (Chromium, build com `VITE_FUNIL_SIMULADO=true`, `vite preview`, sem rede externa): 161 verificações OK e 0 falhas, em 360 e 1440 px, caminhos qualificado e não qualificado: barra de progresso, Voltar mantendo respostas, recarregar mantendo passo e respostas, erros em português, máscara do WhatsApp, XSS no nome recusado, aceite com link para `/privacidade`, honeypot fora da tela, UTMs e `fbclid` guardados, mensagem do WhatsApp correta, botão em nova aba com `noopener`, 0 erros de console, sem rolagem horizontal, campos com fonte de pelo menos 16 px, alvos de pelo menos 44 px, viewport sem travar o zoom. Capturas em `Empresa/Produtoras/02-Sites-e-Sistemas/Projetos/gescomp-ensina/desempenho/capturas-2026-11-20-T007/` (as imagens foram vistas e corrigidas: espaço perdido no aceite, linha vazia na lista de temas). O teste achou um bug real: a mensagem de erro que sumia ao sair do campo empurrava o botão e o toque no aceite se perdia (corrigido, D-022).

**Critérios do arquivo T07**
- Envio qualificado cria `novo` com `GE-XXXX` e o botão abre o WhatsApp com nome, tema, perfil e código: **atendido nos testes locais** (memória + simulação); gravar no banco de verdade: **T-034**.
- Não qualificado cria `nao_qualificado` e mostra a mensagem cordial: **atendido nos testes locais**; banco real: **T-034**.
- Reenvio com o mesmo WhatsApp atualiza a ficha: **atendido nos testes locais** (30 dias, observações); banco real: **T-034**.
- 6º envio do mesmo IP na hora recusado com mensagem amigável: **atendido nos testes locais** (memória); limite real com `ip_hash` no Postgres: **T-034** (D-021, Q-019).
- Funciona no celular, sem zoom involuntário: **atendido** em 360 px (fontes de 16 px ou mais, alvos de 44 px ou mais); conferir em aparelho real na T-034.

**Pendências para a T-034 (só com o "sim" do Sr. Rafael)**
- Publicar `funil-enviar` (`supabase functions deploy funil-enviar --no-verify-jwt`), com os secrets `PUBLIC_SITE_URL`, `IP_HASH_SALT` (sal aleatório novo), `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`; confirmar `verify_jwt = false` no `config.toml`.
- Rodar no Deno e no Supabase reais o que nunca rodou: `index.ts`, `repositorio.ts` (nomes de colunas, código `23505` do código duplicado, `in` e `gte`), CORS com o domínio real; E3 real no Gmail; 6º envio recusado de verdade; dedupe no banco; Pixel Helper com o ID real (`Lead` e `Contact`); teste em celular real.
- Decidir Q-018 (aprovação das perguntas pela Gabriela), Q-019 (tabela de envios) e Q-020 (`nao_qualificado` que volta).
- A CSP da T-027 precisa liberar `connect-src` para `https://<projeto>.supabase.co`.

## T-005 refeita (abertura dividida, versão 2) · 21/11/2026 · aplicada localmente, não publicada

**Por que refazer:** o Sr. Rafael reprovou a 1ª versão ("horrível e saturada de informação"): a faixa "Contabilidade | Mentorias e Cursos" ficou empilhada sobre a abertura antiga. A Gabriela pediu a abertura dividida ao meio no computador e algo próprio no celular. Plano: `Projetos/gescomp-ensina/docs/plano-abertura-dividida.md`.

**O que mudou (só a abertura):**
- `publicar/index.html`: `section#inicio` reescrita (metade Contabilidade com o H1 de sempre, grifo-pincel, 1ª frase, "Fale com nossa equipe" e "Ver serviços", linha "CRC 009186/SE · 12 anos · +200 clientes · 5,0 no Google" com o link já existente das avaliações; metade GESCOMP Ensina com título, frase, "Mais informações" e "Área do aluno"). A onda de baixo ficou idêntica. Saíram da abertura: faixa da v1, cartão de avaliação com citação, 4 dos 5 selos com ícone, 2ª frase de apoio, espaço do retrato. Mais 1 linha: `<script src="/assets/js/entrada.js?v=20261121&rev=1" defer>` ao lado dos outros.
- `publicar/assets/css/site.css`: removidas as regras `.entrada*` da v1; acrescentado o bloco "Abertura dividida (T-005, versão 2)" (classes `.divisao-*` e `.abas-ativas`). Regras antigas `.abertura-grade/-prova/-imagem`, `.confianca` e `.prova-*` ficaram sem uso na home e não foram apagadas (limpeza possível depois).
- `publicar/assets/js/entrada.js` (novo, sem script inline: D-004).
- Computador (900 px ou mais): duas metades 50/50 na altura da tela, #0A7A82 e #003F4A, sem cartões, sombras, pílulas nem molduras. Celular: abas `role="tablist"/"tab"/"tabpanel"`, setas, Home/End, `aria-selected`, foco branco visível, 48 px; `#ensina` abre a aba Ensina; fundo troca em 160 ms (sem movimento com `prefers-reduced-motion`). Sem JavaScript as duas metades ficam empilhadas e os dois links do topo levam a cada uma.

**Verificação (feita nesta máquina):**
- Rio Sergipe: SHA-256 por conteúdo de 10 trechos, antes e depois, 10/10 iguais: section#rio `ce2a842c…8c89`; defs `e3f7aa17…7e2d`; site.css l.19 `e2ef8d7b…6f99`, l.20 `51c34257…f174a`, l.37–52 `8c9b2061…8b0d`, ondas `275b2d6a…f838`; site.js l.3–7 `9f4d8b8d…c180`, l.47 `b3898ee9…1615`, l.481 `26be5629…5068`, l.493–502 `b710e833…08c0`.
- `git diff --stat` (02-site): `site.css` +64, `index.html` 51 linhas (+28/−23), `entrada.js` novo; comparação com a v1: `index.html` linhas 1–444 idênticas, só a abertura e a tag do script mudaram; no CSS só saíram linhas da v1 `.entrada*`.
- Capturas (375, 768, 1280, 1440; aba Ensina em 375; sem JavaScript em 375 e 1440; extras 360 e 1024): `Projetos/gescomp-ensina/desempenho/capturas-2026-11-21-T005v2/{antes,depois}`. Sem rolagem lateral em nenhuma; botões da Contabilidade terminam em y=491 (375×700), da aba Ensina em y=450; sem erro de console; teste de teclado e de #ensina feito por script.
- Mapa do site regenerado (`graphify-out/MAPA-DO-SITE.md`). Servidor de captura encerrado; cadeado liberado.

**A Gabriela precisa confirmar:** (1) o título da metade Ensina, "Mentoria contábil individual, ao vivo." (proposta do plano); (2) a frase de apoio dessa metade, "Para quem está começando a atender e quer segurança nos primeiros clientes." (reescrita a partir do texto da v1 e do subtítulo já aprovado da página do Ensina, para não repetir o título); (3) tirar o cartão com a citação da abertura (a citação continua nas avaliações quando a seção for ligada); (4) na linha de confiança, "12 anos" e "+200 clientes" são a forma curta dos selos que já existiam.

## T-011 · Painel de interessados (21 e 25/11/2026) — edição local, SEM Supabase, nada publicado

**Situação:** feita localmente com dados simulados (aguarda conferência). Ler e atualizar `leads` de verdade sob RLS e o `visto_em` real ficam para a T-034.

**O que foi feito** (`02-site/ensina/src/`)
- `features/painel/interessados/`: `tipos.ts` (espelha `leads`, sem `ip_hash`), `status.ts` (rótulos e transições permitidas), `texto.ts` (busca sem acento, código `GE-XXXX`, telefone), `filtros.ts` (status, qualificado, tema, período em dias de Brasília, busca, ordem; código completo achado direto, sem os filtros), `ficha.ts` (perguntas em texto, tema, origem/UTMs, mensagem e link do WhatsApp), `csv.ts` (planilha), `api.ts` (interface `ApiInteressados`), `api-real.ts` (supabase-js sob a RLS `admin_all`, NUNCA executada), `api-simulada.ts` + `dados-simulados.ts` (13 fichas fictícias, só com `VITE_PAINEL_SIMULADO=true`), `atualizacao.ts` (atualização otimista TanStack com reversão por ficha e campo), `cliente.ts`, hooks e telas (`PainelDeInteressados`, `FiltrosDosInteressados`, `ListaDeInteressados`, `FichaDoInteressado`). `PaginaPainelInteressados` só monta o painel; a rota é carregada sob demanda (`lazy`, +22 kB gzip fora do pacote inicial).
- Lista: tabela a partir de 1280 px, cards abaixo disso; busca por nome, WhatsApp (com ou sem máscara e 55), e-mail e código; filtros de status (padrão: Novos e em conversa), qualificado, tema, período e "só os que ainda não vi"; ordem por data e pontuação (também pelos cabeçalhos); no celular os filtros ficam atrás de "Filtros e ordem". Estados carregando, vazio, vazio com filtro e erro (com "Tentar de novo"). Não vistos: ponto de destaque, nome em negrito e fundo suave; abrir a ficha marca como vista; há "Marcar como não visto".
- Ficha (janela lateral no computador, tela cheia no celular; endereço `?ficha=GE-XXXX`): dificuldade em destaque, respostas com a pergunta em texto, origem, status (Novo, Em conversa, Perdido; os do sistema só aparecem), anotações (salva ao sair do campo, no botão e ao fechar), "Abrir WhatsApp" (`wa.me` com mensagem curta), "Gerar link de cadastro" desabilitado com "disponível na próxima etapa" (T-012). "Exportar planilha": CSV com BOM, `;`, CRLF, datas dd/mm/aaaa de Brasília, WhatsApp formatado e `'` antes de células iniciadas por `=`, `+`, `-`, `@`, tabulação ou retorno; exporta a lista atual.
- Acréscimos em arquivos compartilhados: `Modal.tsx` (lado `direita-larga`), `router.tsx` (rota lazy), `vite-env.d.ts` e `.env.example` (`VITE_PAINEL_SIMULADO`), `tsconfig.node.json` (testes novos).

**Como foi testado** (`NODE_OPTIONS=--max-old-space-size=768`, cadeado de memória usado e liberado)
- `npm test`: 323 testes passam (67 novos: filtros, busca por código com minúsculas/espaço/hífen/"GE" opcional, ordenação, período no fuso, CSV com escape de `;` e aspas, BOM nos bytes EF BB BF, data de Brasília, fórmula neutralizada, link do WhatsApp, transições de status, API real com cliente falso, API simulada e a atualização otimista: reflete antes da resposta, reverte só a ficha e os campos afetados, não desfaz outra gravação, recusa transição proibida sem chamar o servidor). `tsc -b` 0 erros; `eslint .` 0; `prettier --check .` ok; `npm run build` ok. A simulação NÃO está no pacote de produção (busca por nomes, telefones, `ensina.test` e `[falhar]` no `dist`: nenhum).
- Chromium (Playwright) contra o servidor de desenvolvimento com `VITE_AUTH_SIMULADA=true VITE_PAINEL_SIMULADO=true`, em 1440 e 360 px: 52 verificações OK, 0 erros de console, 0 requisições externas, sem rolagem horizontal. Código `ge v5ze` (minúsculas e espaços) achou a ficha perdida em 33 ms ignorando os filtros; Enter abre a ficha; busca sem acento e por WhatsApp com máscara; CSV baixado com BOM; abrir a ficha marca como vista; status muda na hora; anotação salva; anotação com `[falhar]` mostra o erro e mantém o texto. Capturas (lista, busca por código, vazio, ficha, erro ao salvar) em `Projetos/gescomp-ensina/desempenho/capturas-2026-11-21-T011/`. Olhei as imagens e corrigi: seleção de status cortada, checkbox e ordem com rótulo cortado, "Não qualificado" quebrando em 3 linhas, placeholder cortado no celular, botão Exportar em duas linhas, rótulo "Anotações" duplicado, avisos escondidos atrás da janela da ficha (agora inline) e clique em "Salvar" gravando duas vezes.
- Servidor de desenvolvimento encerrado (nenhuma porta 5173 ou 4173 ouvindo); cadeado liberado.

**Critérios do arquivo T11**
- A Gabriela acha um interessado pelo código em menos de 5 segundos: **atendido localmente** (achado em 33 ms na simulação, normalizando maiúsculas, espaços e hífen); com os dados reais, **T-034**.
- Mudar o status e as anotações salva e reflete na hora: **reflete na hora (atendido localmente)**, com reversão em erro; **salvar de verdade no banco: T-034**.
- Funciona em 360 px: **atendido** (cards, filtros recolhidos, ficha em tela cheia, sem rolagem horizontal, alvos de toque de pelo menos 44 px); conferir em aparelho real na T-034.

**Pendências para a T-034 (só com o "sim" do Sr. Rafael)**
- Ler e atualizar `leads` de verdade sob a RLS (`admin_all`, `is_admin()`): primeira execução de `api-real.ts` (nomes de colunas, `select ... order ... limit`, `update ... eq ... select ... single`, tradução de erros) e do `visto_em` real (gravar ao abrir a ficha, voltar a `null` em "Marcar como não visto").
- O banco aceita qualquer troca de status (só o `check` das seis opções): as transições valem só no navegador. Avaliar um gatilho que as recuse também no servidor (Q-021).
- Conferir com mais de 1000 fichas (a lista lê no máximo 1000, as mais recentes) e se a atualização ao voltar para a aba traz quem acabou de responder.
- O botão "Gerar link de cadastro" é a T-012.

## T-012 · Link de cadastro (`convite-gerar`) (25/11/2026) — edição local, SEM Supabase, nada publicado

**Situação:** feita localmente (aguarda conferência). Rodar de verdade (Deno, banco, Resend, JWT real) fica para a T-034.

**O que foi feito**
- Servidor (`supabase/functions/`): `convite-gerar` (gerar e cancelar, só admin, token só como hash, E4 em 48 h) e `convite-validar` (anônima, estados `valido`/`usado`/`expirado`/`invalido`, limite por IP). Módulos puros e testáveis no Node (`manipulador.ts`, `regras.ts`, `validacao.ts`, `repositorio.ts`, `memoria.ts`, `limite.ts`); `index.ts` só liga ao Deno. Os testes das duas funções estão em `convite-gerar/convite-gerar.test.ts`.
- Painel (`ensina/src/features/painel/interessados/`): `convite.ts` (regras puras do formulário, valores em centavos, mensagem do WhatsApp, leitura das respostas); `api.ts` (3 métodos novos), `api-real.ts` (invoca a função e lê o convite ativo), `api-simulada.ts`, `useInteressados.ts` (hooks) e `LinkDeCadastro.tsx` (bloco na ficha, formulário, janela de sucesso com **Copiar link**, **Enviar pelo WhatsApp** e a validade, confirmação de cancelamento). O botão "Gerar link de cadastro" deixou de estar desabilitado. Com link ativo, a ficha mostra o resumo e os botões **Gerar novo link** e **Cancelar link**.

**Como foi testado**
- `cd supabase && npm test`: 360 testes passam (token só em hash, 403 para aluno e 401 sem sessão, link antigo vira "expirou ou não é válido", validação de entradas, lembrete E4 agendado/cancelado/falhando, mensagem do WhatsApp, limite de tentativas, paridade com a cópia do navegador).
- `cd ensina && npm test`: 459 testes passam (22 novos em `convite.test.ts`: formulário, máscara de valor, valor que acompanha o formato, leitura das respostas, API real com cliente falso e traduções de erro, API simulada).
- `tsc -b` 0 erros; `eslint .` 0 erros e 0 avisos; `npm run build` ok.
- NÃO feito: conferência no navegador (Chromium) do formulário, da janela de sucesso e das janelas empilhadas dentro da ficha; deve ser feita antes da aprovação (ver pendências).

**Critérios do arquivo T12**
- No máximo 3 cliques até o WhatsApp aberto com a mensagem pronta: **atendido no desenho** (Gerar link de cadastro, Gerar link, Enviar pelo WhatsApp, com o formulário já preenchido); conferir no navegador.
- O token não aparece em texto puro no banco: **atendido nos testes locais** (só o hash SHA-256; o token não está em nenhuma linha nem log); no banco real: **T-034**.
- Novo link invalida o anterior: **atendido nos testes locais** (o antigo vira `cancelado` e o `convite-validar` responde "expirou ou não é válido"); real: **T-034**.
- Não admin recebe 403: **atendido nos testes locais** (aluno e usuário sem perfil: 403; sem sessão: 401); com JWT real: **T-034**.

**Pendências para a T-034 (só com o "sim" do Sr. Rafael)**
- Publicar `convite-gerar` (com JWT) e `convite-validar` (`--no-verify-jwt`) com os secrets `PUBLIC_SITE_URL`, `IP_HASH_SALT` (só a segunda), `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`.
- Primeira execução real de `index.ts` e dos repositórios (nomes de colunas, `in`, `maybeSingle`), de `functions.invoke` com o JWT da Gabriela e do CORS com o domínio real; E4 agendado de verdade no Resend (e o cancelamento ao gerar novo link ou cancelar); `numeric` de `valor` chegando como número ou texto.
- Confirmar `configuracoes` preenchida (`convite_validade_dias`, WhatsApp) e a CSP da T-027 liberando `connect-src` para `https://<projeto>.supabase.co`.
- T-013 (tela de cadastro pelo link): consumir `convite-validar`, marcar o convite como `usado`, mudar a ficha para `cadastrado` e cancelar o E4 pendente quando a pessoa concluir.
- Decidir Q-022 (transação única) e Q-023 (limite de tentativas durável).

## T-014 · Disponibilidade, bloqueios e configurações (25/11/2026) — edição local, SEM Supabase, nada publicado

**Situação:** feita localmente com dados simulados (aguarda conferência). Ler e gravar `disponibilidade`, `bloqueios`, `configuracoes` e `formatos` de verdade sob a RLS, e comparar `horariosLivres()` com `horarios_livres()` do banco, ficam para a T-034.

**O que já existia e foi conferido** (`ensina/src/features/painel/agenda/`): regras puras, API (real e simulada), hooks e as telas (faixas por dia, regras, bloqueios, prévia "Próximos horários livres", configurações gerais). As rotas `/painel/disponibilidade` e `/painel/configuracoes` ainda abriam páginas vazias.

**O que faltava e foi feito**
- Rotas ligadas (carregadas sob demanda) às telas `PainelDeDisponibilidade` e `PainelDeConfiguracoes`, com título da página.
- Valores dos formatos (1, 2 e 4 encontros) em Configurações (`ValoresDosFormatos.tsx`, `listarFormatos` e `salvarFormatos` na API real e na simulada, máscara em reais, valor zerado recusado).
- WhatsApp das mentorias usado nos botões do app: `features/contato/` (`useWhatsAppDasMentorias`, `BotaoWhatsAppDaGabriela`, leitura de `config_publica()`), já aplicado na tela de erro e no aviso de acesso desativado; e-mails e links do funil já usavam o número (`funil-enviar`, `convite-gerar`, `notificar`). Salvar as configurações atualiza os botões.
- `tsconfig.node.json` passou a conferir os arquivos puros da agenda e do contato (antes estavam fora da checagem de tipos); `bloqueios.ts` ajustado ao ESLint.
- Correções vistas no navegador: formulário de bloqueio estourava a largura em 360 px (hora saía da tela; agora empilha abaixo de 416 px) e ajuda da "Duração" desalinhava a linha em 1440.
- BUG da T-012 corrigido: Esc no formulário "Gerar link de cadastro" fechava também a ficha (o React repassa `close` à janela de fora). `Modal` agora chama `stopPropagation()`.

**Como foi testado** (`NODE_OPTIONS=--max-old-space-size=768`, um processo pesado por vez)
- `npm test` (ensina): 471 testes passam (eram 459; entram formatos na API real/simulada, validação dos valores e `whatsapp-publico.test.ts`). `cd supabase && npm test`: 360 passam. `tsc -b` 0 erros; `eslint .` 0 erros e 0 avisos; `prettier --check` ok nos arquivos tocados.
- Critérios: mudar a disponibilidade altera `horariosLivres()` e um bloqueio some com os horários (`api.test.ts`, e no navegador: bloqueio de sexta tirou "Sexta-feira, 27/11" da prévia); WhatsApp configurado vira o número efetivo e limpar volta ao do escritório (`whatsapp-publico.test.ts`).
- Chrome (Playwright) contra o servidor de desenvolvimento com `VITE_AUTH_SIMULADA=true VITE_PAINEL_SIMULADO=true`, em 360, 768, 1280 e 1440 px: as duas telas sem rolagem lateral, 0 erros de console e 0 requisições externas. Em 360 e 1440: adicionar faixa (prévia muda no rascunho), salvar, criar bloqueio (aparece na lista), salvar WhatsApp e Zoom, máscara de valor (R$ 289,90), valor zerado recusado. Ficha de interessado (T-012): formulário e janela de sucesso (janela dentro de janela) em 360 e 1440, sem rolagem lateral, Esc fecha só a de cima, "Enviar pelo WhatsApp" com `wa.me`. Capturas em `Projetos/gescomp-ensina/desempenho/capturas-2026-11-25-T014/`.
- `npm run build` ok (as duas telas viram pedaços à parte: 6 kB e 2,4 kB gzip). A simulação e o aviso de demonstração não entram no `dist` (busca por `sim-faixa`, `ensina.test` e "Modo de demonstra": nenhum arquivo).
- Servidor de desenvolvimento encerrado.

**Critérios do arquivo T14**
- Mudar a disponibilidade altera `horariosLivres()`: **atendido localmente**; no banco, **T-034**.
- Um bloqueio some os horários do período para o aluno: **atendido localmente** (a tela do aluno é a T-015); banco: **T-034**.
- WhatsApp configurado em todos os botões do app e nos e-mails: **atendido no código** (funções do servidor e hook do app); `config_publica()` real e e-mail real: **T-034**.

**Pendências para a T-034 (só com o "sim" do Sr. Rafael)**
- Primeira execução real de `api-real.ts` da agenda (nomes de colunas, RLS, `numeric` de `formatos.valor`, `insert` de várias faixas) e da RPC `config_publica()` com visitante sem login; conferir que `horariosLivres()` dá o mesmo resultado que `horarios_livres()` (inclusive em horário de Brasília e faixas sobrepostas).
- Ligar a página inicial e o valor padrão do link de cadastro à tabela `formatos` (Q-024).
- As telas do aluno (T-015 em diante) devem usar `useWhatsAppDasMentorias`, nunca um número fixo (Q-025).
- O seletor "Formato" do formulário do link de cadastro corta o texto em 360 px ("1 encontro · Mentoria individu"); acabamento, vira tarefa pequena.

### T-013 — trabalho local parcial
- Preparada migração `supabase/migrations/20261127110407_cadastro.sql`: transação consome convite e cria perfil, aluno e contratação; execução restrita à service_role. Não aplicada.
- Teste local com PGlite e stubs: sucesso, reuso, expiração e rollback após erro na criação do aluno; não substitui teste em Supabase nem teste concorrente.
- Iniciados módulos isolados de validação e coordenação de cadastro com testes. Ainda faltam endpoint, adaptadores Auth/banco/e-mail, cancelamento E4, interface, login e Pixel. A tarefa não está concluída.
- Suítes no momento da verificação: app 473 testes; funções 363 testes antes do último teste isolado. Typecheck do app passou; typecheck das funções apresentou erros anteriores em token-convite e import de convite-gerar.


## T-039 · Aplicação prática da mentoria (27/11/2026)

A seção “O que você leva e aplica já” entra logo após “O que muda aqui”, seguida dos módulos. A FAQ agora inclui “Isso não é só mais um PDF?”. Os textos ficam em `config/pagina-inicial.ts` e `config/modulos.ts`. As seis notas de aplicação prática vêm do catálogo do pacote. Os seis temas complementares com campo vazio estão em Q-026.

A verificação local isolada detectou a seção ausente antes da implementação e passou depois. ESLint dos cinco arquivos alterados e `git diff --check` passaram. O botão de dúvidas no fim do funil fica na T-038.


### T-035 · Entrada dividida (27/11/2026)

- A entrada da T-005 mantém duas colunas de 50% no desktop. No celular, Contabilidade e GESCOMP Ensina aparecem em sequência estática. A chamada «Saber mais» aponta para o app Ensina. A âncora `#ensina` rola até o painel. O botão tem alvo de 50 px e fica fora da área do botão flutuante do WhatsApp.
- O Chrome local verificou 360, 375, 768, 1280 e 1440 px, com foco visível e sem rolagem lateral. Os hashes da seção Rio Sergipe, do CSS correspondente e do JavaScript permaneceram iguais. O Lighthouse pareado passou de 73 para 92. Evidências em `Projetos/gescomp-ensina/desempenho/capturas-2026-11-27-T035-home/`. Faltam a prévia Cloudflare e o aceite visual.


#### Atualização T-013 — integração local, ainda não concluída
- Tela de cadastro, chamada HTTP, adaptador Deno e transação SQL foram ligados no código; teste HTTP com serviços fictícios cobre cadastro e reuso. Deno check passou sem executar a função remotamente.
- A resposta informa `emailEnviado` somente quando o Resend aceita o E1; a área do aluno menciona o envio apenas nesse caso. Aceitação da API não comprova entrega na caixa de entrada.
- A transação reverte registros do aplicativo em caso de erro; em erro confirmado após criação do Auth, o adaptador tenta excluir a conta. Resposta interrompida ou falha na exclusão permanece como `incerto` e exige reconciliação: ainda não existe fila durável nem rotina de reconciliação.
- O limitador de tentativas atual mantém contagem em memória por instância; não é distribuído. E1, E2 e cancelamento E4 ainda dependem de verificação integrada com serviços reais, autorizada separadamente, e de tratamento durável de falhas. A migração 20261127110407 não foi aplicada.
- `CompleteRegistration` ficou pendente: a página de cadastro contém token na URL; o evento não deve ser enviado dali nem da área privada. T-026/T-034 devem definir rota segura sem token e consentimento antes da ativação.


## T-003 · Supabase remoto e histórico local (27/11/2026)

Projeto da GESCOMP ativo em São Paulo. As seis versões já registradas no histórico remoto estão espelhadas em `supabase/migrations/`, incluindo os dois baselines existentes, a base do Ensina, o bucket, o Adendo 01 e os privilégios da API. A migração da T-013 permanece local e vem depois desse histórico.

A consulta SQL confirmou 14 de 14 tabelas com RLS, o bucket `materiais` privado, 12 temas ativos, 3 formatos ativos e zero contas no Auth. A Data API recusou a leitura anônima de `leads` com HTTP 401. A geração de `ensina/src/lib/database.types.ts` foi feita diretamente a partir do schema remoto e passou na checagem do TypeScript.

A API de configurações do Auth ainda retorna `disable_signup: false`. Faltam desativar cadastro direto, configurar Site URL e redirects de produção e validar as duas contas administrativas. O MCP conectado não oferece operação de configuração do Auth. O ambiente atual também não apresenta acesso de gerenciamento via CLI. A preparação local e a verificação do banco seguem registradas separadamente do Auth.


### T-013 · Retomada do cadastro e verificação integrada local (27/11/2026)

O cadastro vincula o convite, o e-mail normalizado e uma tentativa estável antes da criação no Auth. A conta é recuperada pelo marcador gerenciado no Auth e pela confirmação da senha em um cliente isolado. Um POST repetido após o commit confirma o vínculo existente e preserva o mesmo aluno. A confirmação do vencimento usa a hora corrente depois do bloqueio do convite. A compensação consulta o vínculo antes de qualquer exclusão e mantém estado incerto quando a consulta falha.

Os e-mails E1 e E2 usam chaves estáveis por tipo e contratação. O aviso de e-mail é exibido quando a API aceita E1. Em conflito definitivo que exija alterar o e-mail, a saída operacional é emitir outro convite. A entrega e a recuperação para além da retenção da chave do provedor ficam para a integração T-034.

Verificação local: build e suíte do app, typecheck das funções, Deno, suíte das funções e replay das oito migrações no PostgreSQL 17.5 descartável. Os testes SQL cobriram execução como service_role, expiração após o início da transação, vínculo, repetição e reversão. O Chrome verificou convites usado, expirado, inválido e válido, navegação para /aluno e o aviso E1 com Auth e e-mail simulados. Quatro larguras sem rolagem lateral (375, 768, 1280 e 1440 px), zero requisições ao Pixel no exercício. As evidências de navegador estão em desempenho/capturas-2026-11-27-T013. A varredura estática desta rodada apontou zero achados graves no conjunto de regras executado.


### T-016 · Agendamento pelo aluno (27/11/2026)

A tela apresenta horários no fuso de São Paulo, confirma a reserva pelo RPC e sinaliza falha de notificação sem repetir o agendamento. Os horários são atualizados quando a reserva falha. A simulação aplica as mesmas regras de pacote e compartilha a reserva fictícia com a agenda administrativa na mesma origem.

Verificação local: testes do aplicativo, da função de notificação com respostas simuladas, checagem Deno e teste da reserva em quatro larguras no Chrome (375, 768, 1280 e 1440 px). O fluxo manteve o bloqueio de uma segunda reserva após recarregar e mostrou o encontro no calendário administrativo. A prova SQL em PostgreSQL 17.5 descartável confirmou a rejeição de dois alunos no mesmo horário e a restrição de exclusão. A entrega real dos avisos e a prova com duas conexões simultâneas ficam na T-034.

### T-017 · Lembretes de 24 h (27/11/2026)

Implementação local da Edge Function protegida por segredo, busca da janela de 23 a 25 horas, modelo E8, registro de resultado e marcação condicionada ao horário e à versão do encontro. O arquivo `supabase/lembretes-cron.sql` agenda com Vault e substitui o agendamento anterior ao ser reaplicado. A configuração local dispensa JWT para esta função, que exige o segredo próprio.

Verificação: teste Node com chamadas simuladas cobriu segredo ausente/incorreto, repetição, remarcação e falha com nova tentativa; suíte local das funções e checagem Deno passaram. Não foram aplicados SQL ou migrações, nem conectados serviços externos ou enviados e-mails reais. A garantia em concorrência e as respostas reais do provedor ainda exigem verificação na integração T-034.


### T-015 · Agenda administrativa simulada (27/11/2026)

O FullCalendar oferece mês, semana, dia e lista no fuso de São Paulo. A lista é o padrão no celular. A confirmação por arraste e por toque mostra o novo horário e a opção de aviso. As reservas fictícias e os bloqueios são compartilhados com a área do aluno no mesmo navegador. A agenda usa a paleta e a marca do app.

O Chrome confirmou abertura na visão Lista a 360 px, acesso aos controles por toque, arraste no mês mantendo o dia selecionado e exibição da reserva feita pelo aluno. A medição local com o build otimizado registrou 1.625 ms para exibir a agenda com 200 encontros fictícios. A medição no servidor de desenvolvimento registrou 3.431 ms. Banco, recálculo real e entrega do E6 ficam na T-034. Dificuldade e materiais da agenda usam dados de demonstração.

### T-017 · Verificação do cron de lembretes (27/11/2026)

O SQL usa um job nomeado. Duas reaplicações no PostgreSQL 17.5 descartável com substitutos locais para Cron, Net e Vault mantiveram um único job. A chamada simulada recebeu o destino e o cabeçalho esperados. No projeto hospedado, o Vault está instalado. Habilitar `pg_cron` e `pg_net`, publicar a função e validar a entrega com o ambiente do cliente são etapas da T-034.


### T-020 · Lista e ficha de alunos simuladas (27/11/2026)

A ficha reúne dados pessoais, respostas, contratações, encontros, materiais e anotações. A lista oferece busca, filtro e CSV UTF-8 com BOM e proteção contra fórmulas de planilha. A exclusão fictícia exige abrir a confirmação e digitar EXCLUIR. Ao concluir, a tela volta à lista.

O Chrome verificou em abas separadas que a contratação criada pelo painel apareceu na seleção da aluna em sessão e que a desativação bloqueou o acesso sem recarregar. O CSV baixado começou com o BOM e preservou os acentos de São Paulo. A remoção fictícia voltou à lista, que manteve os demais alunos de teste.

Na T-034 ficam o reenvio real, o E10, a exclusão real e a validação das operações com o banco e o bucket privado. A revisão automática recusou o acionamento automático de notificação E10 pela ficha por envolver possível envio a destinatário real.

### T-021 · Resumo administrativo (27/11/2026)

Seis cartões abrem listas filtradas. A visão inicial inclui próximos encontros e últimos interessados. O navegador confirmou a navegação por teclado e os atalhos em 360, 768, 1280 e 1440 px. Há capturas da visão inicial em 360 e 1440 px no painel do projeto.

A função SQL usa as permissões da sessão e as políticas RLS existentes, exige administrador e devolve os totais com até 50 registros por filtro. Datas de hoje e da semana seguem São Paulo. O teste em PostgreSQL 17.5 descartável conferiu totais, alerta de espera, chave da ficha e restrições de acesso. A migração e a conferência com dados reais ficam na T-034.

### T-018 · Área do aluno (27/11/2026)

A página inicial exibe o cartão da situação da mentoria, o histórico e os atalhos de ajuda. A janela do Zoom vai de 15 minutos antes até duas horas depois do início. O calendário oferece Google Agenda e download em formato iCalendar. O perfil permite editar os dados de contato e reutiliza o formulário de troca de senha.

O Chrome confirmou reserva, download do arquivo .ics, Google Agenda e persistência do perfil com dados fictícios a 360 e 1440 px. O teste em PostgreSQL descartável confirmou que um aluno lê somente seu perfil, seus contratos e encontros. Notas privadas e materiais de outro contrato ficaram inacessíveis. A comprovação na rede hospedada fica na T-034.

### T-027 · Segurança e cabeçalhos (27/11/2026)

A CSP passou a restringir origem de scripts, conexões, fontes, imagens e mídia. O validador roda com a geração dinâmica desativada. O calendário usa uma fonte embutida e estilos inline. A configuração de vídeo pode indicar uma origem HTTPS externa. O build local foi servido com o header efetivo, e o Chrome conferiu login, área do aluno, lista, ficha e agenda com dados fictícios, sem eventos de violação.

Testes PostgreSQL descartáveis passaram para cadastro, retomada, disputa de agendamento, resumo, isolamento do aluno e acesso a materiais. A varredura estática em cópia sem arquivos de ambiente e a busca por formatos de chaves não encontraram padrões graves no recorte. Gitleaks não estava instalado. A validação HTTP hospedada e os testes com serviços reais permanecem na integração e no pós-deploy.

### T-019 · Materiais em andamento (27/11/2026)

A ficha do aluno tem upload com progresso, opção de aviso e validação de tipo e tamanho. A rota do aluno lista materiais e solicita URL assinada. A prova local confirmou que o caminho de outro contrato não fica visível com a sessão do aluno. Faltam ligar o envio ao contexto da agenda real e confirmar entrega e download com o Storage e o Resend.

### Agenda administrativa e materiais · verificação local (27/11/2026)

A agenda usa RPCs para criar e mover encontros, inclusive para ajustar a duração. O PostgreSQL verifica a disponibilidade, os bloqueios, o intervalo e o pacote. Aluno e administrador compartilham a trava da agenda. Atualizações diretas pelo painel se limitam ao status e ao link. Um encontro encerrado não pode voltar para agendado por edição de status.

Os testes SQL em PostgreSQL 17.5 descartável passaram para agendamento administrativo, privilégios, redimensionamento, histórico, bloqueio e disputa sequencial. O Chrome, com tráfego interceptado, confirmou reserva preservada quando o aviso falha e remarcação com aviso desmarcado.

A lateral da agenda seleciona o encontro atual ao enviar materiais. Um upload fictício de 15 MiB chegou ao adaptador, ficou vinculado ao encontro, gerou a solicitação de E9 e foi baixado por um aluno fictício pela URL assinada. O teste SQL impede que um aluno leia materiais de outra contratação. Ficam para a T-034 a migração hospedada, a disputa simultânea entre conexões e a verificação contra o Storage e o Resend da GESCOMP.

### T-032 · QA local do roteiro de lançamento (27/11/2026)

| Roteiro | Evidência local |
| --- | --- |
| 1. Funil qualificado e UTMs | Suítes de atribuição, configuração do funil e Edge Function `funil-enviar`. |
| 2. Funil não qualificado | Suíte de `funil-enviar` com respostas simuladas. |
| 3. Localizar interessado, gerar link e WhatsApp | Testes de filtros, `convite.test.ts` e `convite-gerar.test.ts`. |
| 4. Cadastro, E1 e E2 | Testes de cadastro no app, Edge Function e replay de `cadastro.sql` e `cadastro-tentativas.sql`. Envios simulados. |
| 5. Agendamento, E5, E7 e iCalendar | Testes da API do aluno, da função `notificar` e de disputa em PostgreSQL. |
| 6. Remarcação administrativa e E6 | `agenda-admin.sql` e teste de E6. O Chrome verificou o aviso na criação e a remarcação com aviso desmarcado. |
| 7. Lembrete de 24 horas | `lembretes.test.ts` cobre segredo, remarcação, duplicidade e falha. Execução agendada hospedada ainda pendente. |
| 8. Realizado, material e E9 | Testes de status, materiais e RLS. O Chrome interceptou o upload de 15 MiB, o pedido de aviso e o download assinado. |
| 9. Pacote de dois encontros | `pacote-dois-encontros.sql` usa as RPCs e confirma que o primeiro libera a segunda reserva, que a segunda recebe o número 2 e que realizar os dois conclui o pacote. |
| 10. Desativação e recuperação de senha | Chrome com duas abas fictícias e testes dos adaptadores e guardas de autenticação. |

Lint, TypeScript, suíte do aplicativo e suíte das Edge Functions passaram. O replay das migrações e dos testes de agenda, cadastro, acesso e resumo passou em PostgreSQL 17.5 descartável. As evidências em navegador e os testes usam dados fictícios. Execução hospedada com credenciais, entrega de e-mails e testes em produção seguem nas T-022 e T-034.

### T-028 e T-029 · Revisão visual e acessibilidade (27/11/2026)

Chrome verificou início, funil, resumo, agenda e área do aluno em 375, 768, 1280 e 1440 px em build fixo local. Os vinte casos abriram sem rolagem horizontal ou exceções. O axe, com regras WCAG 2.0, 2.1 e 2.2, não apontou violações nas dez verificações finais de 375 e 1440 px. As correções removeram atributos ARIA inválidos no contêiner de avisos e substituíram ícones sem nome da agenda por controles textuais. Houve verificação por teclado do menu, calendário e confirmação fictícia. O conjunto não substitui ensaio com leitor de tela.

### T-030 · Desempenho móvel em andamento (27/11/2026)

A separação de rotas reduziu o arquivo principal minificado de 741.275 para aproximadamente 326.000 bytes. Três execuções Lighthouse 13.5.0 no perfil móvel local registraram desempenho 79, 79 e 81 no build final, com mediana 79, acessibilidade 100 e CLS 0. O diagnóstico adicional registrou 83. A meta de desempenho de 85 permanece aberta. O vídeo local simulado teve zero transferências GET antes da ação e uma após o clique. Não há medição de campo neste ensaio.

## T-036 a T-040 · Estado local do Adendo 01 (27/11/2026)

- T-036. A migração já prevê nome, razão social e CNPJ em `config_publica()`. A alteração coordenada de rodapé, páginas legais e e-mails aguarda dados oficiais da Connect Hub.
- T-037. O painel permite configurar apresentação, vídeo geral do questionário e vídeo por tema. O tema prevalece sobre o geral. A etapa é opcional, preserva a contagem de perguntas e cria o player depois de Assistir. O aplicativo aceita MP4 ou WebM em HTTPS na origem do Ensina para os vídeos configurados no painel. Os arquivos finais e eventuais domínios externos dependem de aprovação.
- T-038. Os botões públicos exigem um número de mentorias dedicado. O botão de contratação usa o número atual e preserva a mensagem do resultado salvo. O de dúvidas usa texto próprio com o código. O painel avisa quando o número está ausente.
- T-040. O guia da Gabriela contém os passos de operação e a lista de liberação. O teste SQL `configuracoes-adendo.sql` passou com todas as migrações em PostgreSQL 17.5 descartável, incluindo permissões de visitante, aluno e administrador, gravação por tema e rejeição de HTTP pelo banco. A integração com Supabase em São Paulo, a prévia e a entrega de e-mails aguardam verificação.

## T-030 · Meta móvel atingida no build local (27/11/2026)

- O WhatsApp só carrega a configuração da agenda quando o painel está em modo simulado. O build inicial passou de 12 para 6 arquivos JavaScript e de 515 para 431 kB em disco.
- Lighthouse móvel 13.5 no Chrome local: 89, 91 e 89 em desempenho. Acessibilidade 100 nos três testes, CLS 0, LCP 2,82–2,91 s e TBT 192–245 ms. Houve uma requisição de vídeo após o clique e nenhuma antes.
- O teste no navegador com dados fictícios confirmou os contatos com e sem um número de mentorias configurado. O relatório está no painel do projeto, em `desempenho/t030-ensina-mobile/contato-tardio/resultado.json`. A T-033 confere o desempenho publicado.

## T-036 · Identificação pública da empresa (27/11/2026)

- Rodapé e política de privacidade usam a mesma configuração pública. Os três campos precisam estar completos e válidos para trocar a identificação anterior. O Chrome confirmou os cenários completo, parcial e ausente com dados fictícios.
- O vídeo de apresentação reaproveita a consulta compartilhada. Nesta revisão o Lighthouse móvel registrou 83, 83 e 89 em desempenho e 100 em acessibilidade. O carregamento de vídeo continuou restrito ao clique. A nota mínima desta rodada ficou abaixo de 85.
- Os modelos E1 a E10 passaram a usar a identificação completa da configuração pública. A checagem de formato do CNPJ aceita 14 dígitos ou máscara completa. Com dados parciais, CNPJ malformado ou falha de consulta, cada fluxo mantém o rodapé anterior. O teste no Chrome confirmou quatro cenários de rodapé e privacidade, incluindo texto com marcação exibido literalmente.
- Faltam os dados oficiais, a conferência jurídica e o teste na prévia com Supabase e Resend vinculados.

## T-034 · Migrações aplicadas no Supabase de São Paulo (27/11/2026)

- Com a autorização específica do Sr. Rafael, foram aplicados os quatro arquivos revisados de cadastro, controle de tentativas, resumo e agenda administrativa. IDs registrados no Supabase, em ordem: 20261127214356, 20261127214416, 20261127214437 e 20261127214445. Os nomes locais foram alinhados sem mudar o SQL.
- O ambiente hospedado tem 15 de 15 tabelas públicas com RLS. A tabela de tentativas usa acesso exclusivo do papel de serviço. Usuários comuns têm acesso de execução ao RPC de resumo e agenda, que conferem a permissão dentro da função. A atualização direta de encontros segue limitada a status e link de reunião.
- A verificação remota não criou alunos, contas, agendamentos ou e-mails. Auth, Edge Functions, Resend e a prévia continuam pendentes nesta etapa.

## T-034 · Sete Edge Functions publicadas (27/11/2026)

- Publicação autorizada pelo Sr. Rafael. As sete funções ficaram ativas na versão 1. Convite-gerar, notificar e aluno-boas-vindas preservam a verificação de JWT no gateway. Lembretes exige o segredo do cron no handler.
- Os sete pontos de entrada passaram no Deno local sem rede, com dados fictícios. Foram verificados CORS, métodos HTTP, sessão e proteção do cron nos fluxos aplicáveis.
- Em produção, as seis funções HTTP devolveram 405 a GET com chave publicável; lembretes devolveu 401 sem o segredo. OPTIONS devolveu 403 tanto à origem externa quanto à origem prevista do Ensina. Falta configurar ou corrigir PUBLIC_SITE_URL antes da integração do site.
- O Auth hospedado ainda permite cadastro público. O banco seguiu com zero usuários, leads, encontros e registros de e-mail. A publicação também preservou o cron desativado.

## T-034 · Catálogo público com dados do Supabase (27/11/2026)

- A página inicial consulta temas e formatos ativos do projeto de São Paulo e usa os mesmos preços na seção pública e no JSON-LD. O painel invalida o cache público ao concluir alterações de formatos. Em caso de indisponibilidade, a página usa o catálogo local. Uma consulta bem-sucedida com zero resultados exibe o estado vazio.
- O Chrome confirmou 12 temas e 3 formatos hospedados em 375 e 1440 px. Também foram verificados preço e tema alterados em simulação, catálogo vazio e falha de leitura, sem rolagem horizontal, erros de página ou gravações no Supabase. O relatório e as capturas estão no painel do projeto em `docs/capturas/2026-11-27-T034`.
- No build local sem serviços remotos, o Lighthouse móvel 13.5 marcou 84, 81 e 87 em desempenho, 100 em acessibilidade e CLS 0 em todas as rodadas. A validação após a publicação continua pendente.

## T-022 · Desempenho móvel e acesso às áreas privadas (27/11/2026)

- O cabeçalho usa a mesma arte da GESCOMP redimensionada de 1.405 para 464 px. O arquivo WebP caiu de 45.632 para 18.666 bytes. Os layouts privados passaram a carregar ao acessar /aluno e /painel.
- Em três rodadas do Lighthouse móvel 13.5 no build local, o desempenho ficou em 91, 83 e 85 (mediana 85), a acessibilidade e o SEO ficaram em 100 e o CLS em 0. O LCP variou de 2,68 a 2,83 s. A validação publicada segue pendente.
- O Chrome verificou o cabeçalho em 375 e 1440 px e confirmou, no build com contas fictícias, o agendamento por teclado do aluno e a visualização da reserva no painel administrativo. Relatório e capturas registrados no painel do projeto.

## T-033 · Checagem HTTP de publicação (27/11/2026)

- Da raiz do repositório, execute `node ensina/verificar-publicacao.mjs`. A checagem somente leitura verifica os links da entrada, as rotas públicas e legais, o HTML do fallback do Ensina, o CSP e o X-Robots-Tag nas rotas restritas. Ela retorna código 1 se uma verificação falhar. Após o deploy, passe `ensina/dist/index.html` como argumento para conferir também o arquivo JavaScript principal do build publicado.
- Na primeira execução, o site principal respondeu HTTP 200 sem o link do Ensina e as 12 rotas do subdomínio ficaram sem resolução DNS. O relatório está no painel do projeto em `docs/capturas/2026-11-27-T033/publicacao-http.json`.
- Depois do deploy, a T-033 ainda precisa da inspeção visual das rotas e links, da validação de eventos no Meta Pixel Helper e da comparação de Lighthouse do site principal.

## T-022 e T-033 · Pacote Cloudflare e animação do Rio verificados localmente (27/11/2026)

- Wrangler 4.169.0 aceitou o pacote em dry-run. O Worker local serviu o fallback do Ensina com HTTP 200 e CSP nas 12 rotas verificadas, com X-Robots-Tag nas nove restritas. Evidência no painel em `docs/capturas/2026-11-27-T033/wrangler-local.json`. O Wrangler local continua sem sessão de publicação.
- O Chrome comparou a cena do Rio Sergipe antes da entrada dividida (commit `88f69ce`) e na versão atual, em 375 e 1440 px, claro e escuro. Em todos os quatro cenários o SVG foi idêntico e os reflexos variaram antes e depois, inclusive nos dois cenários de movimento reduzido, conforme a exceção já registrada para o Rio. Evidência em `docs/capturas/2026-11-27-T022-rio`.
- Uma leitura no Supabase hospedado retornou zero contas, leads, contratações, encontros e registros de e-mail. Esta leitura documenta o estado atual, antes do roteiro com e-mails reais.

## T-022 · Isolamento da demonstração no build real (27/11/2026)

- A inspeção dos assets encontrou módulos de demonstração na compilação com simulação desligada. O estado fictício de alunos, a agenda simulada e o resumo de demonstração agora são carregados sob demanda por meio da condição já usada pelo login. No build ligado ao Supabase, a inspeção não encontrou os módulos simulados nem contas `@ensina.test`.
- Um build separado, com a simulação habilitada, passou no Chrome pelo acesso de aluno, agendamento por teclado, início, materiais, perfil, agenda e resumo administrativos. Nenhum desses testes chamou serviços remotos.
- A prévia técnica foi empacotada com a chave publicável do projeto de São Paulo, sem Pixel. O Supabase listou 12 temas e 3 formatos ativos e negou o acesso anônimo aos leads. O cadastro público do Auth continua habilitado e o preflight do funil devolveu 403 à origem prevista. O pacote segue local. Evidência no painel em `docs/capturas/2026-11-27-T022/previa-tecnica-supabase-cloudflare.json`.

## T-022 · Verificação repetível do build real

- Antes de publicar, execute `node ensina/verificar-build-real.mjs` na raiz do repositório. O caminho para o diretório de build pode ser informado como argumento. A checagem procura nos arquivos JavaScript e mapas de código os indicadores conhecidos de simulação e chaves privadas do Supabase e do Resend. Em caso de achado, informa apenas o arquivo e retorna código 1.
- A checagem reprovou o build anterior que incluía o estado simulado e aprovou a prévia corrigida. Também passou por cinco casos sintéticos, incluindo diretório ausente, conta fictícia e chave privada fictícia sem revelar o valor no erro.

## T-057 · Textos legais no app e trava de publicação (07/12/2026)

- /privacidade, /regras e a nova /cookies mostram as minutas v0.4 (seções, listas e cartões no lugar das tabelas, referências no fim). Cada página exibe "Versão X · atualizada em dd/mm/aaaa", lida de `supabase/functions/_shared/versoes-legais.ts`: é a mesma versão gravada com o aceite. A escolha de cookies no navegador usa a versão da política de cookies. "Saiba mais" da faixa e o rodapé levam a /cookies.
- Os campos de texto livre do aluno (funil: dificuldade e outro tema; cadastro; agendamento; pedido do titular) mostram "Não escreva dados sensíveis (saúde, religião, etc.) nem dados de outras pessoas.", ligado ao campo por `aria-describedby`.
- **Antes de QUALQUER deploy, execute `npm run verificar:textos-legais` dentro de `ensina/`.** Ele varre os textos legais e sai com código 1, listando arquivo e contagem, se sobrar algum marcador `[A DEFINIR]`, `[CONFIRMAR]` ou `[PREENCHER]`. Propositalmente não faz parte de `npm test` nem de `build`. Enquanto as minutas tiverem pendências, ele falha e a publicação está bloqueada.
- Ao mudar um texto legal: troque versão, data e sha256 em `versoes-legais.ts` (o teste `versoes-legais.test.ts` mostra o hash novo).
