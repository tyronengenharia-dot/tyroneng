-- 2.039, 2.040, 2.041, 2.044, 2.045, 2.047 · Filtros completos da procura, no filtro comum (2.006) usado por
-- Oportunidades, Calendário e Indicadores. Novas chaves de FiltroLicitacoes (src/lib/licitacaoFiltros.ts):
--   numeros      número do edital, do processo ou da compra (trechos, qualquer um)
--   plataformas  trecho do endereço da plataforma de disputa
--   execucao     trechos do nome do município de execução confirmado
--   regioes      códigos das regiões geográficas intermediárias do IBGE (0023)
--   aberturaDe/aberturaAte  início do recebimento de propostas, dias de Brasília inclusivos
--   novasDias    vistas pela primeira vez pela coleta nos últimos N dias (1 a 365)
--   naoVistas    ainda não abertas na página da oportunidade por quem consulta
-- Também cria licitacao_visualizacoes (quem abriu qual oportunidade) e licitacao_marcar_vista.
-- Substitui as duas funções da 0035 mantendo as assinaturas; as chaves antigas continuam iguais.
begin;

create table if not exists public.licitacao_visualizacoes (
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null check (length(btrim(chave)) between 1 and 300),
  vista_em timestamptz not null default now(),
  primary key (usuario_id, chave)
);
alter table public.licitacao_visualizacoes enable row level security;
revoke all on public.licitacao_visualizacoes from public, anon, authenticated;
grant select, insert, update on public.licitacao_visualizacoes to authenticated;
grant select on public.licitacao_visualizacoes to service_role;
drop policy if exists proprias_gestao on public.licitacao_visualizacoes;
create policy proprias_gestao on public.licitacao_visualizacoes for all to authenticated
using (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')))
with check (usuario_id = (select auth.uid()) and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));

-- Chamada pela página da oportunidade. Sem perfil de gestão, a política recusa (42501).
create or replace function public.licitacao_marcar_vista(p_chave text)
returns void language sql volatile security invoker set search_path = '' as $$
  insert into public.licitacao_visualizacoes (usuario_id, chave) values ((select auth.uid()), p_chave)
  on conflict (usuario_id, chave) do update set vista_em = now();
$$;
revoke all on function public.licitacao_marcar_vista(text) from public, anon;
grant execute on function public.licitacao_marcar_vista(text) to authenticated;

create or replace function public.licitacao_validar_filtro(p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare chave text; v jsonb; item jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Filtro inválido: objeto esperado' using errcode = '22023'; end if;
  for chave, v in select * from jsonb_each(p) loop
    if chave in ('termos','fontes','municipios','orgaos','ufs','esferas','situacoes','numeros','plataformas','execucao','regioes') then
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
  v_ab_de timestamptz; v_ab_ate timestamptz; v_novas_desde timestamptz; v_nao_vistas boolean;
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
             where vv.usuario_id = (select auth.uid()) and vv.chave = o.chave));
end;
$$;

commit;
