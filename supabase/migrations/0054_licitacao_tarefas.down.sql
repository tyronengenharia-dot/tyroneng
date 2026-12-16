-- Desfaz a 0054 (tarefas de Minhas licitações). Apaga as tarefas gravadas.
begin;
drop function if exists public.licitacao_equipe();
drop table if exists public.licitacao_tarefas;
drop function if exists public.licitacao_tarefas_ajustar();
drop function if exists public.licitacao_eh_da_equipe(uuid);
commit;
