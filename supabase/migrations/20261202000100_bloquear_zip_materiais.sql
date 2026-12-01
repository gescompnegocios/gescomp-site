-- Auditoria de 01/12/2026 · decisão do Sr. Rafael: materiais não aceitam .zip puro.
-- O Storage passa a recusar o tipo no servidor (o navegador já recusa e inspeciona Office).
update storage.buckets
   set allowed_mime_types = array_remove(allowed_mime_types, 'application/zip')
 where id = 'materiais';
