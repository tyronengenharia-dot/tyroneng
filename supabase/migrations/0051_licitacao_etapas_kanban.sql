-- 2.069, 2.071, 2.038 · Etapas do Kanban em Minhas licitações e registro de cada movimentação.
-- Decisão da Tyron (14/12/2026): as 14 etapas completas do fluxo, mais os resultados vencida, perdida e
-- descartada. A coluna antiga status (5 situações) continua e passa a ser derivada da etapa, para o
-- Painel, o calendário, o formulário e a data do resultado (0043) seguirem iguais; mudar só o status
-- (telas antigas) move a etapa para a primeira da mesma situação. Os cadastros existentes recebem a
-- etapa da situação atual. A tabela licitacoes é anterior às migrações; tudo pode ser rodado de novo.
begin;

alter table public.licitacoes add column if not exists etapa text;
alter table public.licitacoes add column if not exists etapa_desde timestamptz;

-- Situação (status antigo) de cada etapa, e a etapa que uma situação antiga representa.
create or replace function public.licitacao_status_da_etapa(p_etapa text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_etapa in ('nova','favoritada','em_analise','aguardando_decisao','analise_tecnica','analise_financeira') then 'analise'
    when p_etapa in ('documentacao','orcamento','proposta_preparada') then 'preparacao'
    when p_etapa in ('proposta_enviada','em_disputa','em_habilitacao','em_recurso','aguardando_resultado') then 'enviada'
    when p_etapa = 'vencida' then 'ganhou'
    when p_etapa in ('perdida','descartada') then 'perdeu'
  end
$$;
create or replace function public.licitacao_etapa_do_status(p_status text)
returns text language sql immutable set search_path = '' as $$
  select case p_status
    when 'analise' then 'em_analise' when 'preparacao' then 'documentacao' when 'enviada' then 'proposta_enviada'
    when 'ganhou' then 'vencida' when 'perdeu' then 'perdida' end
$$;

update public.licitacoes set etapa = coalesce(public.licitacao_etapa_do_status(status::text), 'em_analise') where etapa is null;
update public.licitacoes set etapa_desde = coalesce(etapa_desde, created_at, now()) where etapa_desde is null;
alter table public.licitacoes alter column etapa_desde set default now();
alter table public.licitacoes drop constraint if exists licitacoes_etapa_valida;
alter table public.licitacoes add constraint licitacoes_etapa_valida check (etapa in ('nova','favoritada','em_analise','aguardando_decisao',
  'analise_tecnica','analise_financeira','documentacao','orcamento','proposta_preparada','proposta_enviada','em_disputa','em_habilitacao',
  'em_recurso','aguardando_resultado','vencida','perdida','descartada'));
comment on column public.licitacoes.etapa is '2.069 · Etapa do Kanban (14 etapas e 3 resultados). O status antigo é derivado dela.';
comment on column public.licitacoes.etapa_desde is '2.069 · Quando a licitação entrou na etapa atual.';

-- Mantém etapa e status de acordo. A data do resultado repete a regra da 0043 porque o gatilho dela
-- só roda quando o UPDATE cita status, e o Kanban muda só a etapa.
create or replace function public.licitacoes_sincronizar_etapa()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.etapa is null then new.etapa := coalesce(public.licitacao_etapa_do_status(new.status::text), 'em_analise'); end if;
    new.etapa_desde := now();
  elsif new.etapa is distinct from old.etapa then
    new.etapa_desde := now();
  elsif new.status::text is distinct from old.status::text then
    new.etapa := coalesce(public.licitacao_etapa_do_status(new.status::text), old.etapa);
    if new.etapa is distinct from old.etapa then new.etapa_desde := now(); end if;
  end if;
  if public.licitacao_status_da_etapa(new.etapa) is null then
    raise exception 'Etapa inválida: %', coalesce(new.etapa, 'vazia') using errcode = '23514', constraint = 'licitacoes_etapa_valida';
  end if;
  if public.licitacao_status_da_etapa(new.etapa)::text is distinct from new.status::text then
    new.status := public.licitacao_status_da_etapa(new.etapa);
  end if;
  if new.status::text in ('ganhou', 'perdeu') then
    new.resultado_em := coalesce(new.resultado_em, (now() at time zone 'America/Sao_Paulo')::date);
  else
    new.resultado_em := null;
  end if;
  return new;
end $$;
revoke all on function public.licitacoes_sincronizar_etapa() from public, anon, authenticated;
drop trigger if exists sincronizar_etapa on public.licitacoes;
create trigger sincronizar_etapa before insert or update on public.licitacoes
  for each row execute function public.licitacoes_sincronizar_etapa();

-- 2.071 · Antes, depois, autor e hora de cada mudança de etapa (também as feitas pelo status antigo).
-- O tipo de licitacao_id copia o de licitacoes.id, que é anterior às migrações.
do $$
declare tipo text := (select format_type(a.atttypid, a.atttypmod) from pg_attribute a
  where a.attrelid = 'public.licitacoes'::regclass and a.attname = 'id');
begin
  execute format('create table if not exists public.licitacao_movimentacoes (
    id bigint generated always as identity primary key,
    licitacao_id %s not null references public.licitacoes(id) on delete cascade,
    de text,
    para text not null,
    motivo text check (motivo is null or char_length(motivo) between 1 and 1000),
    autor uuid default auth.uid(),
    em timestamptz not null default now())', tipo);
end $$;
create index if not exists licitacao_movimentacoes_licitacao on public.licitacao_movimentacoes (licitacao_id, em desc);
comment on table public.licitacao_movimentacoes is '2.071 · Histórico de etapas de Minhas licitações: de, para, motivo, autor e hora.';

create or replace function public.licitacoes_registrar_movimentacao()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.licitacao_movimentacoes (licitacao_id, de, para, motivo, autor)
  values (new.id, case when tg_op = 'UPDATE' then old.etapa end, new.etapa,
    nullif(btrim(current_setting('licitacao.motivo', true)), ''), auth.uid());
  return null;
end $$;
revoke all on function public.licitacoes_registrar_movimentacao() from public, anon, authenticated;
drop trigger if exists registrar_movimentacao on public.licitacoes;
create trigger registrar_movimentacao after insert on public.licitacoes
  for each row execute function public.licitacoes_registrar_movimentacao();
drop trigger if exists registrar_movimentacao_etapa on public.licitacoes;
create trigger registrar_movimentacao_etapa after update on public.licitacoes
  for each row when (old.etapa is distinct from new.etapa) execute function public.licitacoes_registrar_movimentacao();

alter table public.licitacao_movimentacoes enable row level security;
revoke all on public.licitacao_movimentacoes from public, anon, authenticated;
grant select on public.licitacao_movimentacoes to authenticated;
grant select on public.licitacao_movimentacoes to service_role;
drop policy if exists equipe_le on public.licitacao_movimentacoes;
create policy equipe_le on public.licitacao_movimentacoes for select to authenticated using ((select public.is_staff()));

-- 2.069, 2.070 · Move uma licitação de etapa. p_de é a etapa que a tela mostrava: se outra pessoa já
-- moveu, nada muda e o erro diz onde ela está. Descartar exige motivo (2.072). Mesma regra de acesso da
-- tabela (equipe). Conflito usa PT409 (HTTP 409): com 40001 o PostgREST repete a transação sem parar (corrigido
-- na 0052, que já está aqui para quem rodar este arquivo de novo).
create or replace function public.licitacao_mover(p_id text, p_de text, p_para text, p_motivo text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_atual text; v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
begin
  if public.licitacao_status_da_etapa(p_para) is null then
    raise exception 'Etapa inválida: %', p_para using errcode = '22023';
  end if;
  if p_para = 'descartada' and (v_motivo is null or char_length(v_motivo) < 3) then
    raise exception 'Diga o motivo do descarte.' using errcode = '22023';
  end if;
  if v_motivo is not null and char_length(v_motivo) > 1000 then
    raise exception 'Motivo longo demais (até 1000 caracteres).' using errcode = '22023';
  end if;
  select l.etapa into v_atual from public.licitacoes l where l.id::text = p_id;
  if not found then raise exception 'Licitação não encontrada.' using errcode = 'P0002'; end if;
  if v_atual is distinct from p_de then
    raise exception 'Outra pessoa já moveu esta licitação para "%".', v_atual using errcode = 'PT409', detail = v_atual;
  end if;
  if p_de = p_para then return jsonb_build_object('id', p_id, 'etapa', v_atual, 'mudou', false); end if;
  perform set_config('licitacao.motivo', coalesce(v_motivo, ''), true);
  update public.licitacoes l set etapa = p_para where l.id::text = p_id and l.etapa = p_de;
  if not found then
    select l.etapa into v_atual from public.licitacoes l where l.id::text = p_id;
    raise exception 'Outra pessoa já moveu esta licitação para "%".', v_atual using errcode = 'PT409', detail = v_atual;
  end if;
  perform set_config('licitacao.motivo', '', true);
  return jsonb_build_object('id', p_id, 'etapa', p_para, 'mudou', true);
end $$;
revoke all on function public.licitacao_mover(text, text, text, text) from public, anon;
grant execute on function public.licitacao_mover(text, text, text, text) to authenticated;

commit;
