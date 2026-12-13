-- 2.009, 2.017, 2.024, 2.026, 2.027 · Números dos gráficos de Indicadores, com o mesmo filtro comum
-- (2.006) da tela Oportunidades. Uma leitura só, devolvida em jsonb. As faixas de prazo contam dias
-- corridos no calendário de Brasília, para que cada célula abra Oportunidades com prazoDe/prazoAte.

create or replace function public.licitacao_indicadores_graficos(p_filtro jsonb default '{}'::jsonb)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with base as materialized (
    select o.chave, o.situacao_id, o.situacao, o.esfera, o.orgao, o.orgao_cnpj, o.valor_estimado,
      o.encerramento_em > now() as aberta,
      (o.encerramento_em at time zone 'America/Sao_Paulo')::date - (now() at time zone 'America/Sao_Paulo')::date as dias
    from public.licitacao_oportunidades_filtradas(p_filtro) o
  ),
  faixas_prazo(ordem, rotulo, de, ate) as (values
    (1, 'Até 2 dias', 0, 2), (2, '3 a 7 dias', 3, 7), (3, '8 a 15 dias', 8, 15), (4, '16 a 30 dias', 16, 30), (5, 'Mais de 30 dias', 31, null)),
  faixas_valor(ordem, rotulo, minimo, maximo) as (values
    (1, 'Até R$ 80 mil', null::numeric, 80000::numeric), (2, 'R$ 80 mil a 500 mil', 80000.01, 500000), (3, 'R$ 500 mil a 1,5 mi', 500000.01, 1500000),
    (4, 'R$ 1,5 mi a 5 mi', 1500000.01, 5000000), (5, 'R$ 5 mi a 20 mi', 5000000.01, 20000000), (6, 'Acima de R$ 20 mi', 20000000.01, null))
  select jsonb_build_object(
    -- 2.017: quantidade e soma, separando quantas não têm valor.
    'resumo', (select jsonb_build_object(
        'total', count(*), 'valor', coalesce(sum(valor_estimado), 0), 'semValor', count(*) filter (where valor_estimado is null),
        'abertas', count(*) filter (where aberta), 'valorAbertas', coalesce(sum(valor_estimado) filter (where aberta), 0),
        'abertasSemValor', count(*) filter (where aberta and valor_estimado is null))
      from base),
    -- 2.009: abertas por situação oficial e faixa de prazo.
    'situacaoPrazo', coalesce((select jsonb_agg(jsonb_build_object('situacaoId', s.situacao_id, 'situacao', s.situacao,
        'faixa', s.ordem, 'quantidade', s.n) order by s.situacao_id nulls last, s.ordem)
      from (select b.situacao_id, coalesce(max(b.situacao), case when b.situacao_id is null then 'Sem situação oficial' end) situacao, f.ordem, count(*) n
        from base b join faixas_prazo f on b.dias >= f.de and (f.ate is null or b.dias <= f.ate)
        where b.aberta group by b.situacao_id, f.ordem) s), '[]'::jsonb),
    'faixasPrazo', (select jsonb_agg(jsonb_build_object('ordem', ordem, 'rotulo', rotulo, 'de', de, 'ate', ate) order by ordem) from faixas_prazo),
    -- 2.024: os 10 órgãos com mais registros, com a soma dos valores.
    'orgaos', coalesce((select jsonb_agg(jsonb_build_object('orgao', g.orgao, 'cnpj', g.cnpj, 'quantidade', g.n, 'valor', g.valor) order by g.n desc, g.orgao)
      -- O mesmo órgão pelo CNPJ; sem CNPJ (TCE-RJ), pelo nome sem diferença de caixa. Exibe o nome mais frequente.
      from (select coalesce(mode() within group (order by trim(b.orgao)), 'Órgão não informado') orgao, max(b.orgao_cnpj) cnpj,
          count(*) n, coalesce(sum(b.valor_estimado), 0) valor
        from base b group by coalesce(b.orgao_cnpj, upper(trim(b.orgao)), '')
        order by count(*) desc, 1 limit 10) g), '[]'::jsonb),
    -- 2.026: faixas de valor estimado; sem valor à parte.
    'faixasValor', (select jsonb_agg(jsonb_build_object('ordem', f.ordem, 'rotulo', f.rotulo, 'minimo', f.minimo, 'maximo', f.maximo,
        'quantidade', (select count(*) from base b where b.valor_estimado is not null
          and (f.minimo is null or b.valor_estimado >= f.minimo) and (f.maximo is null or b.valor_estimado <= f.maximo))) order by f.ordem)
      from faixas_valor f),
    -- 2.027: esfera do órgão (códigos do PNCP); sem esfera (fonte não informa) por último.
    'esferas', coalesce((select jsonb_agg(jsonb_build_object('esfera', e.esfera, 'quantidade', e.n, 'valor', e.valor) order by e.esfera is null, e.n desc, e.esfera)
      from (select b.esfera, count(*) n, coalesce(sum(b.valor_estimado), 0) valor from base b group by b.esfera) e), '[]'::jsonb)
  );
$$;
revoke all on function public.licitacao_indicadores_graficos(jsonb) from public, anon;
grant execute on function public.licitacao_indicadores_graficos(jsonb) to authenticated, service_role;
