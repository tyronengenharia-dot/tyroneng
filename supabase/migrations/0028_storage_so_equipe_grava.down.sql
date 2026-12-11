-- REVERSÃO da 0028 — recria as policies de storage de 11/12/2026.
-- Rodar ANTES do down da 0027 (esta policy usa public.is_staff).
-- Observação: o levantamento não mostrou o WITH CHECK das policies de INSERT
-- ("upload documentos" e acervo_storage_insert); recriadas aqui limitadas ao
-- próprio bucket, que é o mínimo que o app precisa.

begin;

drop policy if exists equipe_arquivos on storage.objects;

create policy comprovantes_anon_all on storage.objects
  for all to anon, authenticated
  using (bucket_id = 'comprovantes')
  with check (bucket_id = 'comprovantes');

create policy "read documentos" on storage.objects
  for select to public
  using (true);

create policy "upload documentos" on storage.objects
  for insert to public
  with check (bucket_id = 'documentos');

create policy acervo_storage_select on storage.objects
  for select to public
  using (bucket_id = 'acervo' and (auth.uid())::text = (storage.foldername(name))[1]);

create policy acervo_storage_insert on storage.objects
  for insert to public
  with check (bucket_id = 'acervo');

create policy acervo_storage_delete on storage.objects
  for delete to public
  using (bucket_id = 'acervo' and (auth.uid())::text = (storage.foldername(name))[1]);

commit;
