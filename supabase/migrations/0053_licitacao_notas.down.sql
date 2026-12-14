-- Desfaz a 0053 (notas e decisões de Minhas licitações). Apaga as notas gravadas.
begin;
drop function if exists public.licitacao_autores(uuid[]);
drop table if exists public.licitacao_notas;
drop function if exists public.licitacao_notas_preservar();
drop function if exists public.licitacao_notas_limpar();
commit;
