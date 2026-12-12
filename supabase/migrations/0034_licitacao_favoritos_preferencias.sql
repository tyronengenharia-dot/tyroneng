-- 2.052 · Favoritos e filtros da Central salvos por usuário.
-- Cada pessoa da gestão vê e altera apenas os próprios registros.
-- A chave do favorito é a chave do catálogo (licitacao_oportunidades.chave);
-- não há chave estrangeira porque um certame pode mudar de chave ao ganhar
-- controle PNCP, e o favorito não deve sumir por isso.
begin;

create table public.licitacao_favoritos (
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null check (length(btrim(chave)) between 1 and 200),
  criado_em timestamptz not null default now(),
  origem text not null default 'sistema' check (origem in ('sistema','navegador')),
  primary key (usuario_id, chave)
);

create table public.licitacao_preferencias (
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contexto text not null check (contexto ~ '^[a-z0-9_]{1,60}$'),
  valor jsonb not null check (jsonb_typeof(valor) = 'object' and pg_column_size(valor) <= 16384),
  atualizada timestamptz not null default now(),
  primary key (usuario_id, contexto)
);

alter table public.licitacao_favoritos enable row level security;
alter table public.licitacao_preferencias enable row level security;
revoke all on public.licitacao_favoritos, public.licitacao_preferencias from public, anon, authenticated;
grant select, insert, delete on public.licitacao_favoritos to authenticated;
grant select, insert, update, delete on public.licitacao_preferencias to authenticated;
grant select on public.licitacao_favoritos, public.licitacao_preferencias to service_role;

create policy proprios_gestao on public.licitacao_favoritos for all to authenticated
using (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')))
with check (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));

create policy proprios_gestao on public.licitacao_preferencias for all to authenticated
using (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')))
with check (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));
commit;
