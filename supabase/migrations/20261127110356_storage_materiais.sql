-- =====================================================================
-- GESCOMP Ensina — bucket privado de materiais + policies do Storage
-- Caminho dos arquivos: contratacoes/<contratacao_id>/<uuid>-<nome>
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materiais', 'materiais', false, 20971520, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png','image/jpeg','application/zip'])
on conflict (id) do nothing;

-- Admin: tudo no bucket
create policy materiais_admin_all on storage.objects for all to authenticated
  using (bucket_id = 'materiais' and public.is_admin())
  with check (bucket_id = 'materiais' and public.is_admin());

-- Aluno: só lê arquivos das próprias contratações (para gerar URL assinada)
create policy materiais_aluno_le on storage.objects for select to authenticated
  using (
    bucket_id = 'materiais'
    and public.aluno_ativo()
    and exists (
      select 1 from public.contratacoes c
      where c.aluno_id = auth.uid()
        and c.id::text = split_part(storage.objects.name, '/', 2)
    )
  );
