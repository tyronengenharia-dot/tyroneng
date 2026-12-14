-- 1.058, 2.074–2.076, 2.078 · Mapa das oportunidades por município do RJ.
-- Cada oportunidade é posta em um ou mais municípios, nesta ordem de preferência:
--   execucao  municípios de execução confirmados (0024, revisão da localização);
--   unidade   município da unidade compradora (código do IBGE do PNCP e do Compras.gov.br, ou o nome);
--   ente      ente informante do TCE-RJ, quando é um município.
-- A posição é a do município, não a da obra: as fontes não trazem endereço. O contorno dos municípios
-- vem da malha do IBGE em src/lib/malhaRj.json (scripts/gerar-malha-rj.mjs), fora do banco.
-- Cria a vista licitacao_locais, a leitura licitacao_mapa(p_filtro) e a
-- chave "locais" (códigos do IBGE) no filtro comum, para o mapa abrir a lista do município.
-- Substitui as duas funções do filtro da 0046 mantendo as assinaturas e as chaves antigas.
begin;

-- Nome comparável (sem acento, minúsculo, espaços simples e as grafias antigas usadas pelo TCE-RJ) escrito
-- direto na consulta, sem função: roda em milhares de linhas a cada leitura e função com search_path fixo
-- não é embutida pelo Postgres. Só é calculado quando falta o código do IBGE.
create or replace view public.licitacao_locais with (security_invoker = true) as
with execucao as (
  select distinct a.chave, e.codigo_ibge
  from public.licitacao_fonte_atual a
  join public.licitacao_execucao_municipios e using (fonte, identificador, observada_em)
), nomes as (
  select m.codigo_ibge, translate(lower(m.nome), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny') as nome from public.licitacao_municipios m
), sem_codigo as (
  select o.chave, coalesce(o.uf, 'RJ') = 'RJ' as rj,
    nullif(replace(replace(replace(replace(translate(lower(btrim(o.municipio_unidade)), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny'),
      '   ', ' '), '  ', ' '), 'trajano de morais', 'trajano de moraes'), 'parati', 'paraty'), '') as unidade,
    nullif(replace(replace(replace(replace(translate(lower(btrim(o.ente_informante)), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny'),
      '   ', ' '), '  ', ' '), 'trajano de morais', 'trajano de moraes'), 'parati', 'paraty'), '') as ente
  from public.licitacao_oportunidades o
  where o.unidade_ibge is null and not exists (select 1 from execucao x where x.chave = o.chave)
)
select x.chave, x.codigo_ibge, 'execucao'::text as origem from execucao x
union all
select o.chave, o.unidade_ibge, 'unidade' from public.licitacao_oportunidades o
where o.unidade_ibge is not null and not exists (select 1 from execucao x where x.chave = o.chave)
union all
select s.chave, coalesce(u.codigo_ibge, t.codigo_ibge), case when u.codigo_ibge is not null then 'unidade' else 'ente' end
from sem_codigo s
left join nomes u on s.rj and u.nome = s.unidade
left join nomes t on u.codigo_ibge is null and t.nome = s.ente
where coalesce(u.codigo_ibge, t.codigo_ibge) is not null;
comment on view public.licitacao_locais is
  '1.058 · Município de cada oportunidade: execução confirmada; sem ela, a unidade compradora (código ou nome); sem ela, o ente do TCE-RJ.';
revoke all on public.licitacao_locais from public, anon;
grant select on public.licitacao_locais to authenticated, service_role;

create or replace function public.licitacao_validar_filtro(p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare chave text; v jsonb; item jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Filtro inválido: objeto esperado' using errcode = '22023'; end if;
  for chave, v in select * from jsonb_each(p) loop
    if chave in ('termos','fontes','municipios','orgaos','ufs','esferas','situacoes','numeros','plataformas','execucao','regioes','locais') then
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 1 and 50 then
        raise exception 'Filtro inválido: %', chave using errcode = '22023';
      end if;
      for item in select * from jsonb_array_elements(v) loop
        if chave = 'situacoes' then
          if jsonb_typeof(item) <> 'number' or (item::text)::numeric not in (1,2,3,4,5,6,7,8,9) then
            raise exception 'Filtro inválido: %', chave using errcode = '22023';
          end if;
        elsif chave = 'regioes' then
          -- Código de região geográfica intermediária do IBGE (4 dígitos).
          if jsonb_typeof(item) <> 'number' or (item::text)::numeric not between 1000 and 9999
             or (item::text)::numeric <> trunc((item::text)::numeric) then
            raise exception 'Filtro inválido: %', chave using errcode = '22023';
          end if;
        elsif chave = 'locais' then
          -- Código de município do IBGE (7 dígitos).
          if jsonb_typeof(item) <> 'number' or (item::text)::numeric not between 1100000 and 5399999
             or (item::text)::numeric <> trunc((item::text)::numeric) then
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
    elsif chave = 'novasDias' then
      if jsonb_typeof(v) <> 'number' or (v::text)::numeric not between 1 and 365 or (v::text)::numeric <> trunc((v::text)::numeric) then
        raise exception 'Filtro inválido: %', chave using errcode = '22023';
      end if;
    elsif chave in ('abertas','favoritos','naoVistas') then
      if jsonb_typeof(v) <> 'boolean' then raise exception 'Filtro inválido: %', chave using errcode = '22023'; end if;
    elsif chave in ('publicadaDe','publicadaAte','prazoDe','prazoAte','aberturaDe','aberturaAte') then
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

create or replace function public.licitacao_oportunidades_filtradas(p_filtro jsonb default '{}'::jsonb)
returns setof public.licitacao_oportunidades language plpgsql stable security invoker set search_path = '' as $$
declare
  v_termos text[]; v_fontes text[]; v_municipios text[]; v_orgaos text[]; v_cnpjs text[];
  v_situacoes smallint[]; v_ufs text[]; v_esferas text[];
  v_localidade text; v_modalidade text; v_mes text; v_valor_min numeric; v_valor_max numeric;
  v_abertas boolean; v_favoritos boolean;
  v_pub_de timestamptz; v_pub_ate timestamptz; v_prazo_de timestamptz; v_prazo_ate timestamptz;
  v_numeros text[]; v_plataformas text[]; v_execucao text[]; v_regiao integer[]; v_com_regiao boolean;
  v_ab_de timestamptz; v_ab_ate timestamptz; v_novas_desde timestamptz; v_nao_vistas boolean; v_locais integer[];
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
  select array_agg(public.licitacao_padrao(t)) into v_numeros from jsonb_array_elements_text(p_filtro->'numeros') t;
  select array_agg(public.licitacao_padrao(t)) into v_plataformas from jsonb_array_elements_text(p_filtro->'plataformas') t;
  select array_agg(public.licitacao_padrao(t)) into v_execucao from jsonb_array_elements_text(p_filtro->'execucao') t;
  -- Região: municípios das regiões intermediárias pedidas (cadastro do IBGE, 0022–0023).
  v_com_regiao := p_filtro ? 'regioes';
  if v_com_regiao then
    select coalesce(array_agg(m.codigo_ibge), '{}') into v_regiao from public.licitacao_municipios m
      join public.licitacao_regioes_imediatas r on r.codigo = m.regiao_imediata
    where r.intermediaria in (select (t)::integer from jsonb_array_elements_text(p_filtro->'regioes') t);
  end if;
  v_nao_vistas := coalesce((p_filtro->>'naoVistas')::boolean, false);
  select array_agg((t)::integer) into v_locais from jsonb_array_elements_text(p_filtro->'locais') t;
  v_novas_desde := now() - make_interval(days => (p_filtro->>'novasDias')::integer);
  -- Datas inclusivas no dia de Brasília.
  v_pub_de := (p_filtro->>'publicadaDe')::date::timestamp at time zone fuso;
  v_pub_ate := ((p_filtro->>'publicadaAte')::date + 1)::timestamp at time zone fuso;
  v_prazo_de := (p_filtro->>'prazoDe')::date::timestamp at time zone fuso;
  v_prazo_ate := ((p_filtro->>'prazoAte')::date + 1)::timestamp at time zone fuso;
  v_ab_de := (p_filtro->>'aberturaDe')::date::timestamp at time zone fuso;
  v_ab_ate := ((p_filtro->>'aberturaAte')::date + 1)::timestamp at time zone fuso;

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
      and (v_prazo_ate is null or o.encerramento_em < v_prazo_ate)
      and (v_ab_de is null or o.abertura_em >= v_ab_de)
      and (v_ab_ate is null or o.abertura_em < v_ab_ate)
      -- 2.039: número do edital, processo ou compra (TCE-RJ traz os dois na chave).
      and (v_numeros is null or translate(lower(coalesce(o.processo, '') || ' ' || coalesce(o.numero_compra, '') || ' ' || o.chave),
             'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny') like any (v_numeros))
      and (v_plataformas is null or translate(lower(coalesce(o.plataforma, '')), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny') like any (v_plataformas))
      -- 2.040: município de execução confirmado (0024) e região do IBGE da unidade ou da execução.
      and (v_execucao is null or exists (select 1 from public.licitacao_fonte_atual a
             join public.licitacao_execucao_municipios e using (fonte, identificador, observada_em)
             join public.licitacao_municipios m using (codigo_ibge)
             where a.chave = o.chave and translate(lower(m.nome), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny') like any (v_execucao)))
      and (not v_com_regiao or o.unidade_ibge = any (v_regiao) or exists (select 1 from public.licitacao_fonte_atual a
             join public.licitacao_execucao_municipios e using (fonte, identificador, observada_em)
             where a.chave = o.chave and e.codigo_ibge = any (v_regiao)))
      -- 2.047: novas (primeira vez vistas pela coleta nos últimos N dias) e não abertas por quem consulta.
      and (v_novas_desde is null or o.primeira_observacao >= v_novas_desde)
      and (not v_nao_vistas or not exists (select 1 from public.licitacao_visualizacoes vv
             where vv.usuario_id = (select auth.uid()) and vv.chave = o.chave))
      -- 2.078: município do mapa, pela mesma regra de licitacao_locais.
      and (v_locais is null or exists (select 1 from public.licitacao_locais l where l.chave = o.chave and l.codigo_ibge = any (v_locais)));
end;
$$;

-- Números do mapa com o filtro comum. Uma oportunidade com execução em dois municípios conta nos dois;
-- os totais do topo contam cada oportunidade uma vez.
create or replace function public.licitacao_mapa(p_filtro jsonb default '{}'::jsonb)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with base as materialized (
    select o.chave, o.orgao, o.orgao_cnpj, o.uf, o.valor_estimado, coalesce(o.encerramento_em > now(), false) as aberta
    from public.licitacao_oportunidades_filtradas(p_filtro) o
  ),
  locais as materialized (
    select b.*, l.codigo_ibge, l.origem, m.codigo_ibge is not null as no_rj
    from base b join public.licitacao_locais l using (chave)
    left join public.licitacao_municipios m on m.codigo_ibge = l.codigo_ibge
  ),
  por_municipio as (
    select l.codigo_ibge, count(*) n, count(*) filter (where l.aberta) abertas,
      coalesce(sum(l.valor_estimado), 0) valor, coalesce(sum(l.valor_estimado) filter (where l.aberta), 0) valor_abertas,
      count(*) filter (where l.valor_estimado is null) sem_valor,
      count(*) filter (where l.origem = 'execucao') execucao, count(*) filter (where l.origem = 'unidade') unidade,
      count(*) filter (where l.origem = 'ente') ente
    from locais l where l.no_rj group by l.codigo_ibge
  ),
  orgaos as (
    select g.codigo_ibge, jsonb_agg(jsonb_build_object('orgao', g.orgao, 'quantidade', g.n) order by g.n desc, g.orgao) filter (where g.posicao <= 3) lista
    from (select l.codigo_ibge, coalesce(mode() within group (order by trim(l.orgao)), 'Órgão não informado') orgao, count(*) n,
            row_number() over (partition by l.codigo_ibge order by count(*) desc, coalesce(mode() within group (order by trim(l.orgao)), '')) posicao
          from locais l where l.no_rj group by l.codigo_ibge, coalesce(l.orgao_cnpj, upper(trim(l.orgao)), '')) g
    group by g.codigo_ibge
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'valor', (select coalesce(sum(valor_estimado), 0) from base),
    'abertas', (select count(*) filter (where aberta) from base),
    'noRj', (select count(distinct chave) from locais where no_rj),
    'semLocal', (select count(*) from base b where not exists (select 1 from locais l where l.chave = b.chave)),
    'foraRj', coalesce((select jsonb_agg(jsonb_build_object('uf', f.uf, 'quantidade', f.n) order by f.n desc, f.uf)
        from (select coalesce(l.uf, '?') uf, count(distinct l.chave) n from locais l
              where not l.no_rj and not exists (select 1 from locais r where r.chave = l.chave and r.no_rj) group by 1) f), '[]'::jsonb),
    'municipios', coalesce((select jsonb_agg(jsonb_build_object('codigo', p.codigo_ibge, 'quantidade', p.n, 'abertas', p.abertas,
        'valor', p.valor, 'valorAbertas', p.valor_abertas, 'semValor', p.sem_valor,
        'execucao', p.execucao, 'unidade', p.unidade, 'ente', p.ente, 'orgaos', coalesce(g.lista, '[]'::jsonb)) order by p.n desc, p.codigo_ibge)
      from por_municipio p left join orgaos g using (codigo_ibge)), '[]'::jsonb)
  );
$$;
revoke all on function public.licitacao_mapa(jsonb) from public, anon;
grant execute on function public.licitacao_mapa(jsonb) to authenticated, service_role;

commit;
