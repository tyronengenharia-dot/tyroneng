-- 1.054 · Estado corrente da Central de Licitações.
-- As versões continuam sendo o histórico. Duas tabelas guardam o estado atual e
-- são atualizadas por gatilho na mesma transação que grava cada versão:
--   licitacao_fonte_atual    → versão vigente de cada (fonte, identificador)
--   licitacao_oportunidades  → uma linha por certame (chave), com colunas tipadas
-- As visões existentes passam a ler dessas tabelas sem mudar suas colunas.
begin;

-- Impede gravações de coletas enquanto a carga inicial é feita.
lock table public.licitacao_versoes_fonte in share row exclusive mode;

-- Mesma regra de identidade usada desde a migração 0020.
create function public.licitacao_chave(p_fonte text, p_identificador text, p_dados jsonb)
returns text language sql immutable set search_path = '' as $$
  select case when p_fonte = 'PNCP' then p_identificador
              else coalesce(p_dados->>'controlePncp', p_fonte || ':' || p_identificador) end
$$;

create function public.licitacao_sem_acento(p_texto text)
returns text language sql immutable set search_path = '' as $$
  select translate(lower(coalesce(p_texto, '')),
    'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny')
$$;

-- Datas sem fuso vêm das fontes no horário de Brasília. Valor inválido vira nulo.
create function public.licitacao_instante(p_texto text)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare t text := btrim(p_texto);
begin
  if t is null or t = '' then return null; end if;
  if t ~ '^\d{4}-\d{2}-\d{2}$' then
    return t::date::timestamp at time zone 'America/Sao_Paulo';
  elsif t ~ '^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$' then
    return t::timestamp at time zone 'America/Sao_Paulo';
  elsif t ~ '^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)$' then
    return t::timestamptz;
  end if;
  return null;
exception when others then
  return null;
end;
$$;

create function public.licitacao_numero(p_valor jsonb)
returns numeric language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(p_valor) = 'number' then return p_valor::text::numeric; end if;
  if jsonb_typeof(p_valor) = 'string' and btrim(p_valor #>> '{}') ~ '^-?\d+(\.\d+)?$' then
    return btrim(p_valor #>> '{}')::numeric;
  end if;
  return null;
end;
$$;

create table public.licitacao_fonte_atual (
  fonte text not null,
  identificador text not null,
  observada_em timestamptz not null,
  chave text not null,
  primary key (fonte, identificador),
  foreign key (fonte, identificador, observada_em)
    references public.licitacao_versoes_fonte (fonte, identificador, observada_em)
);
create index licitacao_fonte_atual_chave on public.licitacao_fonte_atual (chave);

create table public.licitacao_oportunidades (
  chave text primary key,
  fontes text[] not null,
  dados jsonb not null check (jsonb_typeof(dados) = 'object'),
  atualizada timestamptz not null,
  primeira_observacao timestamptz not null,
  municipio_unidade text,
  ente_informante text,
  objeto text,
  orgao text,
  orgao_cnpj text check (orgao_cnpj ~ '^\d{14}$'),
  localidade text,
  modalidade text,
  valor_estimado numeric,
  publicada_em timestamptz,
  abertura_em timestamptz,
  encerramento_em timestamptz,
  mes text,
  link text,
  busca tsvector not null
);
create index licitacao_oportunidades_atualizada on public.licitacao_oportunidades (atualizada desc, chave);
create index licitacao_oportunidades_primeira on public.licitacao_oportunidades (primeira_observacao desc);
create index licitacao_oportunidades_encerramento on public.licitacao_oportunidades (encerramento_em);
create index licitacao_oportunidades_publicada on public.licitacao_oportunidades (publicada_em desc);
create index licitacao_oportunidades_localidade on public.licitacao_oportunidades (localidade);
create index licitacao_oportunidades_modalidade on public.licitacao_oportunidades (modalidade);
create index licitacao_oportunidades_mes on public.licitacao_oportunidades (mes);
create index licitacao_oportunidades_fontes on public.licitacao_oportunidades using gin (fontes);
create index licitacao_oportunidades_busca on public.licitacao_oportunidades using gin (busca);

alter table public.licitacao_fonte_atual enable row level security;
alter table public.licitacao_oportunidades enable row level security;
revoke all on public.licitacao_fonte_atual, public.licitacao_oportunidades from public, anon, authenticated;
grant select on public.licitacao_fonte_atual, public.licitacao_oportunidades to authenticated;
grant select, insert, update, delete on public.licitacao_fonte_atual, public.licitacao_oportunidades to service_role;
create policy leitura_gestao on public.licitacao_fonte_atual for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));
create policy leitura_gestao on public.licitacao_oportunidades for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));

-- Recalcula as chaves informadas a partir das versões vigentes. Chave sem
-- versão vigente (por exemplo, após ganhar controle PNCP) é removida.
create function public.licitacao_recalcular_oportunidades(p_chaves text[])
returns integer language plpgsql security definer set search_path = '' as $$
declare total integer;
begin
  if coalesce(cardinality(p_chaves), 0) = 0 then return 0; end if;

  delete from public.licitacao_oportunidades o
  where o.chave = any (p_chaves)
    and not exists (select 1 from public.licitacao_fonte_atual a where a.chave = o.chave);

  insert into public.licitacao_oportunidades as o (
    chave, fontes, dados, atualizada, primeira_observacao, municipio_unidade, ente_informante,
    objeto, orgao, orgao_cnpj, localidade, modalidade, valor_estimado,
    publicada_em, abertura_em, encerramento_em, mes, link, busca)
  select r.chave, r.fontes, r.dados, r.atualizada, r.primeira, r.municipio_unidade, r.ente_informante,
    r.dados->>'objeto', r.dados->>'orgao',
    coalesce(substring(r.dados->>'cnpj' from '^(\d{14})$'), substring(r.chave from '^(\d{14})-1-')),
    upper(trim(r.dados->>'municipio')), upper(trim(r.dados->>'modalidade')),
    coalesce(public.licitacao_numero(r.dados->'valor'), r.valor),
    coalesce(public.licitacao_instante(r.dados->>'publicada'), r.publicada),
    coalesce(public.licitacao_instante(r.dados->>'abertura'), r.abertura),
    coalesce(public.licitacao_instante(r.dados->>'prazo'), r.prazo),
    substring(r.dados->>'publicada' from '^([0-9]{4}-[0-9]{2})'),
    r.dados->>'link',
    setweight(to_tsvector('portuguese', public.licitacao_sem_acento(r.dados->>'objeto')), 'A') ||
    setweight(to_tsvector('portuguese', public.licitacao_sem_acento(r.dados->>'orgao')), 'B')
  from (
    select a.chave,
      array_agg(a.fonte order by a.fonte) as fontes,
      (array_agg(v.dados - 'original' order by a.observada_em desc, a.fonte))[1] as dados,
      max(a.observada_em) as atualizada,
      min(p.primeira) as primeira,
      (array_agg(nullif(trim(v.dados->>'municipio'), '') order by a.observada_em desc, a.fonte)
        filter (where a.fonte in ('PNCP','Compras.gov.br') and nullif(trim(v.dados->>'municipio'), '') is not null))[1]
        as municipio_unidade,
      (array_agg(nullif(trim(v.dados->>'municipio'), '') order by a.observada_em desc, a.fonte)
        filter (where a.fonte = 'TCE-RJ'))[1] as ente_informante,
      -- Campo ausente na versão principal é completado pela fonte mais recente que o tenha.
      (array_agg(public.licitacao_numero(v.dados->'valor') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_numero(v.dados->'valor') is not null))[1] as valor,
      (array_agg(public.licitacao_instante(v.dados->>'publicada') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'publicada') is not null))[1] as publicada,
      (array_agg(public.licitacao_instante(v.dados->>'abertura') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'abertura') is not null))[1] as abertura,
      (array_agg(public.licitacao_instante(v.dados->>'prazo') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'prazo') is not null))[1] as prazo
    from public.licitacao_fonte_atual a
    join public.licitacao_versoes_fonte v using (fonte, identificador, observada_em)
    cross join lateral (
      select min(x.observada_em) as primeira from public.licitacao_versoes_fonte x
      where x.fonte = a.fonte and x.identificador = a.identificador
    ) p
    where a.chave = any (p_chaves)
    group by a.chave
  ) r
  order by r.chave
  on conflict (chave) do update set
    fontes = excluded.fontes, dados = excluded.dados, atualizada = excluded.atualizada,
    primeira_observacao = excluded.primeira_observacao, municipio_unidade = excluded.municipio_unidade,
    ente_informante = excluded.ente_informante, objeto = excluded.objeto, orgao = excluded.orgao,
    orgao_cnpj = excluded.orgao_cnpj, localidade = excluded.localidade, modalidade = excluded.modalidade,
    valor_estimado = excluded.valor_estimado, publicada_em = excluded.publicada_em,
    abertura_em = excluded.abertura_em, encerramento_em = excluded.encerramento_em,
    mes = excluded.mes, link = excluded.link, busca = excluded.busca;
  get diagnostics total = row_count;
  return total;
end;
$$;

create function public.licitacao_sincronizar_atuais()
returns trigger language plpgsql security definer set search_path = '' as $$
declare afetadas text[];
begin
  with ultimas as (
    select distinct on (fonte, identificador) fonte, identificador, observada_em,
      public.licitacao_chave(fonte, identificador, dados) as chave
    from novas order by fonte, identificador, observada_em desc
  ), anteriores as (
    select a.chave from public.licitacao_fonte_atual a join ultimas u using (fonte, identificador)
  ), gravadas as (
    insert into public.licitacao_fonte_atual as a (fonte, identificador, observada_em, chave)
    select fonte, identificador, observada_em, chave from ultimas
    on conflict (fonte, identificador) do update
      set observada_em = excluded.observada_em, chave = excluded.chave
      where a.observada_em < excluded.observada_em
    returning a.chave
  )
  select array_agg(distinct c.chave order by c.chave) into afetadas
  from (select chave from anteriores union select chave from gravadas) c;
  perform public.licitacao_recalcular_oportunidades(afetadas);
  return null;
end;
$$;

revoke all on function public.licitacao_recalcular_oportunidades(text[]),
  public.licitacao_sincronizar_atuais() from public, anon, authenticated;
grant execute on function public.licitacao_recalcular_oportunidades(text[]) to service_role;
grant execute on function public.licitacao_chave(text,text,jsonb), public.licitacao_sem_acento(text),
  public.licitacao_instante(text), public.licitacao_numero(jsonb) to authenticated, service_role;

create trigger sincronizar_atuais after insert on public.licitacao_versoes_fonte
referencing new table as novas for each statement execute function public.licitacao_sincronizar_atuais();

-- Carga inicial a partir do histórico existente.
insert into public.licitacao_fonte_atual (fonte, identificador, observada_em, chave)
select distinct on (fonte, identificador) fonte, identificador, observada_em,
  public.licitacao_chave(fonte, identificador, dados)
from public.licitacao_versoes_fonte order by fonte, identificador, observada_em desc;
select public.licitacao_recalcular_oportunidades(array(select distinct chave from public.licitacao_fonte_atual));

-- Visões com as mesmas colunas, agora sem varrer o histórico.
create or replace view public.licitacao_catalogo with (security_invoker=true) as
with locais as (
  select a.chave, array_agg(distinct (m.nome || '/' || m.uf) order by (m.nome || '/' || m.uf)) as municipios_execucao
  from public.licitacao_execucao_municipios e
  join public.licitacao_fonte_atual a using (fonte, identificador, observada_em)
  join public.licitacao_municipios m using (codigo_ibge)
  group by a.chave
)
select o.chave, o.fontes, o.dados, o.atualizada, o.municipio_unidade, o.ente_informante, l.municipios_execucao
from public.licitacao_oportunidades o left join locais l using (chave);

create or replace view public.licitacao_consulta with (security_invoker=true) as
select c.chave, c.fontes, c.dados, c.atualizada, o.localidade, o.modalidade, o.mes,
  c.municipio_unidade, c.ente_informante, c.municipios_execucao
from public.licitacao_catalogo c join public.licitacao_oportunidades o using (chave);

create or replace view public.licitacao_fontes_revisao with (security_invoker=true) as
select chave, fonte, identificador, observada_em from public.licitacao_fonte_atual;

create or replace view public.licitacao_evidencias_execucao with (security_invoker=true) as
select a.chave, e.fonte, e.identificador, e.observada_em, e.codigo_ibge,
       m.nome || '/' || m.uf as municipio, e.documento, e.url_documento,
       e.trecho, e.pagina, e.item_documento, e.verificado_em, e.sha256
from public.licitacao_execucao_municipios e
join public.licitacao_fonte_atual a using (fonte, identificador, observada_em)
join public.licitacao_municipios m using (codigo_ibge);
commit;
