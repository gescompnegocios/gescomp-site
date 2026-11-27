-- =====================================================================
-- GESCOMP Ensina · 0003 · Adendo 01 (23/11/2026)
-- Vídeos (apresentação e convencimento), dados da empresa (GESCOMP
-- Connect Hub) e retorno público de configuração ampliado.
-- Pré-requisito: 0001 e 0002 já aplicadas. Pode rodar uma única vez.
-- =====================================================================

-- 1. Configurações: vídeos e dados da empresa ---------------------------
alter table public.configuracoes
  add column video_apresentacao_url  text,
  add column video_convencimento_url text,
  add column empresa_nome            text not null default 'GESCOMP Connect Hub',
  add column empresa_razao_social    text,
  add column empresa_cnpj            text;

alter table public.configuracoes
  add constraint config_video_apresentacao_https
    check (video_apresentacao_url is null or video_apresentacao_url ~ '^https://'),
  add constraint config_video_convencimento_https
    check (video_convencimento_url is null or video_convencimento_url ~ '^https://'),
  add constraint config_empresa_cnpj_formato
    check (empresa_cnpj is null or empresa_cnpj ~ '^\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}$');

-- 2. Temas: vídeo explicativo opcional por tema ---------------------------
alter table public.temas
  add column video_url text;

alter table public.temas
  add constraint temas_video_https
    check (video_url is null or video_url ~ '^https://');

-- 3. Configuração pública ampliada -----------------------------------------
-- Continua devolvendo "whatsapp" (mentorias, com reserva no escritório).
-- Novos campos: se o número das mentorias já foi preenchido, os vídeos e
-- os dados da empresa. Nada sensível sai daqui.
create or replace function public.config_publica()
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'whatsapp',                 coalesce(nullif(c.whatsapp_mentorias, ''), c.whatsapp_escritorio),
    'whatsapp_mentorias_ok',    nullif(c.whatsapp_mentorias, '') is not null,
    'video_apresentacao_url',   c.video_apresentacao_url,
    'video_convencimento_url',  c.video_convencimento_url,
    'empresa', json_build_object(
      'nome',          c.empresa_nome,
      'razao_social',  c.empresa_razao_social,
      'cnpj',          c.empresa_cnpj
    )
  ) from public.configuracoes c where c.id = 1;
$$;

grant execute on function public.config_publica() to anon, authenticated;
