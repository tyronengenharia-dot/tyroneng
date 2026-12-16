-- 2.006 · Camada comum de filtros: as mesmas regras para catálogo, indicadores e monitor.
-- O filtro é um objeto JSON com as chaves de FiltroLicitacoes (src/lib/licitacaoFiltros.ts).
begin;

-- Rejeita chave desconhecida, tipo errado, lista vazia e texto vazio, para que
-- um mesmo conjunto tenha uma única forma de ser pedido.
create function public.licitacao_validar_filtro(p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare chave text; v jsonb; item jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Filtro inválido: objeto esperado' using errcode = '22023'; end if;
  for chave, v in select * from jsonb_each(p) loop
    if chave in ('termos','fontes','municipios','orgaos','ufs','esferas','situacoes') then
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 1 and 50 then
        raise exception 'Filtro inválido: %', chave using errcode = '22023';
      end if;
      for item in select * from jsonb_array_elements(v) loop
        if chave = 'situacoes' then
          if jsonb_typeof(item) <> 'number' or (item::text)::numeric not in (1,2,3,4,5,6,7,8,9) then
            raise exception 'Filtro inválido: %', chave using errcode = '22023';
          end if;
        elsif jsonb_typeof(item) <> 'string' or length(btrim(item #>> '{}')) not between 1 and 200 then
          raise exception 'Filtro inválido: %', chave using errcode = '22023';
        end if;
      end loop;
    elsif chave in ('localidade','modalidade') then
      if jsonb_typeof(v) <> 'string' or length(btrim(v #>> '{}')) not between 1 and 160 then
        raise exception 'Filtro inválido: %', chave using errcode = '22023';
      end if;
    elsif chave = 'mes' then
      if jsonb_typeof(v) <> 'string' or (v #>> '{}') !~ '^\d{4}-(0[1-9]|1[0-2])$' then
        raise exception 'Filtro inválido: %', chave using errcode = '22023';
      end if;
    elsif chave in ('valorMin','valorMax') then
      if jsonb_typeof(v) <> 'number' or (v::text)::numeric < 0 then
        raise exception 'Filtro inválido: %', chave using errcode = '22023';
      end if;
    elsif chave in ('abertas','favoritos') then
      if jsonb_typeof(v) <> 'boolean' then raise exception 'Filtro inválido: %', chave using errcode = '22023'; end if;
    elsif chave in ('publicadaDe','publicadaAte','prazoDe','prazoAte') then
      if jsonb_typeof(v) <> 'string' or (v #>> '{}') !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'Filtro inválido: %', chave using errcode = '22023';
      end if;
      perform (v #>> '{}')::date;
    else
      raise exception 'Filtro inválido: chave desconhecida %', chave using errcode = '22023';
    end if;
  end loop;
end;
$$;

-- Trecho de texto para LIKE: sem acento, minúsculo, com %, _ e \ escapados.
create function public.licitacao_padrao(p_texto text)
returns text language sql immutable set search_path = '' as $$
  select '%' || regexp_replace(public.licitacao_sem_acento(btrim(p_texto)), '([\\%_])', '\\\1', 'g') || '%'
$$;

-- Regra única do filtro. Lê o JSON uma vez e faz uma só consulta com valores
-- prontos (uma função SQL por linha custava ~0,3 ms por oportunidade). Termos,
-- municípios e órgãos aceitam qualquer um dos itens e comparam trechos sem acento,
-- como o monitor fazia no navegador.
create function public.licitacao_oportunidades_filtradas(p_filtro jsonb default '{}'::jsonb)
returns setof public.licitacao_oportunidades language plpgsql stable security invoker set search_path = '' as $$
declare
  v_termos text[]; v_fontes text[]; v_municipios text[]; v_orgaos text[]; v_cnpjs text[];
  v_situacoes smallint[]; v_ufs text[]; v_esferas text[];
  v_localidade text; v_modalidade text; v_mes text; v_valor_min numeric; v_valor_max numeric;
  v_abertas boolean; v_favoritos boolean;
  v_pub_de timestamptz; v_pub_ate timestamptz; v_prazo_de timestamptz; v_prazo_ate timestamptz;
  fuso constant text := 'America/Sao_Paulo';
begin
  perform public.licitacao_validar_filtro(p_filtro);
  select array_agg(public.licitacao_padrao(t)) into v_termos from jsonb_array_elements_text(p_filtro->'termos') t;
  select array_agg(public.licitacao_padrao(t)) into v_municipios from jsonb_array_elements_text(p_filtro->'municipios') t;
  select array_agg(public.licitacao_padrao(t)), array_agg(nullif(regexp_replace(t, '\D', '', 'g'), ''))
    into v_orgaos, v_cnpjs from jsonb_array_elements_text(p_filtro->'orgaos') t;
  select array_agg(t) into v_fontes from jsonb_array_elements_text(p_filtro->'fontes') t;
  select array_agg(t::smallint) into v_situacoes from jsonb_array_elements_text(p_filtro->'situacoes') t;
  select array_agg(t) into v_ufs from jsonb_array_elements_text(p_filtro->'ufs') t;
  select array_agg(t) into v_esferas from jsonb_array_elements_text(p_filtro->'esferas') t;
  v_localidade := p_filtro->>'localidade';
  v_modalidade := p_filtro->>'modalidade';
  v_mes := p_filtro->>'mes';
  v_valor_min := (p_filtro->>'valorMin')::numeric;
  v_valor_max := (p_filtro->>'valorMax')::numeric;
  v_abertas := coalesce((p_filtro->>'abertas')::boolean, false);
  v_favoritos := coalesce((p_filtro->>'favoritos')::boolean, false);
  -- Datas inclusivas no dia de Brasília.
  v_pub_de := (p_filtro->>'publicadaDe')::date::timestamp at time zone fuso;
  v_pub_ate := ((p_filtro->>'publicadaAte')::date + 1)::timestamp at time zone fuso;
  v_prazo_de := (p_filtro->>'prazoDe')::date::timestamp at time zone fuso;
  v_prazo_ate := ((p_filtro->>'prazoAte')::date + 1)::timestamp at time zone fuso;

  return query
    select o.* from public.licitacao_oportunidades o
    where (v_termos is null or translate(lower(coalesce(o.objeto, '')),
             'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny') like any (v_termos))
      -- Fontes: o certame precisa constar em todas as fontes pedidas (regra do catálogo desde a 0020).
      and (v_fontes is null or o.fontes @> v_fontes)
      and (v_localidade is null or o.localidade = v_localidade)
      and (v_modalidade is null or o.modalidade = v_modalidade)
      and (v_mes is null or o.mes = v_mes)
      and (v_municipios is null or translate(lower(coalesce(o.dados->>'municipio', '')),
             'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny') like any (v_municipios))
      and (v_orgaos is null or translate(lower(coalesce(o.orgao, '')),
             'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny') like any (v_orgaos)
           or o.orgao_cnpj = any (v_cnpjs))
      and (v_valor_min is null or coalesce(o.valor_estimado, 0) >= v_valor_min)
      and (v_valor_max is null or o.valor_estimado <= v_valor_max)
      and (not v_abertas or o.encerramento_em > now())
      and (v_situacoes is null or o.situacao_id = any (v_situacoes))
      and (v_ufs is null or o.uf = any (v_ufs))
      and (v_esferas is null or o.esfera = any (v_esferas))
      and (not v_favoritos or exists (select 1 from public.licitacao_favoritos f
             where f.usuario_id = (select auth.uid()) and f.chave = o.chave))
      and (v_pub_de is null or o.publicada_em >= v_pub_de)
      and (v_pub_ate is null or o.publicada_em < v_pub_ate)
      and (v_prazo_de is null or o.encerramento_em >= v_prazo_de)
      and (v_prazo_ate is null or o.encerramento_em < v_prazo_ate);
end;
$$;

-- O texto acima repete a tabela de licitacao_sem_acento para evitar uma chamada
-- por linha; esta checagem impede que as duas se separem.
do $$
begin
  if public.licitacao_sem_acento('ÁÀÂÃÄÅÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑÝ') <> translate(lower('ÁÀÂÃÄÅÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑÝ'),
       'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny') then
    raise exception 'licitacao_sem_acento mudou: atualize licitacao_oportunidades_filtradas';
  end if;
end $$;

-- Listagem do catálogo com as colunas de licitacao_consulta. Aceita ordem,
-- paginação e contagem pelo PostgREST.
create function public.licitacao_filtrar(p_filtro jsonb default '{}'::jsonb)
returns setof public.licitacao_consulta language sql stable security invoker set search_path = '' as $$
  select c.* from public.licitacao_consulta c
  where c.chave in (select f.chave from public.licitacao_oportunidades_filtradas(p_filtro) f)
$$;

-- Indicadores com o mesmo filtro da listagem. Sem filtro, resultado igual ao da 0021.
drop function public.indicadores_licitacoes();
create function public.indicadores_licitacoes(p_filtro jsonb default '{}'::jsonb)
returns table (dimensao text, rotulo text, quantidade bigint)
language sql stable security invoker set search_path = '' as $$
 with catalogo as materialized (select localidade, modalidade, mes, fontes from public.licitacao_filtrar(p_filtro)),
 grupos as (
   select g.dimensao, g.rotulo, count(*) as quantidade from catalogo c
   cross join lateral (values ('localidade', c.localidade), ('modalidade', c.modalidade), ('mes', c.mes)) g(dimensao, rotulo)
   where nullif(g.rotulo, '') is not null group by g.dimensao, g.rotulo
 ), classificados as (
   select grupos.*, row_number() over (partition by dimensao order by
     case when dimensao = 'mes' then rotulo end desc, quantidade desc, rotulo) as posicao from grupos
 )
 select dimensao, rotulo, quantidade from classificados where posicao <= 8
 union all select 'fonte', f, count(*) from catalogo cross join lateral unnest(fontes) f group by f
 union all select 'total', 'Catálogo', count(*) from catalogo;
$$;

-- Monitor com os filtros da pessoa aplicados no banco.
drop function public.licitacao_monitor_pncp();
create function public.licitacao_monitor_pncp(p_filtro jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare resultado jsonb;
begin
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
      from public.licitacao_oportunidades_filtradas(p_filtro) o
      where o.fontes @> array['PNCP'] and o.encerramento_em > now() and (o.uf = 'RJ' or o.uf is null)
    ), '[]'::jsonb))
  into resultado;
  return resultado;
end;
$$;

revoke all on function public.licitacao_validar_filtro(jsonb), public.licitacao_padrao(text), public.licitacao_oportunidades_filtradas(jsonb),
  public.licitacao_filtrar(jsonb), public.indicadores_licitacoes(jsonb), public.licitacao_monitor_pncp(jsonb) from public, anon;
grant execute on function public.licitacao_validar_filtro(jsonb), public.licitacao_padrao(text), public.licitacao_oportunidades_filtradas(jsonb),
  public.licitacao_filtrar(jsonb), public.indicadores_licitacoes(jsonb), public.licitacao_monitor_pncp(jsonb) to authenticated, service_role;
commit;
