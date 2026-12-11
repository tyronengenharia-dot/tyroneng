create table if not exists public.monitoramento_pncp (
  id boolean primary key default true check (id),
  atualizada timestamptz not null,
  oportunidades jsonb not null check (jsonb_typeof(oportunidades) = 'array')
);

alter table public.monitoramento_pncp enable row level security;
revoke all on public.monitoramento_pncp from anon, authenticated;
grant select on public.monitoramento_pncp to authenticated;
grant all on public.monitoramento_pncp to service_role;

drop policy if exists monitoramento_pncp_leitura on public.monitoramento_pncp;
create policy monitoramento_pncp_leitura on public.monitoramento_pncp
for select to authenticated
using (exists (
  select 1 from public.profiles
  where id = (select auth.uid()) and role in ('admin', 'gestor')
));

create or replace function public.salvar_coleta_pncp(p_atualizada timestamptz, p_oportunidades jsonb)
returns void language sql set search_path = '' as $$
  insert into public.monitoramento_pncp as coleta (id, atualizada, oportunidades)
  values (true, p_atualizada, p_oportunidades)
  on conflict (id) do update
    set atualizada = excluded.atualizada, oportunidades = excluded.oportunidades
    where coleta.atualizada < excluded.atualizada;
$$;

revoke execute on function public.salvar_coleta_pncp(timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.salvar_coleta_pncp(timestamptz, jsonb) to service_role;

