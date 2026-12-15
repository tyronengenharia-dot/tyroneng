-- 0065 — Empreendimentos próprios: estudo de viabilidade (item 7.03)
--
-- A Tyron quer construir com o caixa que gera. Cada empreendimento próprio (casas,
-- apartamentos, salas para vender) tem um estudo: terreno, projetos, custo e
-- prazo da obra, preço de venda, corretagem, impostos e outras despesas. O
-- sistema calcula o fluxo de caixa mês a mês, lucro, margem, TIR, VPL e a
-- EXPOSIÇÃO MÁXIMA de caixa (src/lib/viabilidade.ts).
--
--   * public.empreendimentos: dados do empreendimento + premissas (jsonb).
--     Pode ser ligado a uma obra do sistema: o custo vem do orçamento (Custo
--     Planejado), a curva vem do cronograma e o realizado vem do financeiro da obra.
--   * "Aprovar o estudo" congela as premissas e o resultado daquele dia
--     (premissas_aprovadas, resultado_aprovado). O estudo continua editável,
--     e a tela compara o atual com o aprovado.
--   * Só ADMIN lê e grava (é a decisão de onde pôr o caixa da empresa). Gestor e
--     funcionário não veem.
--
-- Idempotente. Reverter: 0065_empreendimentos.down.sql (apaga a tabela e os estudos).

begin;

-- Só o papel admin (o is_staff() da 0027 inclui gestor e funcionário)
create or replace function public.is_admin_tyron()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
     where id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke all on function public.is_admin_tyron() from public, anon;
grant execute on function public.is_admin_tyron() to authenticated, service_role;

create table if not exists public.empreendimentos (
  id                   uuid primary key default gen_random_uuid(),
  nome                 text not null check (char_length(btrim(nome)) between 2 and 120),
  local                text check (local is null or char_length(local) <= 200),
  tipo                 text not null default 'casas'
                       check (tipo in ('casas', 'apartamentos', 'salas', 'lotes', 'outro')),
  unidades             integer check (unidades is null or unidades between 1 and 10000),
  status               text not null default 'estudo'
                       check (status in ('estudo', 'aprovado', 'em_obra', 'vendendo', 'concluido', 'descartado')),
  obra_id              uuid references public.obras(id) on delete set null,
  premissas            jsonb not null default '{}'::jsonb check (jsonb_typeof(premissas) = 'object'),
  premissas_aprovadas  jsonb check (premissas_aprovadas is null or jsonb_typeof(premissas_aprovadas) = 'object'),
  resultado_aprovado   jsonb check (resultado_aprovado is null or jsonb_typeof(resultado_aprovado) = 'object'),
  aprovado_em          timestamptz,
  aprovado_por         uuid,
  observacoes          text check (observacoes is null or char_length(observacoes) <= 4000),
  criado_em            timestamptz not null default now(),
  criado_por           uuid default auth.uid(),
  atualizado_em        timestamptz not null default now(),
  -- Aprovação vem inteira: premissas e resultado juntos
  constraint empreendimentos_aprovacao_inteira check ((premissas_aprovadas is null) = (resultado_aprovado is null))
);
create index if not exists empreendimentos_obra_idx on public.empreendimentos (obra_id) where obra_id is not null;

-- Carimbo de alteração e de aprovação (quem e quando vem do banco, não da tela)
create or replace function public.tg_empreendimentos_carimbo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  if tg_op = 'INSERT' then
    new.criado_em := now();
    new.criado_por := auth.uid();
  else
    new.criado_em := old.criado_em;
    new.criado_por := old.criado_por;
  end if;
  if new.premissas_aprovadas is null then
    new.aprovado_em := null;
    new.aprovado_por := null;
  elsif tg_op = 'INSERT' or new.premissas_aprovadas is distinct from old.premissas_aprovadas
        or new.resultado_aprovado is distinct from old.resultado_aprovado then
    new.aprovado_em := now();
    new.aprovado_por := auth.uid();
  else
    new.aprovado_em := old.aprovado_em;
    new.aprovado_por := old.aprovado_por;
  end if;
  return new;
end;
$$;
revoke all on function public.tg_empreendimentos_carimbo() from public, anon, authenticated;

drop trigger if exists empreendimentos_carimbo on public.empreendimentos;
create trigger empreendimentos_carimbo before insert or update on public.empreendimentos
  for each row execute function public.tg_empreendimentos_carimbo();

alter table public.empreendimentos enable row level security;
drop policy if exists empreendimentos_admin on public.empreendimentos;
create policy empreendimentos_admin on public.empreendimentos for all to authenticated
  using ((select public.is_admin_tyron()))
  with check ((select public.is_admin_tyron()));

revoke all on public.empreendimentos from anon;
grant select, insert, update, delete on public.empreendimentos to authenticated;

commit;
