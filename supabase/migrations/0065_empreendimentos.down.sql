-- Reverte 0065_empreendimentos.sql. ATENÇÃO: apaga a tabela e todos os estudos.
begin;
drop table if exists public.empreendimentos;
drop function if exists public.tg_empreendimentos_carimbo();
drop function if exists public.is_admin_tyron();
commit;
