-- Reverte 0070: sem o registro, o próximo resumo volta a incluir as novas dos últimos 7 dias.
begin;
drop table if exists public.licitacao_novas_anunciadas;
commit;
