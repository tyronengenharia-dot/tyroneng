begin;
create view public.licitacao_consulta with (security_invoker=true) as
select c.*, upper(trim(c.dados->>'municipio')) as localidade,
 upper(trim(c.dados->>'modalidade')) as modalidade,
 substring(c.dados->>'publicada' from '^([0-9]{4}-[0-9]{2})') as mes
from public.licitacao_catalogo c;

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
revoke all on public.licitacao_consulta from public,anon,authenticated;
grant select on public.licitacao_consulta to authenticated,service_role;
revoke all on function public.indicadores_licitacoes() from public,anon,authenticated;
grant execute on function public.indicadores_licitacoes() to authenticated,service_role;
commit;

