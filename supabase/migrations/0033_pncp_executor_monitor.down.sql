-- Reverte 0033. Antes de aplicar, volte o código da rota /api/monitoramento-pncp
-- para a versão que grava monitoramento_pncp. Execuções PNCP do executor são
-- removidas do registro de coletas; as versões gravadas continuam no histórico.
begin;
drop function if exists public.licitacao_monitor_pncp();
delete from public.licitacao_coletas where fonte = 'PNCP';
alter table public.licitacao_coletas drop constraint licitacao_coletas_fonte_check;
alter table public.licitacao_coletas add constraint licitacao_coletas_fonte_check
  check (fonte in ('Compras.gov.br','TCE-RJ'));
comment on table public.monitoramento_pncp is null;
commit;
