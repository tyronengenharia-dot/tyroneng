-- Reverte 0035: indicadores e monitor voltam às versões sem filtro (0021 e 0033).
begin;
drop function if exists public.licitacao_monitor_pncp(jsonb);
drop function if exists public.indicadores_licitacoes(jsonb);
drop function if exists public.licitacao_filtrar(jsonb);
drop function if exists public.licitacao_oportunidades_filtradas(jsonb);
drop function if exists public.licitacao_padrao(text);
drop function if exists public.licitacao_validar_filtro(jsonb);
create function public.indicadores_licitacoes()
returns table (dimensao text, rotulo text, quantidade bigint)
language sql stable security invoker set search_path='' as $$
 with catalogo as materialized (select localidade,modalidade,mes,fontes from public.licitacao_consulta),
 grupos as (
   select g.dimensao,g.rotulo,count(*) as quantidade from catalogo c
   cross join lateral (values ('localidade',c.localidade),('modalidade',c.modalidade),('mes',c.mes)) g(dimensao,rotulo)
   where nullif(g.rotulo,'') is not null group by g.dimensao,g.rotulo
 ), classificados as (
   select grupos.*, row_number() over (partition by dimensao order by
     case when dimensao='mes' then rotulo end desc,quantidade desc,rotulo) as posicao from grupos
 )
 select dimensao,rotulo,quantidade from classificados where posicao<=8
 union all select 'fonte',f,count(*) from catalogo cross join lateral unnest(fontes) f group by f
 union all select 'total','Catálogo',count(*) from catalogo;
$$;
revoke all on function public.indicadores_licitacoes() from public,anon,authenticated;
grant execute on function public.indicadores_licitacoes() to authenticated,service_role;
create function public.licitacao_monitor_pncp()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'atualizada', coalesce(
      (select max(c.concluida) from public.licitacao_coletas c where c.fonte = 'PNCP'),
      (select m.atualizada from public.monitoramento_pncp m where m.id)),
    'oportunidades', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.chave, 'objeto', o.objeto, 'orgao', o.orgao, 'cnpj', o.orgao_cnpj,
        'municipio', o.dados->>'municipio', 'modalidade', o.dados->>'modalidade',
        'valor', o.valor_estimado, 'publicada', o.publicada_em, 'abertura', o.abertura_em,
        'prazo', o.encerramento_em, 'link', o.link,
        'situacaoId', o.situacao_id, 'situacao', o.situacao, 'esfera', o.esfera, 'poder', o.poder,
        'uf', o.uf, 'codigoIbge', o.unidade_ibge, 'unidade', o.unidade, 'processo', o.processo,
        'numeroCompra', o.numero_compra, 'srp', o.srp, 'amparoLegal', o.amparo_legal,
        'modoDisputa', o.modo_disputa, 'instrumento', o.instrumento, 'plataforma', o.plataforma,
        'informacaoComplementar', o.dados->>'informacaoComplementar', 'atualizadaFonte', o.atualizada_fonte
      ) order by o.encerramento_em, o.chave)
      from public.licitacao_oportunidades o
      where o.fontes @> array['PNCP'] and o.encerramento_em > now() and (o.uf = 'RJ' or o.uf is null)
    ), '[]'::jsonb));
$$;
revoke all on function public.licitacao_monitor_pncp() from public, anon;
grant execute on function public.licitacao_monitor_pncp() to authenticated, service_role;
commit;
