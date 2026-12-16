-- 2.101 · Relatórios de oportunidades por período, cidade, órgão e categoria, com o mesmo filtro comum
-- (2.006) de Oportunidades e Indicadores. Uma linha por grupo com quantidade, abertas, valor estimado
-- somado e quantas não têm valor; a primeira linha (grupo 'total') traz o total sem repetição.
--   periodo   · dia, semana (segunda a domingo), mês ou ano da publicação, no calendário de Brasília;
--               de/ate dizem os dias do grupo, para abrir Oportunidades com publicadaDe/publicadaAte.
--   cidade    · a localidade informada pela fonte (o mesmo campo do filtro "localidade" e de Indicadores).
--   orgao     · pelo CNPJ; sem CNPJ (TCE-RJ), pelo nome sem diferença de caixa; mostra o nome mais frequente.
--   categoria · enquanto a triagem por categoria (1.045–1.047) não existe, cada termo pedido é uma categoria
--               (o objeto contém o termo, sem acento e caixa, como no filtro); uma oportunidade pode entrar
--               em mais de uma; quem não tem nenhum termo fica em "Nenhum dos termos".
-- Leitura com as permissões de quem chama (security invoker), como as demais funções da Central.
begin;

create or replace function public.licitacao_relatorio(
  p_filtro jsonb default '{}'::jsonb, p_agrupar text default 'periodo', p_escala text default 'mes', p_termos text[] default null)
returns table (grupo text, rotulo text, quantidade bigint, abertas bigint, sem_valor bigint, valor numeric, de date, ate date)
language plpgsql stable security invoker set search_path = '' as $$
declare
  fuso constant text := 'America/Sao_Paulo';
begin
  if p_agrupar is null or p_agrupar not in ('periodo', 'cidade', 'orgao', 'categoria') then
    raise exception 'Agrupamento inválido: use período, cidade, órgão ou categoria.' using errcode = '22023';
  end if;
  if p_agrupar = 'periodo' and (p_escala is null or p_escala not in ('dia', 'semana', 'mes', 'ano')) then
    raise exception 'Escala inválida: use dia, semana, mês ou ano.' using errcode = '22023';
  end if;
  if p_agrupar = 'categoria' and (p_termos is null or cardinality(p_termos) = 0 or cardinality(p_termos) > 50
      or exists (select 1 from unnest(p_termos) t where t is null or char_length(btrim(t)) not between 2 and 80)) then
    raise exception 'Informe de 1 a 50 termos, cada um com 2 a 80 letras.' using errcode = '22023';
  end if;

  return query
  with base as materialized (
    select o.localidade, o.orgao, o.orgao_cnpj, o.valor_estimado, o.objeto,
      o.encerramento_em > now() as aberta,
      (o.publicada_em at time zone fuso)::date as dia
    from public.licitacao_oportunidades_filtradas(p_filtro) o
  ),
  grupos as (
    select
      case p_agrupar
        when 'periodo' then coalesce(case p_escala when 'dia' then b.dia::text
          else (date_trunc(case p_escala when 'semana' then 'week' when 'mes' then 'month' else 'year' end, b.dia::timestamp))::date::text end, '')
        when 'cidade' then coalesce(b.localidade, '')
        else coalesce(b.orgao_cnpj, upper(btrim(b.orgao)), '')
      end as g,
      b.*
    from base b
    where p_agrupar <> 'categoria'
  ),
  termos as (
    select t.termo, t.ordem from unnest(p_termos) with ordinality t(termo, ordem) where p_agrupar = 'categoria'
  ),
  por_termo as (
    select te.ordem, te.termo, b.*
    from termos te join base b
      on public.licitacao_sem_acento(b.objeto) like public.licitacao_padrao(te.termo)
  )
  select 'total'::text, 'Total'::text, count(*), count(*) filter (where b.aberta), count(*) filter (where b.valor_estimado is null),
    coalesce(sum(b.valor_estimado), 0), min(b.dia), max(b.dia)
  from base b
  union all
  (select gr.g,
      case
        when p_agrupar = 'periodo' and gr.g = '' then 'Sem data de publicação'
        when p_agrupar = 'cidade' and gr.g = '' then 'Cidade não informada'
        when p_agrupar = 'orgao' then coalesce(mode() within group (order by btrim(gr.orgao)), 'Órgão não informado')
        else gr.g
      end,
      count(*), count(*) filter (where gr.aberta), count(*) filter (where gr.valor_estimado is null), coalesce(sum(gr.valor_estimado), 0),
      case when p_agrupar = 'periodo' and gr.g <> '' then gr.g::date end,
      case when p_agrupar = 'periodo' and gr.g <> '' then
        (gr.g::date + case p_escala when 'dia' then interval '0 day' when 'semana' then interval '6 days'
          when 'mes' then interval '1 month - 1 day' else interval '1 year - 1 day' end)::date end
    from grupos gr group by gr.g
    -- Período: mais recente primeiro. Demais: mais registros primeiro, empate pelo nome; sem informação por último.
    order by case when p_agrupar = 'periodo' then gr.g end desc nulls last, gr.g = '', count(*) desc, 2)
  union all
  (select 'termo:' || pt.termo, pt.termo, count(*), count(*) filter (where pt.aberta), count(*) filter (where pt.valor_estimado is null),
      coalesce(sum(pt.valor_estimado), 0), null::date, null::date
    from por_termo pt group by pt.ordem, pt.termo order by count(*) desc, pt.ordem)
  union all
  (select 'nenhum', 'Nenhum dos termos', count(*), count(*) filter (where b.aberta), count(*) filter (where b.valor_estimado is null),
      coalesce(sum(b.valor_estimado), 0), null::date, null::date
    from base b
    where p_agrupar = 'categoria' and not exists (select 1 from termos te
      where public.licitacao_sem_acento(b.objeto) like public.licitacao_padrao(te.termo))
    having count(*) > 0);
end;
$$;
comment on function public.licitacao_relatorio(jsonb, text, text, text[]) is
  '2.101 · Relatório de oportunidades do filtro comum agrupado por período, cidade, órgão ou categoria (termos).';
revoke all on function public.licitacao_relatorio(jsonb, text, text, text[]) from public, anon;
grant execute on function public.licitacao_relatorio(jsonb, text, text, text[]) to authenticated, service_role;

commit;
