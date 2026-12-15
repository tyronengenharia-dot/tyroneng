-- 2.030 · Histórico das oportunidades por primeira observação: quantas a coleta viu pela primeira vez em
-- cada dia (Brasília), com o mesmo filtro de Oportunidades. Cada dia separa as publicadas até 7 dias antes
-- de serem vistas (novidade) das publicadas antes (carga inicial ou coleta buscando o passado), e as sem
-- data de publicação. Só leitura; nada é gravado.
create or replace function public.licitacao_primeiras_observacoes(p_filtro jsonb default '{}'::jsonb, p_dias integer default 30)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date d),
  -- Início da coleta: a primeira observação de todas, sem filtro (marca o dia da carga inicial).
  inicio as (select (min(primeira_observacao) at time zone 'America/Sao_Paulo')::date d from public.licitacao_oportunidades),
  -- Janela de 7 a 366 dias terminando hoje, sem dias antes do início da coleta.
  janela as (select greatest(h.d - (least(greatest(coalesce(p_dias, 30), 7), 366) - 1), coalesce(i.d, h.d - 365)) de, h.d ate
    from hoje h cross join inicio i),
  base as (
    select (o.primeira_observacao at time zone 'America/Sao_Paulo')::date dia,
      case when o.publicada_em is null then 'sem'
           when o.publicada_em >= o.primeira_observacao - interval '7 days' then 'recente'
           else 'antiga' end tipo
    from public.licitacao_oportunidades_filtradas(p_filtro) o
    where o.primeira_observacao >= ((select de from janela)::timestamp at time zone 'America/Sao_Paulo')
  )
  select jsonb_build_object(
    'inicio', (select d from inicio), 'de', (select de from janela), 'ate', (select ate from janela),
    'dias', (select jsonb_agg(jsonb_build_object('dia', s.dia, 'recentes', s.r, 'antigas', s.a, 'semData', s.n) order by s.dia)
      from (select g.dia, count(*) filter (where b.tipo = 'recente') r, count(*) filter (where b.tipo = 'antiga') a,
              count(*) filter (where b.tipo = 'sem') n
            from (select generate_series(j.de, j.ate, interval '1 day')::date dia from janela j) g
            left join base b on b.dia = g.dia
            group by g.dia) s));
$$;
comment on function public.licitacao_primeiras_observacoes(jsonb, integer) is
  '2.030 · Oportunidades vistas pela primeira vez por dia (Brasília), com o filtro comum: publicadas até 7 dias antes, antes e sem data.';
revoke all on function public.licitacao_primeiras_observacoes(jsonb, integer) from public, anon;
grant execute on function public.licitacao_primeiras_observacoes(jsonb, integer) to authenticated, service_role;
