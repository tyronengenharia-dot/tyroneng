-- 2.067 · Tarefas de cada licitação de Minhas licitações, com responsável da equipe e vencimento.
-- Equipe vê, cria, edita e conclui; quem criou ou um admin apaga. Quem criou, quando e a licitação não
-- mudam; concluir grava quem concluiu e quando (pelo banco). Lista da equipe para escolher o responsável.
-- Pode ser rodado de novo.
begin;

do $$
declare tipo text := (select format_type(a.atttypid, a.atttypmod) from pg_attribute a
  where a.attrelid = 'public.licitacoes'::regclass and a.attname = 'id');
begin
  execute format('create table if not exists public.licitacao_tarefas (
    id bigint generated always as identity primary key,
    licitacao_id %s not null references public.licitacoes(id) on delete cascade,
    titulo text not null check (char_length(btrim(titulo)) between 1 and 300),
    responsavel uuid,
    vence_em date,
    concluida_em timestamptz,
    concluida_por uuid,
    criada_por uuid not null default auth.uid(),
    criada_em timestamptz not null default now())', tipo);
end $$;
create index if not exists licitacao_tarefas_licitacao on public.licitacao_tarefas (licitacao_id, concluida_em nulls first, vence_em);
create index if not exists licitacao_tarefas_abertas_responsavel on public.licitacao_tarefas (responsavel, vence_em) where concluida_em is null;
comment on table public.licitacao_tarefas is '2.067 · Tarefas de Minhas licitações, com responsável, vencimento e conclusão.';

-- Responsável só da equipe (admin, gestor, funcionário).
create or replace function public.licitacao_eh_da_equipe(p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_usuario and p.role in ('admin', 'gestor', 'funcionario'))
$$;
revoke all on function public.licitacao_eh_da_equipe(uuid) from public, anon;
grant execute on function public.licitacao_eh_da_equipe(uuid) to authenticated;

create or replace function public.licitacao_tarefas_ajustar()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.titulo := btrim(new.titulo);
  if new.responsavel is not null and not public.licitacao_eh_da_equipe(new.responsavel) then
    raise exception 'O responsável precisa ser alguém da equipe.' using errcode = '23514', constraint = 'licitacao_tarefas_responsavel_equipe';
  end if;
  if tg_op = 'INSERT' then
    new.concluida_em := null; new.concluida_por := null;
    return new;
  end if;
  new.licitacao_id := old.licitacao_id;
  new.criada_por := old.criada_por;
  new.criada_em := old.criada_em;
  if new.concluida_em is null then
    new.concluida_por := null;
  elsif old.concluida_em is null then
    new.concluida_em := now(); new.concluida_por := auth.uid();
  else
    new.concluida_em := old.concluida_em; new.concluida_por := old.concluida_por;
  end if;
  return new;
end $$;
drop trigger if exists ajustar on public.licitacao_tarefas;
create trigger ajustar before insert or update on public.licitacao_tarefas
  for each row execute function public.licitacao_tarefas_ajustar();

alter table public.licitacao_tarefas enable row level security;
revoke all on public.licitacao_tarefas from public, anon, authenticated;
grant select, insert, update, delete on public.licitacao_tarefas to authenticated;
grant select on public.licitacao_tarefas to service_role;
drop policy if exists equipe_le on public.licitacao_tarefas;
create policy equipe_le on public.licitacao_tarefas for select to authenticated using ((select public.is_staff()));
drop policy if exists equipe_cria on public.licitacao_tarefas;
create policy equipe_cria on public.licitacao_tarefas for insert to authenticated
  with check ((select public.is_staff()) and criada_por = (select auth.uid()));
drop policy if exists equipe_altera on public.licitacao_tarefas;
create policy equipe_altera on public.licitacao_tarefas for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists criador_ou_admin_apaga on public.licitacao_tarefas;
create policy criador_ou_admin_apaga on public.licitacao_tarefas for delete to authenticated
  using ((select public.is_staff()) and (criada_por = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')));

-- Equipe para escolher o responsável: mesmo nome de licitacao_autores (0053). Só para a equipe.
create or replace function public.licitacao_equipe()
returns table (usuario uuid, nome text, papel text) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then return; end if;
  return query
    select p.id, coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), nullif(btrim(u.raw_user_meta_data->>'name'), ''),
      nullif(btrim(u.raw_user_meta_data->>'nome'), ''), split_part(u.email::text, '@', 1)), p.role::text
    from public.profiles p join auth.users u on u.id = p.id
    where p.role in ('admin', 'gestor', 'funcionario')
    order by 2;
end $$;
revoke all on function public.licitacao_equipe() from public, anon;
grant execute on function public.licitacao_equipe() to authenticated;

commit;
