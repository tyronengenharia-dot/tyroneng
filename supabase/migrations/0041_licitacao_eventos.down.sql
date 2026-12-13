-- Reverte 0041: remove os eventos de alteração e suas funções. Versões e catálogo não mudam.
begin;
drop trigger gerar_eventos on public.licitacao_versoes_fonte;
drop function public.licitacao_eventos_novas_versoes();
drop function public.licitacao_eventos_recentes(jsonb, integer, integer);
drop function public.licitacao_eventos_sem_ato(integer);
drop function public.licitacao_registrar_ato(bigint, jsonb, text);
drop function public.licitacao_gerar_eventos(jsonb);
drop function public.licitacao_comparar_versoes(jsonb, jsonb, timestamptz);
drop table public.licitacao_eventos;
commit;
