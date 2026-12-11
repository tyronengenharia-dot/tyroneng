begin;

-- Uma versão por alteração observada. A ausência em uma consulta de propostas
-- abertas não comprova encerramento, cancelamento ou suspensão.
create table if not exists public.licitacao_versoes_fonte (
  fonte text not null,
  identificador text not null,
  observada_em timestamptz not null,
  dados jsonb not null check (jsonb_typeof(dados) = 'object'),
  primary key (fonte, identificador, observada_em)
);
alter table public.licitacao_versoes_fonte enable row level security;
revoke all on public.licitacao_versoes_fonte from anon, authenticated;
grant select on public.licitacao_versoes_fonte to authenticated;
grant select, insert on public.licitacao_versoes_fonte to service_role;
drop policy if exists leitura_equipe_licitacao on public.licitacao_versoes_fonte;
create policy leitura_equipe_licitacao on public.licitacao_versoes_fonte
for select to authenticated using (exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')
));

create or replace function public.registrar_versoes_pncp() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.licitacao_versoes_fonte (fonte, identificador, observada_em, dados)
  select 'PNCP', item->>'id', new.atualizada, item
  from jsonb_array_elements(new.oportunidades) item
  left join lateral (
    select v.dados from public.licitacao_versoes_fonte v
    where v.fonte = 'PNCP' and v.identificador = item->>'id'
    order by v.observada_em desc limit 1
  ) anterior on true
  where item->>'id' is not null and anterior.dados is distinct from item
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.registrar_versoes_pncp() from public, anon, authenticated;
grant execute on function public.registrar_versoes_pncp() to service_role;

drop trigger if exists registrar_versoes on public.monitoramento_pncp;
create trigger registrar_versoes after insert or update on public.monitoramento_pncp
for each row execute function public.registrar_versoes_pncp();

-- Inicializa o histórico a partir da coleta real disponível mantendo sua data.
update public.monitoramento_pncp set atualizada = atualizada where id;
commit;
