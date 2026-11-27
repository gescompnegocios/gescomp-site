-- Executar depois das migrações em banco de teste descartável.
begin;

insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000981'),
  ('00000000-0000-4000-8000-000000000982');
insert into public.perfis(id, papel) values
  ('00000000-0000-4000-8000-000000000981', 'admin'),
  ('00000000-0000-4000-8000-000000000982', 'aluno');

update public.configuracoes set whatsapp_mentorias = null where id = 1;

set local role anon;
do $$
begin
  if (public.config_publica()->>'whatsapp_mentorias_ok')::boolean is distinct from false then
    raise exception 'WhatsApp vazio deveria desativar os botões';
  end if;
  if has_table_privilege(current_user, 'public.configuracoes', 'SELECT')
    or has_table_privilege(current_user, 'public.temas', 'UPDATE') then
    raise exception 'Acesso anônimo excessivo';
  end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000982', true);
do $$
begin
  update public.configuracoes set empresa_nome = 'Alteracao de aluno' where id = 1;
  if found then raise exception 'Aluno conseguiu editar a configuração'; end if;

  update public.temas set video_url = 'https://exemplo.test/tema.mp4' where ativo;
  if found then raise exception 'Aluno conseguiu editar um tema'; end if;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000981', true);
do $$
begin
  update public.configuracoes set
    whatsapp_mentorias = '5579999999999',
    empresa_nome = 'Empresa de teste',
    empresa_razao_social = 'Identificacao ficticia',
    empresa_cnpj = null,
    video_apresentacao_url = 'https://exemplo.test/a.mp4',
    video_convencimento_url = 'https://exemplo.test/geral.webm'
    where id = 1;
  if not found then raise exception 'Admin não conseguiu salvar a configuração'; end if;

  update public.temas set video_url = 'https://exemplo.test/tema.mp4'
    where slug = (select slug from public.temas where ativo order by slug limit 1);
  if not found then raise exception 'Admin não conseguiu salvar o vídeo do tema'; end if;

  begin
    update public.configuracoes set empresa_cnpj = '123' where id = 1;
    raise exception 'Banco aceitou CNPJ em formato invalido';
  exception when check_violation then
    null;
  end;

  begin
    update public.configuracoes set video_convencimento_url = 'http://exemplo.test/geral.mp4' where id = 1;
    raise exception 'Banco aceitou URL de vídeo com HTTP';
  exception when check_violation then
    null;
  end;
end $$;
reset role;

set local role anon;
do $$
declare
  dados json := public.config_publica();
begin
  if (dados->>'whatsapp_mentorias_ok')::boolean is distinct from true
    or dados->>'video_apresentacao_url' is distinct from 'https://exemplo.test/a.mp4'
    or dados->>'video_convencimento_url' is distinct from 'https://exemplo.test/geral.webm'
    or dados->'empresa'->>'nome' is distinct from 'Empresa de teste'
    or dados->'empresa'->>'razao_social' is distinct from 'Identificacao ficticia'
    or (dados->'empresa'->'cnpj')::jsonb is distinct from 'null'::jsonb then
    raise exception 'Contrato da configuração pública divergente';
  end if;
  if not exists (select from public.temas where video_url = 'https://exemplo.test/tema.mp4') then
    raise exception 'Vídeo do tema ativo indisponível para visitante';
  end if;
end $$;
reset role;

rollback;
