-- Reverte a 0072: os avisos que apontam para o Acervo técnico ficam sem link.
begin;

drop function if exists public.licitacao_gestao();

alter table public.licitacao_notificacoes drop constraint if exists licitacao_notificacoes_link_check;
update public.licitacao_notificacoes set link = null where link !~ '^/admin/licitacao(/|\?|$)';
alter table public.licitacao_notificacoes add constraint licitacao_notificacoes_link_check
  check (link is null or (link ~ '^/admin/licitacao(/|\?|$)' and length(link) <= 1000));

commit;
