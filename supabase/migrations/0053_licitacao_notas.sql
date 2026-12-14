-- 2.066, 2.071 · Notas e decisões internas de cada licitação de Minhas licitações, com autoria, e nomes de
-- quem escreveu ou moveu (histórico da 0051). Equipe lê e escreve; só o autor edita a própria nota; o autor
-- ou um admin apaga. Autor, licitação e data de criação não mudam depois de gravados. Pode ser rodado de novo.
begin;

do $$
declare tipo text := (select format_type(a.atttypid, a.atttypmod) from pg_attribute a
  where a.attrelid = 'public.licitacoes'::regclass and a.attname = 'id');
begin
  execute format('create table if not exists public.licitacao_notas (
    id bigint generated always as identity primary key,
    licitacao_id %s not null references public.licitacoes(id) on delete cascade,
    tipo text not null default ''nota'' check (tipo in (''nota'', ''decisao'')),
    texto text not null check (char_length(btrim(texto)) between 1 and 4000),
    autor uuid not null default auth.uid(),
    criada_em timestamptz not null default now(),
    editada_em timestamptz)', tipo);
end $$;
create index if not exists licitacao_notas_licitacao on public.licitacao_notas (licitacao_id, criada_em desc);
comment on table public.licitacao_notas is '2.066 · Notas e decisões internas de Minhas licitações, com autor e hora.';

-- Autor, licitação e criação ficam como gravados; mudar o texto ou o tipo marca a edição.
create or replace function public.licitacao_notas_preservar()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.licitacao_id := old.licitacao_id;
  new.autor := old.autor;
  new.criada_em := old.criada_em;
  new.texto := btrim(new.texto);
  if new.texto is distinct from old.texto or new.tipo is distinct from old.tipo then new.editada_em := now();
  else new.editada_em := old.editada_em; end if;
  return new;
end $$;
drop trigger if exists preservar on public.licitacao_notas;
create trigger preservar before update on public.licitacao_notas
  for each row execute function public.licitacao_notas_preservar();

create or replace function public.licitacao_notas_limpar()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.texto := btrim(new.texto);
  new.editada_em := null;
  return new;
end $$;
drop trigger if exists limpar on public.licitacao_notas;
create trigger limpar before insert on public.licitacao_notas
  for each row execute function public.licitacao_notas_limpar();

alter table public.licitacao_notas enable row level security;
revoke all on public.licitacao_notas from public, anon, authenticated;
grant select, insert, update, delete on public.licitacao_notas to authenticated;
grant select on public.licitacao_notas to service_role;
drop policy if exists equipe_le on public.licitacao_notas;
create policy equipe_le on public.licitacao_notas for select to authenticated using ((select public.is_staff()));
drop policy if exists equipe_escreve on public.licitacao_notas;
create policy equipe_escreve on public.licitacao_notas for insert to authenticated
  with check ((select public.is_staff()) and autor = (select auth.uid()));
drop policy if exists autor_edita on public.licitacao_notas;
create policy autor_edita on public.licitacao_notas for update to authenticated
  using ((select public.is_staff()) and autor = (select auth.uid()))
  with check ((select public.is_staff()) and autor = (select auth.uid()));
drop policy if exists autor_ou_admin_apaga on public.licitacao_notas;
create policy autor_ou_admin_apaga on public.licitacao_notas for delete to authenticated
  using ((select public.is_staff()) and (autor = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')));

-- Nome de quem escreveu ou moveu: nome do cadastro de acesso, ou o início do e-mail. Só para a equipe.
create or replace function public.licitacao_autores(p_ids uuid[])
returns table (autor uuid, nome text) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then return; end if;
  return query
    select u.id, coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), nullif(btrim(u.raw_user_meta_data->>'name'), ''),
      nullif(btrim(u.raw_user_meta_data->>'nome'), ''), split_part(u.email::text, '@', 1))
    from auth.users u where u.id = any(p_ids);
end $$;
revoke all on function public.licitacao_autores(uuid[]) from public, anon;
grant execute on function public.licitacao_autores(uuid[]) to authenticated;

commit;
