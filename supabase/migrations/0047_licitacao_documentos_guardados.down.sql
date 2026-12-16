-- Reverte a 0047. Não apaga os arquivos do bucket `licitacoes` (pela tela Storage, se quiser).
begin;
drop view if exists public.licitacao_guardados_resumo;
drop function if exists public.licitacao_uso_armazenamento();
drop table if exists public.licitacao_documentos_guardados;
drop table if exists public.licitacao_guardas;
drop table if exists public.licitacao_armazenamento;
drop function if exists public.licitacao_armazenamento_alterado();
drop policy if exists licitacoes_gestao on storage.objects;
commit;
