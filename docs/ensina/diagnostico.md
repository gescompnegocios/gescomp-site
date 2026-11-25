# Diagnóstico do repositório: GESCOMP Ensina (T-001)

Data: 18/11/2026. Tarefa só de leitura: nenhum arquivo do site foi criado, alterado ou apagado. Os únicos arquivos novos são os 4 de `docs/ensina/`.

Legenda: **CONFIRMADO** = visto no arquivo, no Git (só leitura) ou em consulta DNS pública. **HIPÓTESE** = dedução que ainda precisa de confirmação (normalmente no painel da Cloudflare, que não foi aberto).

Como foi conferido: mapa local `graphify-out/MAPA-DO-SITE.md` (gerado sem IA), `graphify query` com `GRAPHIFY_BACKEND=none` (o grafo não cobre HTML/CSS, então os trechos foram localizados com busca por termo e lidos só nas linhas indicadas), `git status/log/remote/branch/ls-files` (só leitura) e `nslookup` contra o resolvedor público 1.1.1.1.

---

## 1. Tecnologia

- **CONFIRMADO:** site estático em HTML, CSS e JavaScript puros, sem framework, sem `package.json`, sem bibliotecas de execução (`LEIA-ME.md` linha 3; `git ls-files` não lista `package.json`, `node_modules`, `.github`, `_redirects` nem `functions/`).
- **CONFIRMADO:** 20 páginas HTML em `publicar/`, 3 CSS (`assets/css/fontes.css`, `site.css`, `estrutura.css`), 3 JS (`assets/js/config.js`, `site.js`, `libras.js`), fontes próprias em `assets/fonts/` (woff2 com licença OFL).
- **CONFIRMADO:** integrações de terceiros no front: VLibras (Governo Federal), embed do Instagram, Cloudflare Web Analytics (`static.cloudflareinsights.com` na CSP). **Não há Meta Pixel** no site principal (busca por `fbq`, `facebook`, `pixel` sem resultado relevante).
- **CONFIRMADO:** o formulário de contato (`index.html` linha 917, `form#form-contato`) usa `action="#" method="get"`; não há backend do site.
- Estrutura do repositório (raiz do Git = `02-site/`), **CONFIRMADO**:

```
02-site/
├── publicar/        único diretório servido pelo Worker (183 arquivos versionados)
├── docs/            documentação e evidências (722 arquivos versionados, não publicados)
├── conteudo/        cópias de textos (10 arquivos)
├── design/          referências antigas (12 arquivos)
├── wrangler.jsonc   configuração do Worker
├── LEIA-ME.md, COLABORACAO_IA.md, .gitignore
└── (.wrangler/ e .playwright-mcp/ existem localmente e estão no .gitignore)
```

## 2. Build

- **CONFIRMADO:** não existe etapa de build. O Worker serve os arquivos de `publicar/` como estão (`LEIA-ME.md` linha 22: "Não há comando de build").
- **CONFIRMADO:** versionamento de cache feito à mão na URL dos assets (ex.: `site.css?v=20261017&rev=1`, `index.html` linha 347).
- **CONFIRMADO:** teste local documentado: `py -3 -m http.server 8080 --bind 127.0.0.1` dentro de `publicar/` (não reproduz `_headers` nem URLs sem `.html`) ou `wrangler` local (`LEIA-ME.md` linhas 26 a 35).

## 3. Deploy (nada foi publicado)

- **CONFIRMADO:** `wrangler.jsonc` (9 linhas):
  - `"name": "gescomp-site"`, `"compatibility_date": "2026-10-08"`;
  - `"assets": { "directory": "./publicar", "html_handling": "auto-trailing-slash", "not_found_handling": "404-page" }`;
  - **sem** `main` (não há script de Worker, só assets estáticos), **sem** `routes` e **sem** variáveis.
- **CONFIRMADO:** modelo = **Cloudflare Workers com assets estáticos** (não Pages).
- **CONFIRMADO:** remoto `origin` = `https://github.com/gescompnegocios/gescomp-site.git`; ramos `main` (atual) e `melhorias-visual-sobrio` (local e remoto); último commit `2b1f409` ("fix: strengthen security headers and serve custom 404"); árvore limpa antes desta tarefa.
- **CONFIRMADO (pela documentação, não pelo painel):** `LEIA-ME.md` linhas 22 e 24 dizem que o Worker `gescomp-site` tem integração com o GitHub e que "a integração existente publica após o push" para `main`.
- **HIPÓTESE:** a integração é o Workers Builds da Cloudflare, com diretório raiz = raiz do repositório e sem filtro de caminhos (build watch paths). Só dá para confirmar no painel.
- **HIPÓTESE:** o domínio próprio (`gescompnegocios.com.br` e `www`) está ligado ao Worker pelo painel (Custom Domain ou rota), já que `wrangler.jsonc` não declara `routes`. O DNS confirma que o domínio responde por IPs da Cloudflare (seção 7).
- **HIPÓTESE:** a visibilidade do repositório no GitHub (público ou privado) não foi verificada (não há consulta permitida). Ver `duvidas.md`.

## 4. Tela de entrada atual (`publicar/index.html`, 1.010 linhas)

Ordem da página, **CONFIRMADO** (linhas do arquivo):

| Linhas | Bloco | Observação |
|---|---|---|
| 1–348 | `<head>`: metadados, preload de fontes e logo, script inline de tema (linhas 43–45), JSON-LD, CSS (40, 347, 348) | o script inline tem hash na CSP (seção 8) |
| 351 | `div.tema-raiz` (fonte Figtree, `var(--texto)`, `var(--chao)`) | envolve a página toda |
| 353–380 | `<svg>` oculto com os filtros `pincel`, `pincelForte`, `pincelBotao`, `tela`, `pincelSuave`, `pincelMedio` | usados pela cena do Rio Sergipe: **INTOCÁVEL** |
| 382–441 | `header.gc-cabecalho` (inclui `div#menu-mobile` na 428 e botões de tema 397 e 412) | |
| 443 | `main#conteudo` | |
| 445–481 | `section#inicio.abertura`: H1, subtítulos, botões "Fale com nossa equipe" (WhatsApp) e "Ver serviços", lista de confiança, moldura da foto, `aside.abertura-prova`, onda | **é a tela de entrada atual** |
| 483–536 | `section#servicos` | |
| 538–554 | `section#como-funciona` | |
| 556–607 | `section#numeros` | |
| 609–627 | `section#sobre` | |
| 630–646 | `section#avaliacoes` (`hidden`) | |
| 648–761 | `section#instagram` | |
| 763–780 | `section#informacoes` (com `div#perguntas`) | |
| 782–792 | `<template id="secao-cursos">` com `section#cursos` "Cursos e comunidade" e o botão `href="[LINK-DA-PLATAFORMA]"` (linha 789) | ver seção 9.3 |
| 794–803 | chamada final (fundo `#0B5963`, sem id) | |
| 805–901 | `section#rio` | **INTOCÁVEL** |
| 903–950 | `section#contato` com `form#form-contato` (917) | |
| 952 | fim do `main` | |
| 953–996 | `footer.gc-rodape` | |
| 1005–1008 | `config.js`, `site.js`, `libras.js` (todos `defer`) | |

Arquivos que estilizam e animam a entrada, **CONFIRMADO**:
- `assets/css/site.css` linhas 207–240 (`.abertura`, `.abertura-grade`, `.abertura-texto`, `.abertura-titulo`, `.abertura-sub`, `.abertura-acoes`, `.abertura-imagem`, `.abertura .onda`) e 332–344 (`.abertura-prova`).
- `assets/css/estrutura.css` (cabeçalho e rodapé, WhatsApp flutuante; 72 linhas).
- `assets/js/config.js` (WhatsApp, avaliações e lista `fotos`) e `assets/js/site.js` linhas 476–490 (monta a foto da abertura quando liberada em `config.fotos`).

## 5. Rio Sergipe: arquivos INTOCÁVEIS

A cena é **100% SVG inline com animação SMIL** (`animateTransform`), sem arquivo de imagem. **CONFIRMADO:** a classe `rio-cena` e o `id="rio"` só existem em `index.html`; nenhuma `<img>`, `<image>` ou `url()` de arquivo dentro da seção (só referências aos filtros `#pincel*`).

| Arquivo | Linhas | Conteúdo | Status |
|---|---|---|---|
| `publicar/index.html` | 353–380 | `<defs>` dos filtros de pincel usados pela cena | **INTOCÁVEL** |
| `publicar/index.html` | 805–901 | `section#rio`: onda de topo (806–809), título "Às margens do Rio Sergipe." e endereço (810–819), `svg.rio-cena` com sol, lua, nuvens, barco, reflexos, luzes e alfinete do escritório (820–900) | **INTOCÁVEL** |
| `publicar/assets/css/site.css` | 19–20 | variáveis `--chao`, `--nuvem`, `--texto`, `--titulo`, `--texto2` (claro e escuro) usadas pela cena; o comentário da linha 150 proíbe alterá-las | **INTOCÁVEL** |
| `publicar/assets/css/site.css` | 37–52 | `.rio-cena`, `.rio-sol`, `.rio-lua`, `.rio-estrelas`, `.rio-reflexo`, `.janela-a`, `.janela-b`, `.rio-luz`, `.rio-luz-predio` (e variantes `[data-theme="dark"]`) | **INTOCÁVEL** |
| `publicar/assets/css/site.css` | 195 | regra das ondas: "a da seção #rio fica como está" | **INTOCÁVEL** |
| `publicar/assets/js/site.js` | 3–7 | `retomarRio()`: retoma as animações ao voltar à aba (`pageshow`, `visibilitychange`) | **INTOCÁVEL** |
| `publicar/assets/js/site.js` | 47 | com `prefers-reduced-motion`, pausa todos os SVG **exceto** `.rio-cena` | **INTOCÁVEL** |
| `publicar/assets/js/site.js` | 481 | fotos dinâmicas ignoram `#rio` | **INTOCÁVEL** |
| `publicar/assets/js/site.js` | 493–502 | revelação ao rolar exclui `#rio` | **INTOCÁVEL** |

Observação, **CONFIRMADO:** a cena continua animada mesmo com `prefers-reduced-motion` (linha 47 do `site.js`). É escolha já existente; não muda nesta fase.

Regra para a T-005: a entrada dividida deve ficar em `section#inicio` (ou antes dela), sem tocar nas linhas acima, e o teste final deve comparar a cena antes e depois (claro e escuro, celular e computador).

## 6. Tokens visuais reais × `identidade-visual.md`

Fonte: `publicar/assets/css/site.css` linhas 19–20 (cores base), 92 (sombra antiga), 152–162 (tokens da "Etapa 2"), 177–189 (botões e cards); `fontes.css`. Tudo **CONFIRMADO** no arquivo.

### 6.1 Cores

| Uso no pacote | Pacote | Real no CSS | Situação |
|---|---|---|---|
| Petróleo escuro | `#003F4A` | `--petroleo` e `--titulo` = `#003F4A` | igual |
| Petróleo (primária, links) | `#0B5963` | `--fotoTexto` = `#0B5963`; fundo da chamada final e muito estilo inline (87 ocorrências em `index.html`) | igual |
| Laranja (ação principal) | `#D87319` | botão principal usa `--laranja` = `#F28A1E` (hover `#F59A3A`). `#D87319` só aparece inline em `index.html` (ex.: alfinete da cena) | **diverge** |
| Âmbar | `#E8952F` | `--ambar` = `#FFB547`. `#E8952F` aparece no contorno de foco e numa regra antiga de botão (sobrescrita na linha 179) | **diverge** |
| Fundo claro | `#F5F8F7` | `--chao` = `#F1F5F4`; `--fundo-agua` = `#E3F4F2`; `--superficie` = `#FFFFFF` | **diverge** (`#F5F8F7` não existe) |
| Texto | `#1F2A2E` | `--texto` = `#12292D` | **diverge** |
| Texto secundário | `#5B6B70` | `--texto2` = `#45585B` | **diverge** |
| Borda de card | `#E3EAE9` | `--borda-card` = `#BFE6E2`; linhas `--linha` = `#D6E4E4` | **diverge** |
| (não citado) | | `--petroleo-vibrante` e `--fundo-vibrante` = `#0A7A82` (fundo da abertura), `--terracota` `#C4572A`, `--agua-borda` `#BFE6E2`, `--campo` `#F4F9F8`, `--nuvem` `#DCE8E7` | extra |

Tema escuro, **CONFIRMADO:** existe `[data-theme="dark"]` (site.css linhas 20 e 162) com botão de alternância no cabeçalho; o script inline força `light` ao carregar (`index.html` linha 44).

### 6.2 Texto do botão principal e contraste

- Pacote: botão laranja com **texto branco**. Real: `.btn-primario` laranja com **texto `#003F4A`** (site.css linha 179). **CONFIRMADO.**
- Contraste calculado pela fórmula do WCAG (**CONFIRMADO por cálculo**): branco sobre `#F28A1E` ≈ 2,5:1 (reprova); branco sobre `#D87319` ≈ 4,0:1 (reprova para texto de 16 px; AA pede 4,5:1); `#003F4A` sobre `#F28A1E` ≈ 4,7:1 (aprova AA). A regra do pacote "texto branco" conflita com a regra "contraste AA" do mesmo arquivo. Proposta em `decisoes-tecnicas.md`.

### 6.3 Fontes

- **CONFIRMADO, igual ao pacote:** títulos em **Bricolage Grotesque** (pesos 500 a 800), texto em **Figtree** (400 a 700), arquivos woff2 próprios em `/assets/fonts/`, `font-display: swap` (`fontes.css`), preload dos dois arquivos latinos (`index.html` linhas 38–39). Reservas: `Georgia, serif` (títulos) e `'Segoe UI', system-ui, sans-serif` (texto).
- Escala: `--fs-h1: clamp(34px,4.2vw,56px)`, `--fs-h2: clamp(26px,2.8vw,38px)`, `--fs-h3: 21px`, corpo 16 px, destaque 17 px, `--lh-corpo: 1.6`, `--lh-titulo: 1.15`.

### 6.4 Raios, sombras e medidas

| Item | Pacote | Real | Situação |
|---|---|---|---|
| Raio do card | 16 px | `--raio-card: 20px` | **diverge** |
| Raio do botão | (não citado) | `--raio-btn: 12px` | extra |
| Altura mínima do botão | 48 px | `.btn{min-height:48px}` | igual |
| Sombra do card | "leve" | `--sombra-card: 0 1px 2px rgba(0,63,74,.05), 0 6px 18px rgba(0,63,74,.07)`; também `--sombraCartao: 0 1px 2px rgba(0,63,74,.06), 0 10px 28px rgba(0,63,74,.08)` | compatível |
| Borda do card | 1 px | `border:1px solid var(--borda-card)` | igual (cor diverge) |
| Container e margens | (não citado) | `--container: 1180px`, `--margem: 24px`, `--secao-y: clamp(48px,7vw,96px)`, `--gap-cards: 24px` | extra |

### 6.5 Breakpoints

**CONFIRMADO** (mapa do site e CSS): principais `max-width: 779px` (celular; cabeçalho de 68 px) e `899px`/`900px` (grade da abertura, rodapé); também `1023px`/`1024px`, `759`/`760`, `719`, `699`/`700`, `639`/`640`, `599`, `479`. O pacote exige largura mínima de 360 px, compatível.

## 7. DNS de `gescompnegocios.com.br` (só consulta pública, 18/11/2026, resolvedor 1.1.1.1)

| Consulta | Resultado | Status |
|---|---|---|
| NS | `alec.ns.cloudflare.com`, `dora.ns.cloudflare.com` | **CONFIRMADO:** DNS na Cloudflare |
| SOA | primário `alec.ns.cloudflare.com`, contato `dns.cloudflare.com` | CONFIRMADO |
| A / AAAA (raiz e `www`) | `104.21.68.217`, `172.67.198.246` e dois IPv6 `2606:4700:3033::…` | CONFIRMADO (faixas de proxy da Cloudflare) |
| MX (raiz) | `0 .` (MX nulo: o domínio declara que **não recebe e-mail**) | CONFIRMADO |
| TXT (raiz) | `v=spf1 -all` (nenhum servidor autorizado a enviar) e um TXT de verificação do Google Search Console | CONFIRMADO |
| TXT `_dmarc` | `v=DMARC1; p=reject;` | CONFIRMADO |
| TXT `resend._domainkey` | sem registro | CONFIRMADO: Resend ainda não configurado |
| MX/TXT `send.` | sem registro | CONFIRMADO |
| TXT `google._domainkey`, `default._domainkey` | sem registro | CONFIRMADO |
| A/CNAME `ensina.` | sem registro (e sem curinga) | CONFIRMADO: subdomínio livre |
| CAA, DS | o `nslookup` desta máquina não suporta o tipo | não verificado |

Leitura:
- **HIPÓTESE:** o conjunto MX nulo + SPF `-all` + DMARC `p=reject` parece a proteção padrão de "domínio sem e-mail" da Cloudflare. Hoje, qualquer e-mail com remetente `@gescompnegocios.com.br` seria rejeitado pelos provedores.
- **HIPÓTESE (configuração padrão do Resend, a conferir no painel dele na T-004):** o Resend pede DKIM em `resend._domainkey` e MX + SPF no subdomínio `send.`; o envelope sai por `send.`, então o `-all` da raiz não bloqueia. Com DMARC `p=reject`, o DKIM alinhado tem de passar antes do primeiro envio real, senão os e-mails são recusados (não vão para o spam: são recusados).
- **HIPÓTESE:** MX nulo na raiz significa que ninguém recebe em `ensina@gescompnegocios.com.br`. O pacote usa Reply-To no Gmail, então respostas funcionam; alguns filtros podem pesar um remetente cujo domínio declara não receber e-mail. Decisão fica para a T-004 (ver `duvidas.md`).
- **HIPÓTESE (dado do pacote, não verificável só por DNS):** domínio registrado no Registro.br.

## 8. Cabeçalhos (`publicar/_headers`) e CSP

**CONFIRMADO** (`_headers`, 33 linhas):
- Linha 1–7, para `/*`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy` (câmera, microfone e geolocalização bloqueados), `Strict-Transport-Security: max-age=31536000` (**sem** `includeSubDomains`) e uma CSP com `default-src 'self'`, `form-action 'self'`, `frame-ancestors 'self'`, `script-src 'self'` + **um único hash** `sha256-…` (o script inline de tema, `index.html` linhas 43–45) + VLibras, Instagram e Cloudflare Insights; `connect-src` só `self`, VLibras e Cloudflare Insights.
- Linhas 9–30: cache de `/assets/*` (7 dias), fontes (1 ano, `immutable`), imagens e ícones (30 dias), JS e CSS (`max-age=0, must-revalidate`).
- Linha 32–33: `llms.txt` como `text/plain`.

Efeitos para o Ensina:
- **CONFIRMADO (comportamento do padrão CSP):** um link `<a href="https://ensina.gescompnegocios.com.br/…">` não é limitado pela CSP (ela não controla navegação de página inteira; `form-action` só vale para formulários). A entrada dividida da T-005 pode linkar o subdomínio sem mudar a CSP.
- **CONFIRMADO:** qualquer `<script>` inline novo no site principal quebra pela CSP, porque só o hash atual é aceito. Na T-005, colocar o comportamento em arquivo em `/assets/js/` (ou recalcular o hash, o que mexe em `_headers`).
- **CONFIRMADO:** o Meta Pixel não passa na CSP atual (`connect.facebook.net` e `www.facebook.com` ausentes de `script-src`, `img-src` e `connect-src`). Pela arquitetura do pacote o Pixel fica **só no app** (`APP --> META`), então o site principal não precisa mudar.
- **HIPÓTESE:** o `_headers` do site principal não vale para o subdomínio (cada Worker responde com os próprios cabeçalhos). O app precisa da própria CSP liberando o Supabase (`https://<ref>.supabase.co` e `wss://` em `connect-src`), o Meta Pixel e o vídeo.
- **CONFIRMADO:** HSTS sem `includeSubDomains`: não força nada no subdomínio; o certificado do domínio próprio da Cloudflare já garante HTTPS (HIPÓTESE quanto ao certificado, que só aparece depois de criado).

## 9. Divergências do pacote com a realidade e adaptação proposta

### 9.1 Pages ou Workers
- Pacote: "Pages ou Workers com assets". Real: **Workers com assets estáticos** (CONFIRMADO, `wrangler.jsonc`).
- Adaptação: o app segue o mesmo modelo, com `ensina/wrangler.jsonc` próprio: `"name": "gescomp-ensina"`, `"assets": { "directory": "./dist", "not_found_handling": "single-page-application" }`. `_headers` em `ensina/public/` funciona também em Workers com assets (o Vite copia `public/` para `dist/`). `_redirects` com `/* /index.html 200` **não** é necessário (o SPA já é tratado pelo `not_found_handling`).

### 9.2 Onde `ensina/` e `supabase/` ficam sem o Worker servi-los
- **CONFIRMADO:** o Worker `gescomp-site` só publica `./publicar`. Pastas novas na raiz (`ensina/`, `supabase/`, `docs/ensina/`) **não** são servidas em `gescompnegocios.com.br`.
- Adaptação: manter a estrutura do pacote na raiz do repositório (`02-site/ensina/`, `02-site/supabase/`, `02-site/docs/ensina/`). Nada entra em `publicar/` exceto a mudança da T-005.
- `.gitignore` atual (CONFIRMADO): já ignora `node_modules/` em qualquer nível, `.env`, `.env.*` (com exceção de `.env.example`) e `.wrangler/`. **Falta** `dist/` (ou `ensina/dist/`) e as pastas locais do Supabase CLI (`supabase/.temp/`, `supabase/.branches/`). Incluir na T-002/T-003.

### 9.3 Placeholder `[LINK-DA-PLATAFORMA]` (`index.html` linha 789)
- **CONFIRMADO:** está dentro de `<template id="secao-cursos">` (linhas 782–792). Conteúdo de `<template>` **não é exibido** e nenhum JS o usa (busca por `secao-cursos` e `cursos` em `assets/` sem resultado). Por isso o "link quebrado" do mapa não aparece para o visitante.
- Adaptação: na T-005, ou ativar esse bloco "Cursos e comunidade" trocando o placeholder pelo endereço do app, ou removê-lo em favor da entrada dividida. As duas opções mudam o que o visitante vê; a escolha está em `duvidas.md`.

### 9.4 App do subdomínio como projeto Cloudflare separado
- Adaptação: criar um **segundo Worker** (`gescomp-ensina`) ligado ao **mesmo repositório**, com diretório raiz `ensina`, build `npm ci && npm run build`, saída `dist`, e Custom Domain `ensina.gescompnegocios.com.br` (o subdomínio está livre, seção 7).
- **Risco (HIPÓTESE, depende do painel):** se o diretório raiz do novo projeto ficar vazio, o build lê o `wrangler.jsonc` da raiz, que tem `"name": "gescomp-site"`, e **publicaria por cima do site contábil**. O diretório raiz `ensina` e o nome próprio no `ensina/wrangler.jsonc` são obrigatórios.
- **Risco (HIPÓTESE):** sem filtro de caminhos, todo push em `main` (inclusive só no `ensina/`) também republica o `gescomp-site`. O conteúdo publicado seria o mesmo, então o risco é baixo, mas o ideal é filtro `publicar/*` e `wrangler.jsonc` no `gescomp-site` e `ensina/*` no `gescomp-ensina`. Exige acesso ao painel (ver `duvidas.md`).

### 9.5 Stack do app
- O pacote recomenda Vite + React + TypeScript + Tailwind (SPA). O site atual não usa framework, então a ressalva do pacote ("se o site já usar Next.js, Astro etc.") não se aplica. Decisão registrada em `decisoes-tecnicas.md`.

### 9.6 Identidade visual
- As cores, a borda e o raio do pacote não batem com o CSS real (seção 6). O texto branco no botão laranja reprova no contraste AA. Proposta em `decisoes-tecnicas.md`: o app usa os tokens **reais** do CSS.

### 9.7 E-mail
- O pacote supõe que basta adicionar SPF/DKIM. Real: o domínio está fechado para e-mail (MX nulo, SPF `-all`, DMARC `p=reject`). A T-004 precisa planejar isso; nada muda no DNS sem o "sim" do Sr. Rafael.

### 9.8 `llms.txt`, `sitemap.xml` e `robots.txt` (para a T-005)
- **CONFIRMADO:** `llms.txt` tem 59 linhas, com as seções Identidade oficial, Serviços, Números, Contato, Informações e Links; não cita o Ensina. `sitemap.xml` tem 19 URLs, todas do domínio principal. `robots.txt` libera tudo e aponta `sitemap.xml?v=20261006`.
- Adaptação: na T-005, acrescentar no `llms.txt` (seções Serviços ou Links) uma linha sobre a GESCOMP Ensina com o endereço do subdomínio, e atualizar o `?v=` do sitemap no `robots.txt` se o `sitemap.xml` mudar. **HIPÓTESE:** as URLs do subdomínio devem ficar num `sitemap.xml` e num `robots.txt` **próprios do app** (sitemap só lista URLs do mesmo host), com `/aluno/*`, `/painel/*`, `/cadastro/*`, `/entrar` e `/redefinir-senha` bloqueados, como pede `cloudflare.md`.

## 10. Resumo para as próximas tarefas
- T-002: app em `ensina/` com `wrangler.jsonc` próprio (nome `gescomp-ensina`), tokens reais do CSS, `.gitignore` com `dist/`.
- T-004: e-mail parte de um domínio fechado (MX nulo, SPF `-all`, DMARC `p=reject`).
- T-005: entrada dividida em `section#inicio`, JS em arquivo externo (sem script inline), Rio Sergipe intacto (seção 5), decidir o `<template id="secao-cursos">`, atualizar `llms.txt`.
