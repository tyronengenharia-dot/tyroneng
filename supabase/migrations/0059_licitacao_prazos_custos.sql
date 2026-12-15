-- 2.072 · Prazos internos e custos de participação de cada licitação de Minhas licitações.
-- Prazos internos são tarefas (0054) com uma marca: no máximo uma de cada por licitação; a marca não muda.
-- Assim herdam responsável, conclusão, Painel, Kanban e Calendário.
-- Custos: o que a Tyron gasta para participar (documentos, viagem, plataforma, serviços) e as garantias de
-- proposta, que voltam (data da devolução). A equipe vê e lança; quem lançou ou um admin corrige e apaga.
-- Pode ser rodado de novo.
begin;

-- Prazos internos.
alter table public.licitacao_tarefas add column if not exists marco text;
alter table public.licitacao_tarefas drop constraint if exists licitacao_tarefas_marco;
alter table public.licitacao_tarefas add constraint licitacao_tarefas_marco
  check (marco is null or marco in ('esclarecimento', 'decisao', 'documentacao', 'orcamento', 'revisao'));
create unique index if not exists licitacao_tarefas_marco_unico on public.licitacao_tarefas (licitacao_id, marco) where marco is not null;
comment on column public.licitacao_tarefas.marco is '2.072 · Prazo interno padrão (esclarecimento, decisão, documentação, orçamento, revisão); fixo depois de criado.';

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
  new.marco := old.marco;
  if new.concluida_em is null then
    new.concluida_por := null;
  elsif old.concluida_em is null then
    new.concluida_em := now(); new.concluida_por := auth.uid();
  else
    new.concluida_em := old.concluida_em; new.concluida_por := old.concluida_por;
  end if;
  return new;
end $$;

-- Custos.
do $$
declare tipo text := (select format_type(a.atttypid, a.atttypmod) from pg_attribute a
  where a.attrelid = 'public.licitacoes'::regclass and a.attname = 'id');
begin
  execute format('create table if not exists public.licitacao_custos (
    id bigint generated always as identity primary key,
    licitacao_id %s not null references public.licitacoes(id) on delete cascade,
    categoria text not null check (categoria in (''garantia'', ''documentos'', ''viagem'', ''plataforma'', ''servicos'', ''outros'')),
    descricao text not null check (char_length(btrim(descricao)) between 1 and 300),
    valor numeric(15,2) not null check (valor > 0),
    data date not null default ((now() at time zone ''America/Sao_Paulo'')::date),
    devolvida_em date,
    criado_por uuid not null default auth.uid(),
    criado_em timestamptz not null default now(),
    editado_em timestamptz,
    constraint licitacao_custos_devolucao check (devolvida_em is null or (categoria = ''garantia'' and devolvida_em >= data)))', tipo);
end $$;
create index if not exists licitacao_custos_licitacao on public.licitacao_custos (licitacao_id, data desc);
create index if not exists licitacao_custos_data on public.licitacao_custos (data);
comment on table public.licitacao_custos is '2.072 · Custos de participação e garantias de proposta de Minhas licitações.';

create or replace function public.licitacao_custos_ajustar()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.descricao := btrim(new.descricao);
  if tg_op = 'INSERT' then
    new.editado_em := null;
    return new;
  end if;
  new.licitacao_id := old.licitacao_id;
  new.criado_por := old.criado_por;
  new.criado_em := old.criado_em;
  if (new.categoria, new.descricao, new.valor, new.data, new.devolvida_em) is distinct from
     (old.categoria, old.descricao, old.valor, old.data, old.devolvida_em) then
    new.editado_em := now();
  else
    new.editado_em := old.editado_em;
  end if;
  return new;
end $$;
drop trigger if exists ajustar on public.licitacao_custos;
create trigger ajustar before insert or update on public.licitacao_custos
  for each row execute function public.licitacao_custos_ajustar();

alter table public.licitacao_custos enable row level security;
revoke all on public.licitacao_custos from public, anon, authenticated;
grant select, insert, update, delete on public.licitacao_custos to authenticated;
grant select on public.licitacao_custos to service_role;
drop policy if exists equipe_le on public.licitacao_custos;
create policy equipe_le on public.licitacao_custos for select to authenticated using ((select public.is_staff()));
drop policy if exists equipe_lanca on public.licitacao_custos;
create policy equipe_lanca on public.licitacao_custos for insert to authenticated
  with check ((select public.is_staff()) and criado_por = (select auth.uid()));
drop policy if exists autor_ou_admin_altera on public.licitacao_custos;
create policy autor_ou_admin_altera on public.licitacao_custos for update to authenticated
  using ((select public.is_staff()) and (criado_por = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')))
  with check ((select public.is_staff()));
drop policy if exists autor_ou_admin_apaga on public.licitacao_custos;
create policy autor_ou_admin_apaga on public.licitacao_custos for delete to authenticated
  using ((select public.is_staff()) and (criado_por = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')));

commit;
