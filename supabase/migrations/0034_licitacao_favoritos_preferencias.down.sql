-- Reverte 0034. Apaga favoritos e filtros salvos nas contas.
begin;
drop table if exists public.licitacao_preferencias;
drop table if exists public.licitacao_favoritos;
commit;
