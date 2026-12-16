-- Reverte a 0069 (obras do site). Apaga as obras do site e o estado da publicação.
-- Não apaga o bucket site-obras nem os arquivos (apague pela tela Storage se quiser).
-- Não apaga is_admin_tyron(): é da 0065.
-- Antes de reverter, volte o código para a versão que lia src/content/cases.ts,
-- senão o build do site falha por falta da tabela.
begin;
drop policy if exists site_obras_fotos_admin on storage.objects;
drop function if exists public.site_obras_fotos_uso();
drop function if exists public.site_obras_reordenar(uuid[]);
drop function if exists public.site_registrar_publicacao();
drop table if exists public.site_obras;
drop table if exists public.site_estado;
drop function if exists public.tg_site_obras_estado();
drop function if exists public.tg_site_obras_ajustar();
drop function if exists public.site_galeria_valida(jsonb);
drop function if exists public.site_foto_valida(jsonb);
commit;
