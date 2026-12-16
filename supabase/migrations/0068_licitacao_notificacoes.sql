-- 2.089 · Central interna de notificações da Central de Licitações, por usuário.
-- Cada pessoa da gestão (admin, gestor) vê só as próprias notificações e só pode marcar como lida ou
-- arquivar; quem cria é o robô (service_role), pela função licitacao_notificar, que entrega a mesma
-- notificação uma vez por pessoa e por evento (base do 2.097: reprocessar o evento não duplica).
-- Os geradores (oportunidade nova, prazo, alteração…) vêm nos próximos IDs (2.090 em diante).
begin;

create table public.licitacao_notificacoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  -- nova e prazo (2.090), alteracao (2.091), resultado e documento (2.092), fonte (2.093),
  -- aderencia (2.094), contrato (2.095), aviso (geral).
  tipo text not null check (tipo in ('nova','prazo','alteracao','resultado','documento','fonte','aderencia','contrato','aviso')),
  -- Identidade do acontecimento (ex.: 'alteracao:<id do evento>'); a mesma pessoa recebe cada evento uma vez.
  evento text not null check (length(btrim(evento)) between 1 and 300),
  titulo text not null check (length(btrim(titulo)) between 1 and 200),
  texto text check (texto is null or length(texto) <= 2000),
  chave text check (chave is null or length(btrim(chave)) between 1 and 200),
  licitacao_id uuid references public.licitacoes(id) on delete cascade,
  -- Só endereços da própria Central: a notificação nunca leva para fora do sistema.
  link text check (link is null or (link ~ '^/admin/licitacao(/|\?|$)' and length(link) <= 1000)),
  criada_em timestamptz not null default now(),
  lida_em timestamptz,
  arquivada_em timestamptz,
  unique (usuario_id, evento)
);

create index licitacao_notificacoes_usuario_criada on public.licitacao_notificacoes (usuario_id, criada_em desc);
create index licitacao_notificacoes_nao_lidas on public.licitacao_notificacoes (usuario_id)
  where lida_em is null and arquivada_em is null;

alter table public.licitacao_notificacoes enable row level security;
revoke all on public.licitacao_notificacoes from public, anon, authenticated;
grant select on public.licitacao_notificacoes to authenticated;
-- Quem recebe só muda o estado (lida, arquivada); o conteúdo é do robô.
grant update (lida_em, arquivada_em) on public.licitacao_notificacoes to authenticated;
grant select, insert, update, delete on public.licitacao_notificacoes to service_role;

create policy proprias_gestao on public.licitacao_notificacoes for select to authenticated
using (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));

create policy proprias_gestao_estado on public.licitacao_notificacoes for update to authenticated
using (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')))
with check (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));

-- Entrega uma notificação às pessoas da gestão indicadas (ou a toda a gestão, com p_usuarios nulo).
-- Quem já recebeu o mesmo evento não recebe de novo. Devolve quantas foram criadas.
create function public.licitacao_notificar(p_usuarios uuid[], p_tipo text, p_evento text, p_titulo text,
  p_texto text default null, p_chave text default null, p_licitacao uuid default null, p_link text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare criadas integer;
begin
  insert into public.licitacao_notificacoes (usuario_id, tipo, evento, titulo, texto, chave, licitacao_id, link)
  select p.id, p_tipo, p_evento, p_titulo, p_texto, p_chave, p_licitacao, p_link
  from public.profiles p
  where p.role in ('admin','gestor') and (p_usuarios is null or p.id = any(p_usuarios))
  on conflict (usuario_id, evento) do nothing;
  get diagnostics criadas = row_count;
  return criadas;
end $$;
revoke all on function public.licitacao_notificar(uuid[], text, text, text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.licitacao_notificar(uuid[], text, text, text, text, text, uuid, text) to service_role;

commit;
