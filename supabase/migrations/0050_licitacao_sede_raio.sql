-- 2.073, 2.077 · Sede da empresa com coordenadas e origem, e filtro por distância da sede.
-- Centro de cada município: centroide do IBGE (API de malhas v3, metadados), o mesmo de src/lib/malhaRj.json.
-- A distância é em linha reta (fórmula de haversine, raio da Terra de 6.371 km) da sede até o centro do
-- município da oportunidade (regra de licitacao_locais, 0049); não é a distância pela estrada.
-- A sede começa no endereço do site (src/content/empresa.ts) com as coordenadas do centro do município;
-- o admin pode informar as coordenadas exatas, e a origem fica registrada. Nada é enviado a serviço externo.
-- Substitui as duas funções do filtro da 0049 mantendo as assinaturas e as chaves antigas.
begin;

alter table public.licitacao_municipios
  add column if not exists latitude numeric(8,5) check (latitude between -34 and 6),
  add column if not exists longitude numeric(8,5) check (longitude between -74 and -28);
update public.licitacao_municipios m set latitude = v.lat, longitude = v.lon
from (values
  (3300100, -22.9364, -44.3856),
  (3300159, -21.6523, -42.1347),
  (3300209, -22.7553, -42.2929),
  (3300225, -22.2354, -43.1215),
  (3300233, -22.7764, -41.9507),
  (3300258, -22.9215, -42.1685),
  (3300308, -22.4257, -43.913),
  (3300407, -22.5058, -44.1883),
  (3300456, -22.7287, -43.3776),
  (3300506, -22.1997, -42.3717),
  (3300605, -21.1235, -41.6832),
  (3300704, -22.7108, -42.0577),
  (3300803, -22.5161, -42.7284),
  (3300902, -21.4969, -41.9147),
  (3300936, -22.196, -41.6509),
  (3300951, -22.0438, -43.2557),
  (3301009, -21.7477, -41.4041),
  (3301108, -21.8684, -42.3339),
  (3301157, -21.5255, -41.5003),
  (3301207, -21.8954, -42.5664),
  (3301306, -22.4819, -42.1442),
  (3301405, -22.1366, -41.8466),
  (3301504, -22.0588, -42.3422),
  (3301603, -22.0556, -42.498),
  (3301702, -22.6325, -43.2996),
  (3301801, -22.5083, -43.6361),
  (3301850, -22.5835, -42.964),
  (3301876, -22.8275, -42.218),
  (3301900, -22.75, -42.8543),
  (3302007, -22.8301, -43.8133),
  (3302056, -21.4239, -41.6538),
  (3302106, -21.7269, -42.0822),
  (3302205, -21.2251, -41.894),
  (3302254, -22.4417, -44.5878),
  (3302270, -22.6619, -43.6058),
  (3302304, -21.2501, -42.1351),
  (3302403, -22.2956, -41.9771),
  (3302452, -22.024, -42.2735),
  (3302502, -22.6126, -43.113),
  (3302601, -22.9308, -44.0644),
  (3302700, -22.9152, -42.8168),
  (3302809, -22.5215, -43.7398),
  (3302858, -22.7993, -43.4523),
  (3302908, -22.5065, -43.4692),
  (3303005, -21.3956, -42.1522),
  (3303104, -21.0416, -41.9313),
  (3303203, -22.8211, -43.429),
  (3303302, -22.9151, -43.0547),
  (3303401, -22.3191, -42.501),
  (3303500, -22.6868, -43.5018),
  (3303609, -22.6179, -43.7215),
  (3303708, -22.182, -43.3043),
  (3303807, -23.1481, -44.707),
  (3303856, -22.367, -43.404),
  (3303906, -22.398, -43.1568),
  (3303955, -22.5433, -43.9975),
  (3304003, -22.6336, -43.9017),
  (3304102, -20.9066, -41.9696),
  (3304110, -22.4411, -44.326),
  (3304128, -22.3552, -44.2371),
  (3304144, -22.7254, -43.5849),
  (3304151, -22.1048, -41.4444),
  (3304201, -22.4406, -44.4853),
  (3304300, -22.735, -42.5881),
  (3304409, -22.7805, -44.0784),
  (3304508, -22.1599, -43.5387),
  (3304524, -22.4542, -41.9465),
  (3304557, -22.9255, -43.458),
  (3304607, -21.9696, -41.9135),
  (3304706, -21.5556, -42.1929),
  (3304755, -21.4167, -41.1357),
  (3304805, -21.6599, -41.787),
  (3304904, -22.8256, -42.9965),
  (3305000, -21.7823, -41.0808),
  (3305109, -22.7851, -43.3653),
  (3305133, -21.3708, -41.9493),
  (3305158, -22.1697, -42.9325),
  (3305208, -22.7884, -42.1261),
  (3305307, -21.8834, -42.1022),
  (3305406, -22.0241, -42.8228),
  (3305505, -22.8781, -42.5188),
  (3305554, -22.7555, -43.6986),
  (3305604, -22.5676, -42.4134),
  (3305703, -22.1071, -42.6642),
  (3305752, -22.7822, -42.7254),
  (3305802, -22.3141, -42.8734),
  (3305901, -22.1297, -42.155),
  (3306008, -22.1247, -43.1122),
  (3306107, -22.2342, -43.8575),
  (3306156, -20.8929, -41.8297),
  (3306206, -22.3586, -43.5697),
  (3306305, -22.4909, -44.0889)
) as v(codigo, lat, lon)
where m.codigo_ibge = v.codigo;

-- Distância em linha reta, em km.
create or replace function public.licitacao_distancia_km(p_lat1 numeric, p_lon1 numeric, p_lat2 numeric, p_lon2 numeric)
returns numeric language sql immutable set search_path = '' as $$
  select round((2 * 6371 * asin(sqrt(
    power(sin(radians((p_lat2 - p_lat1)::float8) / 2), 2)
    + cos(radians(p_lat1::float8)) * cos(radians(p_lat2::float8)) * power(sin(radians((p_lon2 - p_lon1)::float8) / 2), 2))))::numeric, 1)
$$;

create table if not exists public.licitacao_sede (
  id smallint primary key default 1 check (id = 1),
  endereco text not null check (endereco = btrim(endereco) and char_length(endereco) between 5 and 300),
  codigo_ibge integer not null references public.licitacao_municipios(codigo_ibge),
  -- Dentro do retângulo do estado do RJ: pega latitude e longitude trocadas.
  latitude numeric(9,6) not null check (latitude between -23.5 and -20.6),
  longitude numeric(9,6) not null check (longitude between -45 and -40.8),
  -- municipio: centro do município (IBGE); informada: coordenadas informadas pela Tyron.
  origem text not null check (origem in ('municipio', 'informada')),
  -- De onde vieram as coordenadas informadas (ex.: "Google Maps").
  fonte text check (fonte is null or (fonte = btrim(fonte) and char_length(fonte) between 2 and 120)),
  alterada_em timestamptz not null default now(),
  alterada_por uuid,
  check ((origem = 'informada') = (fonte is not null))
);
comment on table public.licitacao_sede is
  '2.073 · Sede da empresa (uma linha) para medir distâncias até as oportunidades; origem diz de onde vêm as coordenadas.';

-- Com origem "municipio", as coordenadas são sempre as do centro do município; registra quem alterou.
create or replace function public.licitacao_sede_ajustar()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.origem = 'municipio' then
    select m.latitude, m.longitude into new.latitude, new.longitude from public.licitacao_municipios m where m.codigo_ibge = new.codigo_ibge;
    new.fonte := null;
  end if;
  new.alterada_em := now();
  new.alterada_por := auth.uid();
  return new;
end;
$$;
drop trigger if exists ajustar on public.licitacao_sede;
create trigger ajustar before insert or update on public.licitacao_sede for each row execute function public.licitacao_sede_ajustar();

insert into public.licitacao_sede (id, endereco, codigo_ibge, latitude, longitude, origem)
select 1, 'Avenida Ator José Wilker, 600 · Barra Olímpica · Rio de Janeiro/RJ · CEP 22775-024', m.codigo_ibge, m.latitude, m.longitude, 'municipio'
from public.licitacao_municipios m where m.codigo_ibge = 3304557
on conflict (id) do nothing;

alter table public.licitacao_sede enable row level security;
revoke all on public.licitacao_sede from public, anon, authenticated;
grant select, update on public.licitacao_sede to authenticated;
grant select, insert, update on public.licitacao_sede to service_role;
drop policy if exists leitura_gestao on public.licitacao_sede;
create policy leitura_gestao on public.licitacao_sede for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));
drop policy if exists alteracao_admin on public.licitacao_sede;
create policy alteracao_admin on public.licitacao_sede for update to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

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
    elsif chave = 'raioKm' then
      -- Distância máxima da sede em km (2.077).
      if jsonb_typeof(v) <> 'number' or (v::text)::numeric not between 1 and 1000 then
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
  v_raio numeric; v_perto integer[];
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
  -- 2.077: municípios cujo centro (IBGE) fica até o raio da sede, em linha reta. Sem sede visível, nenhum.
  v_raio := (p_filtro->>'raioKm')::numeric;
  if v_raio is not null then
    select coalesce(array_agg(m.codigo_ibge), '{}') into v_perto
    from public.licitacao_municipios m cross join public.licitacao_sede s
    where public.licitacao_distancia_km(s.latitude, s.longitude, m.latitude, m.longitude) <= v_raio;
  end if;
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
      and (v_locais is null or exists (select 1 from public.licitacao_locais l where l.chave = o.chave and l.codigo_ibge = any (v_locais)))
      and (v_raio is null or exists (select 1 from public.licitacao_locais l where l.chave = o.chave and l.codigo_ibge = any (v_perto)));
end;
$$;

commit;
