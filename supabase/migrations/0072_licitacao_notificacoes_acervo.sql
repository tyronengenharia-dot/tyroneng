-- 2.092 · O aviso de documento a vencer leva ao Acervo técnico (Documentos Gerais), fora da Central:
-- a notificação passa a aceitar também links para /admin/acervotecnico. Continua só caminho interno.
-- E o aviso de resultado vai ao resto da gestão (não a quem marcou): o robô precisa saber quem é a gestão,
-- sem ler a tabela de perfis, que é compartilhada.
begin;

alter table public.licitacao_notificacoes drop constraint if exists licitacao_notificacoes_link_check;
alter table public.licitacao_notificacoes add constraint licitacao_notificacoes_link_check
  check (link is null or (link ~ '^/admin/(licitacao|acervotecnico)(/|\?|$)' and length(link) <= 1000));

create or replace function public.licitacao_gestao()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p where p.role in ('admin', 'gestor') order by p.id
$$;
revoke all on function public.licitacao_gestao() from public, anon, authenticated;
grant execute on function public.licitacao_gestao() to service_role;

commit;
