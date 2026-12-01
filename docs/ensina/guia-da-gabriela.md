# Guia da Gabriela · GESCOMP Ensina

28/11/2026 · Guia para o ambiente de teste

## Entrar e ver o que precisa de atenção

1. Abra o GESCOMP Ensina e selecione **Área do aluno**. A mesma tela de entrada encaminha a administradora para o painel.
2. Entre com o e-mail e a senha da sua conta administrativa. Se precisar redefinir a senha, selecione **Esqueci a senha** na tela de entrada.
3. Em **Resumo**, selecione um indicador para abrir a lista correspondente. Em **Últimos interessados**, selecione o nome para abrir a ficha.

![Resumo do painel com indicadores e listas de encontros e interessados](imagens-guia/resumo.png)

## Encontrar a pessoa e enviar o convite

![Exemplo do formulário para gerar um link de cadastro](imagens-guia/convite.png)

1. Abra **Interessados**, procure a pessoa pelo nome, WhatsApp, e-mail ou código e abra a ficha.
2. Selecione **Gerar link de cadastro** e confira tema, quantidade de encontros, pagamento e prazo.
3. Gere o convite. Copie o link ou abra a mensagem pronta no WhatsApp da própria ficha. Antes de enviar, confira o destinatário.
4. O convite é individual. Se alguém informar que o link expirou ou foi usado, confirme a situação da ficha antes de emitir outro.

## Criar ou alterar um encontro

1. Abra **Agenda**. No computador, use as visões mês, semana, dia ou lista. No celular, a agenda começa em lista.
2. Para agendar, selecione **Novo horário**, escolha **Encontro**, a contratação e a data. No computador, também é possível arrastar um aluno da lista de espera para a agenda.
3. Para remarcar, selecione o encontro e preencha **Remarcar para**. No computador, também é possível arrastar ou redimensionar o evento. Revise a mudança, escolha se o aluno deve receber o aviso e confirme.
4. No próprio encontro, salve o link do Zoom ou marque **Realizado**, **Faltou** ou **Cancelar**. Confira a nova situação antes de sair.

![Agenda do painel com encontro fictício e o menu lateral](imagens-guia/agenda.png)

## Enviar um material

![Exemplo do formulário de materiais com contratação, título e seletor de arquivo](imagens-guia/materiais.png)

1. Abra um encontro na agenda ou abra a ficha em **Alunos**.
2. Na área **Materiais**, confira a contratação e o encontro, informe o título e selecione ou arraste o arquivo. O limite é de 20 MiB por arquivo.
3. Mantenha **Avisar o aluno por e-mail** marcado se quiser solicitar o aviso. Selecione **Enviar material**. Acompanhe o progresso e espere a confirmação.
4. O aluno encontra o arquivo em **Materiais** na área dele. Se a confirmação indicar falha no aviso, confira o arquivo antes de repetir o envio.

## Definir seus horários e as informações da mentoria

![Exemplo dos horários da semana e da prévia de horários livres](imagens-guia/disponibilidade.png)

- Em **Disponibilidade**, mantenha os períodos de atendimento atualizados. Use os bloqueios para folgas, feriados e compromissos pontuais.
- Em **Configurações**, confira a duração e o intervalo entre encontros, o WhatsApp de atendimento e o link padrão do Zoom.
- Em **Valores dos formatos**, ajuste o preço total de cada formato e escolha **Salvar valores**. Na prévia, abra a página pública e confira o valor total e o valor por encontro.
- Use **Meus dados** para administrar sua conta e **Sair** quando terminar em um computador compartilhado.

## Registrar nova contratação

Na ficha do aluno, escolha **Nova contratação** e preencha os dados. Marque **Avisar o aluno por e-mail** somente quando quiser solicitar o aviso. A contratação fica registrada e disponível para agendamento mesmo se o aviso falhar. Confira o estado na ficha antes de tentar registrar outra vez.

## Reenviar boas-vindas

Abra **Alunos**, selecione a ficha ativa e escolha **Reenviar boas-vindas**. O aviso de envio aceito confirma que a solicitação chegou ao serviço de e-mail. Se a pessoa não localizar a mensagem, confira o endereço da ficha e peça que ela verifique o spam antes de enviar de novo.

## Se o serviço ficar indisponível

Projetos do Supabase no plano gratuito podem ser pausados por inatividade. Se o painel indicar que o projeto está pausado, solicite a reativação ao responsável pela infraestrutura antes de repetir cadastros, agendamentos ou envios. Verifique se alterações recentes aparecem no painel antes de tentar de novo.

As imagens usam dados fictícios. O teste de entrega de e-mails e a publicação fazem parte da validação de liberação.


### Atualizar vídeos e contato

1. Em **Configurações**, use **Vídeos** para cadastrar o vídeo de apresentação e o vídeo geral do questionário. Use um arquivo MP4 ou WebM em HTTPS no mesmo domínio do Ensina.
2. Em **Vídeos por tema**, localize o tema e salve o endereço dele. Deixe o campo vazio e salve para usar o vídeo geral. Durante o questionário, a pessoa pode seguir com **Continuar**.
3. Em **WhatsApp das mentorias**, salve o número dedicado. Confira na prévia que os botões de contratação e de dúvidas aparecem com mensagens diferentes.

### Conferir os dados da empresa

1. Em **Configurações → Dados da empresa**, use o nome público, a razão social e o CNPJ da Connect Hub confirmados pela responsável. Se faltarem dados, deixe-os pendentes. Não salve dados de exemplo no ambiente oficial.
2. Selecione **Salvar dados da empresa**. Com a identificação completa, confira a mesma razão social e o mesmo CNPJ no rodapé e na seção **Quem é a responsável pelos dados**, em **Privacidade**. Com os campos incompletos, o rodapé mantém a marca e a Privacidade informa que a identificação está pendente.
3. A conferência do rodapé de uma mensagem entregue fica para a prévia autorizada, depois da configuração do e-mail. A aprovação das minutas de Privacidade e Regras continua separada dessa conferência.


## Conferir antes de liberar o Adendo 01

| Item | Situação | O que conferir na prévia |
| --- | --- | --- |
| Identificação da Connect Hub | Validação local com dados fictícios concluída; dados oficiais e revisão jurídica pendentes | Depois de receber e confirmar os três dados, conferir configuração, rodapé, Privacidade e rodapé do e-mail de teste. |
| Logo do Ensina | Referência recebida | Aprovar a arte final e conferir sua leitura no desktop e no celular. |
| Abertura do site | Composição aprovada. Revisão local pronta para futura publicação | Na conferência de liberação, verificar os caminhos para Contabilidade e Ensina e a animação do Rio Sergipe. |
| WhatsApp de mentorias | Regras de exibição testadas localmente | Salvar o número dedicado e testar contratação e dúvidas. Conferir que as mensagens são diferentes e que os botões ficam ocultos quando o campo está vazio. |
| Vídeos | MP4 provisório verificado localmente. Vídeos finais a confirmar | Conferir vídeo de apresentação, vídeo geral do funil e vídeos dos temas. Testar o avanço sem vídeo e o carregamento após clicar em reproduzir. |
| Supabase e e-mails | Banco de homologação em São Paulo. Restrição da agenda verificada no banco; funções hospedadas e e-mail pendentes em homologação | Validar a origem do site, acesso administrativo e Resend. Testar cadastro, login, agenda, materiais e entrega em uma caixa de teste na infraestrutura vinculada. |

Para retomar a T-040, registre o ambiente e a revisão da prévia que foi testada, o resultado de cada item e as pendências com a pessoa responsável. Guarde a evidência e o aceite com a lista de liberação. A conclusão dos testes locais e deste guia não autoriza publicação: a prévia e o aceite precisam estar verificados antes da T-022.

## Validação técnica antes da entrega

- **Acesso:** use duas contas fictícias somente na homologação. Abra o painel sem sessão e confirme o redirecionamento para Entrar; depois confira que a conta de aluno não consegue abrir o painel administrativo, mesmo digitando o endereço direto. Ative e verifique o segundo fator da conta administrativa antes da liberação.
- **Agenda e materiais:** com uma conta de teste, faça uma reserva e confira o mesmo horário no painel. Envie um PDF fictício para essa conta e confirme o download. Uma segunda conta de aluno não deve ver nem baixar esse material.
- **E-mail:** com SMTP e o modelo de recuperação configurados na homologação, solicite a redefinição somente para uma caixa de teste autorizada. Confira que o link abre a prévia privada, troque a senha dessa conta fictícia e entre novamente. Não registre o link, a senha nem códigos na evidência.
- **Aceite:** anote a revisão testada, as etapas aprovadas e os itens pendentes. O site oficial permanece sem alteração até uma autorização separada de publicação.
