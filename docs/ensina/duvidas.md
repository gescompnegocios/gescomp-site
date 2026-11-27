# Dúvidas: GESCOMP Ensina

Perguntas abertas, sem resposta inventada. Cada uma diz quem responde e qual tarefa ela bloqueia.

## Abertas

### Q-001 · O repositório no GitHub é privado? (18/11/2026)
- **Contexto:** o remoto é `github.com/gescompnegocios/gescomp-site`. A visibilidade não foi verificada (sem acesso permitido). As regras dizem que dados de alunos e da cliente nunca vão para repositório público; o código do app e a migração SQL vão para este repositório.
- **Quem responde:** Sr. Rafael (com a cliente).
- **Bloqueia:** nada agora; precisa da resposta antes do primeiro commit da T-002.

### Q-002 · Em qual conta da Cloudflare fica o projeto `gescomp-ensina`? (18/11/2026)
- **Contexto:** o padrão é a conta do cliente, a mesma do Worker `gescomp-site`. Também falta confirmar no painel a integração com o GitHub, o diretório raiz e o domínio do `gescomp-site` (itens marcados como HIPÓTESE no diagnóstico).
- **Quem responde:** Sr. Rafael, com acesso de gerente dado pela cliente.
- **Bloqueia:** a publicação do app (T-002 em diante, no deploy).

### Q-003 · Filtro de caminhos no deploy automático (18/11/2026)
- **Contexto:** se o `gescomp-site` não tiver filtro de caminhos, todo push em `main` que mexa só no `ensina/` também republica o site contábil (mesmo conteúdo, risco baixo). Configurar o filtro exige mexer no painel.
- **Opções:** aceitar a republicação, ou configurar o filtro (`publicar/*` e `wrangler.jsonc` no site; `ensina/*` no app).
- **Quem responde:** Sr. Rafael.
- **Bloqueia:** nada agora; decidir antes do primeiro push com `ensina/`.

### Q-004 · O que fazer com o bloco escondido "Cursos e comunidade"? (18/11/2026)
- **Contexto:** `publicar/index.html` linhas 782–792 têm um `<template id="secao-cursos">` com o botão "Conhecer a plataforma" (`href="[LINK-DA-PLATAFORMA]"`, linha 789). Hoje ele não aparece no site. A T-005 pede a entrada dividida.
- **Opções:** ativar esse bloco apontando para o app, além da entrada dividida; removê-lo; ou deixá-lo como está.
- **Quem responde:** Sr. Rafael (com a cliente), porque muda o que o visitante do site contábil vê.
- **Bloqueia:** T-005.

### Q-005 · E-mail no domínio: hoje ele está fechado (18/11/2026)
- **Contexto:** o DNS público mostra MX nulo (`0 .`), SPF `v=spf1 -all` e DMARC `p=reject`. Para o Resend enviar como `ensina@gescompnegocios.com.br` será preciso incluir os registros dele (DKIM e subdomínio de envio). Com `p=reject`, erro de configuração faz o e-mail ser recusado.
- **Perguntas:** manter o MX nulo na raiz (ninguém recebe em `@gescompnegocios.com.br`; respostas vão para o Reply-To no Gmail) ou criar uma caixa ou encaminhamento? Manter o DMARC em `p=reject` desde o início ou começar mais brando durante os testes?
- **Quem responde:** Sr. Rafael (DNS só com o "sim" dele).
- **Bloqueia:** T-004.

### Q-006 · Endereço do Instagram e logotipo da GESCOMP Ensina (19/11/2026)
- **Contexto:** o rodapé público pede link para o Instagram (`telas.md`), mas o endereço no HTML do site contábil aparece truncado (`instagram.com/gescomp_`) e não foi confirmado. O Ensina também não tem logotipo próprio; o app usa o nome em texto e o favicon do site.
- **Quem responde:** Sr. Rafael, com a cliente.
- **Bloqueia:** nada agora (acabamento da página pública, T-006 em diante).

### Q-007 · Versão do Node no build do Cloudflare (19/11/2026)
- **Contexto:** o app exige Node 22.12 ou mais novo (Vite 8 e `@supabase/supabase-js`); o `ensina/.node-version` diz `22`. Precisa conferir no painel do Cloudflare (com acesso dado pela cliente) se o build aceita essa versão.
- **Quem responde:** Sr. Rafael, no momento de criar o projeto `gescomp-ensina` (junto com Q-002).
- **Bloqueia:** o primeiro deploy.

## Respondidas
(nenhuma)

### Q-008 · Publicar a entrada dividida só com o app no ar; texto da entrada (aberta, 19/11/2026, T-005)
- **Contexto:** os botões "Área do aluno" e "Mais informações" apontam para `ensina.gescompnegocios.com.br`, que hoje não tem DNS nem app (diagnóstico seção 7). Se o site contábil for publicado antes, o visitante cai numa página de erro. Os textos novos da entrada vêm de fatos do site (Barra dos Coqueiros, atendimento on-line) e de `pagina-da-mentoria.md` ("mentoria contábil individual", "ao vivo", "para quem está começando a atender"); falta a cliente aprovar a frase. No celular a entrada ocupa cerca de 250 px da primeira tela e empurra o título contábil para baixo: se for demais, dá para recolher o lado Contabilidade.
- **Quem responde:** Sr. Rafael (ordem de publicação) e a cliente (texto e peso visual).
- **Bloqueia:** a publicação da T-005 (não a edição local). Lighthouse real continua pendente (sem ferramenta local).

### Q-009 · Meta Pixel sem faixa de cookies (T-008, 19/11/2026)
- **Contexto:** nesta fase o Pixel carrega assim que há ID, sem pedir consentimento; o aviso está só na política de privacidade (decisão do pedido e de `seguranca.md`). Para cookies que não são necessários (publicidade), a prática costuma ser informar e pedir consentimento.
- **Pergunta:** manter só o aviso, ou criar uma faixa de cookies com "aceitar/recusar" antes de ligar o Pixel nos anúncios?
- **Quem responde:** Sr. Rafael, com a revisão jurídica (T-023/T-024).
- **Bloqueia:** ligar `VITE_META_PIXEL_ID` em produção.

### Q-010 · Pontos "a definir" das regras e da privacidade (T-008, 19/11/2026)
- **Contexto:** `/regras` mostra como "A definir com a GESCOMP": remarcação, falta sem aviso, cancelamento e reembolso (P2); o que ocorre quando o prazo de 7 dias para marcar vence; regras de uso e compartilhamento do material. `/privacidade` mostra: nome e contato do encarregado de dados. O texto de privacidade também pede revisão jurídica da base legal de cada finalidade, da transferência internacional (Supabase, Cloudflare, Resend, Meta, Zoom) e do prazo de guarda.
- **Pergunta:** quais são as regras da Gabriela para cada ponto? Quem será o encarregado? O número do WhatsApp aparece só como "o WhatsApp do seu atendimento": ela quer um número fixo no texto?
- **Quem responde:** Gabriela (via Sr. Rafael) e a revisão jurídica.
- **Bloqueia:** publicar as páginas como versão final e rodar anúncios.

### Q-011 · Imagem de compartilhamento (Open Graph) (T-008, 19/11/2026)
- **Contexto:** `cloudflare.md` pede uma imagem 1200x630 para a página inicial. Ela não existe no pacote e não foi inventada: não há tag `og:image`.
- **Pergunta:** a cliente envia a imagem ou aprovamos uma criada pela produtora? Combinar com Q-006 (logotipo).
- **Quem responde:** Sr. Rafael, com a cliente.
- **Bloqueia:** nada agora (acabamento da T-006 e T-029).

### Q-012 · Corpo do e-mail E7 (Gabriela: encontro agendado pelo aluno) (T-010, 20/11/2026)
- **Contexto:** `emails.md` só traz o assunto do E7. Foi escrito um corpo mínimo, com os dados do encontro (aluno, tema, data, horário, "Encontro n de N") e o botão "Abrir na agenda do painel". Nada além disso foi inventado.
- **Pergunta:** a Gabriela quer mais algo (telefone do aluno, link do Zoom)? **Quem responde:** Sr. Rafael, com a Gabriela. **Bloqueia:** nada.

### Q-013 · Encontro sem link do Zoom (T-010, 20/11/2026)
- **Contexto:** `encontros.link_reuniao` pode estar vazio e `configuracoes.zoom_link_padrao` também. Os e-mails E5, E6 e E8 passam a dizer "Link do Zoom: ainda não informado. Fale com a Gabriela pelo WhatsApp: (link)", e o `.ics` sai sem local.
- **Pergunta:** esse texto serve, ou a agenda deve exigir o link antes de confirmar? **Quem responde:** Sr. Rafael, com a Gabriela. **Bloqueia:** nada.

### Q-014 · Domínio de envio e DMARC para o Resend (T-010, 20/11/2026)
- **Contexto:** os modelos usam o remetente `GESCOMP Ensina <ensina@gescompnegocios.com.br>` (variável `EMAIL_FROM`). Com o DMARC `p=reject` atual (ver Q-005), um envio mal configurado é recusado. Nenhum e-mail real foi enviado nesta tarefa.
- **Pergunta:** é a Q-005; fica como lembrete para a T-034 (subdomínio de envio ou raiz, DMARC brando nos testes). **Quem responde:** Sr. Rafael. **Bloqueia:** T-034.

### Q-015 · Capa do vídeo com o rosto da Gabriela no repositório público (T-006, 20/11/2026)
- **Contexto:** a capa `ensina/public/img/video-capa.webp` é um quadro do vídeo de apresentação. O repositório é público (o pedido manteve o .mp4 fora dele). O quadro já aparece em público no vídeo e nas redes, mas passa a ser uma imagem dela no Git.
- **Pergunta:** a Gabriela autoriza usar esse quadro como capa? Se preferir, ela envia uma foto própria para trocar.
- **Quem responde:** Sr. Rafael, com a Gabriela. **Bloqueia:** o commit de `ensina/public/img/`.

### Q-016 · Foto da Gabriela e transcrição do vídeo (T-006, 20/11/2026)
- **Contexto:** a seção "Quem está à frente" usa só tipografia, por falta de foto aprovada (a foto `gabriela-retrato.webp` citada no site contábil não existe na pasta de imagens). O vídeo tem legendas na imagem, mas não há transcrição em texto; a página mostra só um resumo curto, sem inventar falas.
- **Pergunta:** a cliente envia uma foto para a página? Quando sair o vídeo final (P10), ela envia a fala em texto para virar transcrição?
- **Quem responde:** Sr. Rafael, com a cliente. **Bloqueia:** nada agora (acabamento e acessibilidade do vídeo, T-022 e T-028).

### Q-017 · Textos novos da página inicial pedem aprovação (T-006, 20/11/2026)
- **Contexto:** além dos textos do pacote, a página tem frases curtas escritas a partir dele: os quatro pontos da proposta ("Um encontro só seu, com a Gabriela"; "Cada encontro tem 1h30"; "Não é videoaula pronta"; "Você recebe depois do encontro e fica com ele"), o valor por encontro (R$ 150, R$ 135 e R$ 125, só a divisão do preço), a frase "Não há mensalidade" na pergunta do pagamento e a pergunta "Posso remarcar ou cancelar um encontro?" (resposta: "A definir com a GESCOMP", P2). O texto da Gabriela foi reduzido (os 12 anos viraram um dado à parte).
- **Pergunta:** a Gabriela aprova esses textos e o "R$ por encontro"?
- **Quem responde:** Gabriela (via Sr. Rafael). **Bloqueia:** rodar anúncios.

### Q-T09-1 · Destino depois de redefinir a senha e aviso de acesso desativado (T-009, 20/11/2026)
- **Contexto:** depois de criar a nova senha pelo link, a pessoa entra direto na própria área (padrão do Supabase). O aviso do aluno desativado é "Seu acesso está desativado." e "Fale com a GESCOMP.", sem telefone nem botão, porque o WhatsApp das mentorias ainda vem das configurações (banco, ainda não ligado).
- **Pergunta:** prefere que, após redefinir, a pessoa caia em `/entrar` para confirmar a nova senha? O aviso de desativado deve levar ao WhatsApp das mentorias quando ele estiver disponível?
- **Quem responde:** Sr. Rafael, com a Gabriela. **Bloqueia:** nada (acabamento).

### Q-018 · Perguntas, opções e pontuação do funil (T-007, 21/11/2026)
- **Contexto:** `funil-de-perguntas.md` é um "modelo para a Gabriela aprovar" (P1). Foi implementado como está, em `ensina/src/config/funil.ts` (cópia da regra no servidor). A frase do perfil na mensagem do WhatsApp ("Sou recém-formado(a).", "Meu perfil: outro.") foi montada por nós a partir das opções.
- **Pergunta:** a Gabriela aprova as 7 perguntas, os pontos (quando 40/25/0, investimento 40/20/0, dificuldade com 30 caracteres ou mais +20) e a regra de qualificação? Ela quer o "a partir de R$ 150" na pergunta 6 (está no arquivo do pacote)? Quer ajustar as frases do perfil?
- **Quem responde:** Gabriela (via Sr. Rafael). **Bloqueia:** anúncios; nada na entrega técnica.

### Q-019 · Tabela de envios para o limite por IP (T-007, 21/11/2026)
- **Contexto:** o SQL não tem onde registrar cada envio. O limite de 5 por hora usa `leads.ip_hash`, e reenvios do mesmo WhatsApp (que atualizam uma ficha só) contam como 1.
- **Pergunta:** vale acrescentar na T-034 uma tabela `funil_envios (ip_hash, criado_em)` com RLS, limpa por Cron? **Quem responde:** Sr. Rafael. **Bloqueia:** nada (o risco é só de spam repetido do mesmo número).

### Q-020 · O `nao_qualificado` que volta a responder (T-007, 21/11/2026)
- **Contexto:** o pacote manda atualizar só fichas `novo`, `em_conversa` e `convite_enviado`. Quem foi `nao_qualificado` e responde de novo (agora qualificado) gera **outra ficha**, com outro código, e a antiga continua na lista.
- **Pergunta:** a Gabriela prefere que a ficha `nao_qualificado` também seja atualizada e vire `novo`? **Quem responde:** Sr. Rafael, com a Gabriela. **Bloqueia:** nada.

### Q-021 · Transições de status só no navegador e anotações misturadas com o aviso de reenvio (T-011, 21/11/2026)
- **Contexto:** (1) as regras de quem muda cada status (`novo` só para qualificado, `convite_enviado` e `cadastrado` só do sistema) estão no navegador; a RLS deixa o admin gravar qualquer um dos seis valores. (2) O funil acrescenta uma linha em `leads.observacoes` quando a mesma pessoa responde de novo (D-021), e a Gabriela escreve as anotações no mesmo campo; as duas coisas aparecem juntas no texto editável.
- **Pergunta:** vale um gatilho no banco que recuse as transições proibidas (T-034/T-003)? As anotações da Gabriela devem ir para uma coluna própria (por exemplo `anotacoes`), separada do histórico do sistema?
- **Quem responde:** Sr. Rafael. **Bloqueia:** nada (o painel funciona como está; o risco é só de alguém com acesso de admin forçar um status).

### Q-022 · Gerar o link em uma única transação (T-012, 25/11/2026)
- **Contexto:** `convite-gerar` faz três chamadas separadas ao banco (cancelar os links anteriores, criar o convite, mudar a ficha para `convite_enviado`), sem transação. O código compensa a falha da última etapa (cancela o convite recém-criado), mas, se a função cair entre a primeira e a segunda, o link antigo já foi cancelado e o novo não existe; a Gabriela só precisa gerar de novo.
- **Pergunta:** vale trocar por uma função SQL (`rpc`) que faça as três etapas de uma vez, na T-034/T-003? **Quem responde:** Sr. Rafael. **Bloqueia:** nada.

### Q-023 · Limite de tentativas do `convite-validar` compartilhado e durável (T-012, 25/11/2026)
- **Contexto:** o limite de 10 tentativas inválidas por hora (por hash do IP) fica na memória de cada instância da função e some quando ela é reciclada. O token tem 256 bits, então adivinhar é inviável; o limite só freia abuso barato.
- **Pergunta:** vale uma tabela de tentativas (com RLS e limpeza por Cron), junto com a de Q-019 (`funil_envios`)? **Quem responde:** Sr. Rafael. **Bloqueia:** nada.

### Q-024 · Valores dos formatos: a página pública e o link de cadastro passam a usar os valores editados? (T-014, 25/11/2026)
- **Contexto:** `telas.md` diz que os valores dos formatos ficam em Configurações e são "exibidos na página". Hoje a Gabriela edita `formatos.valor` no painel, mas a página inicial e o formulário do link de cadastro ainda usam os valores do encarte (R$ 150, 270 e 500) escritos em `config/pagina-inicial.ts`. Mudar o valor no painel não muda nenhum dos dois.
- **Pergunta:** a Gabriela quer que a página pública (e o valor que já vem preenchido no link de cadastro) sigam o que ela digita em Configurações? Se sim, a T-034 liga os dois à tabela `formatos` (leitura pública já permitida pela RLS). **Quem responde:** Sr. Rafael, com a Gabriela. **Bloqueia:** nada agora.

### Q-025 · O WhatsApp das mentorias vale também para o botão da página pública e o e-mail E3? (T-014, 25/11/2026)
- **Atualização do Adendo 01 (T-038): os botões públicos de contratação e de dúvidas exigem um WhatsApp de mentorias dedicado. Se o número estiver vazio ou inválido, os botões ficam ocultos. O trecho abaixo registra o comportamento anterior.**
- **Contexto:** o número vem de `whatsapp_mentorias` e, se vazio, do escritório (`5579988771430`, do SQL do pacote). O número do escritório já é público no site contábil; foi mantido como padrão. A mensagem inicial do WhatsApp continua a de cada tela.
- **Pergunta:** ao preencher o WhatsApp das mentorias com o número pessoal da Gabriela, ele deve aparecer também no rodapé e em textos fixos da página pública (hoje só aparece nos botões e e-mails)? **Quem responde:** Sr. Rafael, com a Gabriela. **Bloqueia:** nada.


### Q-026 · Aplicação prática nos temas complementares (T-039, 27/11/2026)

O campo `na_pratica` já tem texto para os seis módulos principais no catálogo do pacote. A página agora exibe os seis textos e mantém as observações sobre Departamento Pessoal e Escrituração contábil.

A Gabriela pode enviar uma frase curta de aplicação prática para cada tema complementar. Os seis temas com `na_pratica` vazio no catálogo inicial são Atendimento ao cliente, Honorários contábeis, Regularização de empresas, Obrigações acessórias, Rotina de escritório e IRPF na prática. Até receber os textos, a página usa as descrições existentes.
