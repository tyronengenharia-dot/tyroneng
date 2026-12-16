-- =============================================================================
-- 0028 — Storage: só a equipe logada grava, lista ou apaga (Fase 1.5.02)
-- Depende de 0027 (public.is_staff).
--
-- Antes (11/12/2026):
--   * comprovantes_anon_all: anon podia subir, trocar e APAGAR comprovantes.
--   * upload documentos / acervo_storage_insert: qualquer um podia subir arquivo.
--   * read documentos: qualquer um podia listar o bucket.
--   * acervo_storage_select/delete: só o dono da pasta (auth.uid()) — trocamos
--     por "equipe", como o resto do sistema.
--
-- O que NÃO muda aqui: os buckets continuam PÚBLICOS para leitura por URL, porque
-- o app guarda URLs públicas no banco. Torná-los privados exige trocar o código
-- para URL assinada — item 1.5.03.
--
-- Se der "must be owner of table objects": criar as mesmas policies pela tela
-- Storage > Policies do Supabase.
-- Reverter: 0028_storage_so_equipe_grava.down.sql (rodar ANTES do down da 0027).
-- =============================================================================

begin;

drop policy if exists comprovantes_anon_all on storage.objects;
drop policy if exists "upload documentos" on storage.objects;
drop policy if exists "read documentos" on storage.objects;
drop policy if exists acervo_storage_insert on storage.objects;
drop policy if exists acervo_storage_select on storage.objects;
drop policy if exists acervo_storage_delete on storage.objects;

drop policy if exists equipe_arquivos on storage.objects;
create policy equipe_arquivos on storage.objects
  for all to authenticated
  using (
    bucket_id in ('comprovantes', 'documentos', 'acervo', 'diario de obra', 'receipts')
    and (select public.is_staff())
  )
  with check (
    bucket_id in ('comprovantes', 'documentos', 'acervo', 'diario de obra', 'receipts')
    and (select public.is_staff())
  );

commit;
