-- Reverte 0051: tira etapas, histórico de movimentações e a função de mover. O status antigo, que a
-- 0051 manteve de acordo com a etapa, fica como está (as descartadas ficam como perdidas).
begin;
drop function if exists public.licitacao_mover(text, text, text, text);
drop trigger if exists registrar_movimentacao on public.licitacoes;
drop trigger if exists registrar_movimentacao_etapa on public.licitacoes;
drop function if exists public.licitacoes_registrar_movimentacao();
drop table if exists public.licitacao_movimentacoes;
drop trigger if exists sincronizar_etapa on public.licitacoes;
drop function if exists public.licitacoes_sincronizar_etapa();
alter table public.licitacoes drop constraint if exists licitacoes_etapa_valida;
alter table public.licitacoes drop column if exists etapa, drop column if exists etapa_desde;
drop function if exists public.licitacao_etapa_do_status(text);
drop function if exists public.licitacao_status_da_etapa(text);
commit;
