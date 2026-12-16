-- 1.039 · Eventos de alteração de certames: suspensão, revogação, anulação, reabertura e retificação.
-- Cada versão nova de um registro é comparada com a anterior da mesma fonte; a diferença em
-- situação oficial, prazo, abertura, valor ou objeto vira um evento. O ato oficial (justificativa
-- e documentos do histórico do PNCP) é anexado depois pelo coletor, em `ato`.
-- A carga inicial gera os eventos do histórico já gravado.
begin;

create table public.licitacao_eventos (
  id bigint generated always as identity primary key,
  fonte text not null,
  identificador text not null,
  observada_em timestamptz not null,
  -- Quando a mudança foi publicada na fonte (atualização da fonte; na falta, a observação).
  ocorrido_em timestamptz not null,
  tipo text not null check (tipo in ('suspensão', 'revogação', 'anulação', 'reabertura', 'retificação')),
  mudancas jsonb not null check (jsonb_typeof(mudancas) = 'array' and jsonb_array_length(mudancas) between 1 and 5),
  -- Atualização da fonte na versão anterior e na nova: janela em que o ato foi publicado.
  atualizada_antes text,
  atualizada_fonte text,
  ato jsonb check (ato is null or (jsonb_typeof(ato) = 'object' and pg_column_size(ato) <= 32768)),
  ato_consultado_em timestamptz,
  ato_tentativas smallint not null default 0 check (ato_tentativas between 0 and 10),
  ato_erro text check (length(ato_erro) <= 1000),
  unique (fonte, identificador, observada_em),
  foreign key (fonte, identificador, observada_em)
    references public.licitacao_versoes_fonte (fonte, identificador, observada_em) on delete cascade
);
create index licitacao_eventos_ocorrido on public.licitacao_eventos (ocorrido_em desc);
create index licitacao_eventos_sem_ato on public.licitacao_eventos (id desc) where ato_consultado_em is null;

alter table public.licitacao_eventos enable row level security;
revoke all on public.licitacao_eventos from public, anon, authenticated;
grant select on public.licitacao_eventos to authenticated;
grant select, insert, update, delete on public.licitacao_eventos to service_role;
create policy leitura_gestao on public.licitacao_eventos for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')));

-- Compara duas versões de um registro. Só compara campos presentes nas duas (versões antigas
-- sem situação oficial não geram evento) e ignora diferenças de formato: espaços e caixa no
-- objeto, dia quando um dos lados só tem a data, valor zero ou ausente.
create function public.licitacao_comparar_versoes(p_antes jsonb, p_depois jsonb, p_quando timestamptz)
returns table (tipo text, mudancas jsonb) language plpgsql stable set search_path = '' as $$
declare
  v_mud jsonb := '[]'::jsonb; v_tipo text; v_campo text;
  sa integer; sd integer; ta text; td text; a timestamptz; d timestamptz; mudou boolean;
  va numeric; vd numeric;
begin
  if p_antes is null or p_depois is null then return; end if;

  if coalesce(p_antes->>'situacaoId', '') ~ '^\d{1,4}$' and coalesce(p_depois->>'situacaoId', '') ~ '^\d{1,4}$' then
    sa := (p_antes->>'situacaoId')::integer; sd := (p_depois->>'situacaoId')::integer;
    if sa <> sd then
      v_mud := v_mud || jsonb_build_array(jsonb_build_object('campo', 'situacao',
        'anterior', coalesce(nullif(btrim(p_antes->>'situacao'), ''), sa::text),
        'novo', coalesce(nullif(btrim(p_depois->>'situacao'), ''), sd::text)));
      -- 1 divulgada, 2 revogada, 3 anulada, 4 suspensa.
      v_tipo := case when sd = 4 then 'suspensão' when sd = 2 then 'revogação' when sd = 3 then 'anulação'
                     when sd = 1 and sa in (2, 3, 4) then 'reabertura' end;
    end if;
  end if;

  foreach v_campo in array array['prazo', 'abertura'] loop
    ta := nullif(btrim(p_antes->>v_campo), ''); td := nullif(btrim(p_depois->>v_campo), '');
    a := public.licitacao_instante(ta); d := public.licitacao_instante(td);
    if a is not null and d is not null then
      mudou := case when length(ta) = 10 or length(td) = 10
        then (a at time zone 'America/Sao_Paulo')::date <> (d at time zone 'America/Sao_Paulo')::date
        else a <> d end;
      if mudou then
        v_mud := v_mud || jsonb_build_array(jsonb_build_object('campo', v_campo, 'anterior', ta, 'novo', td));
        -- Prazo já vencido quando a mudança foi publicada e que volta a correr: reabertura.
        if v_campo = 'prazo' and v_tipo is null and a <= p_quando and d > p_quando then v_tipo := 'reabertura'; end if;
      end if;
    end if;
  end loop;

  va := public.licitacao_numero(p_antes->'valor'); vd := public.licitacao_numero(p_depois->'valor');
  if va > 0 and vd > 0 and abs(va - vd) >= 0.01 then
    v_mud := v_mud || jsonb_build_array(jsonb_build_object('campo', 'valor', 'anterior', va, 'novo', vd));
  end if;

  ta := nullif(btrim(p_antes->>'objeto'), ''); td := nullif(btrim(p_depois->>'objeto'), '');
  if ta is not null and td is not null
     and lower(regexp_replace(ta, '\s+', ' ', 'g')) <> lower(regexp_replace(td, '\s+', ' ', 'g')) then
    v_mud := v_mud || jsonb_build_array(jsonb_build_object('campo', 'objeto', 'anterior', left(ta, 500), 'novo', left(td, 500)));
  end if;

  if jsonb_array_length(v_mud) = 0 then return; end if;
  tipo := coalesce(v_tipo, 'retificação'); mudancas := v_mud;
  return next;
end;
$$;

-- Eventos das versões informadas, cada uma contra a versão anterior do mesmo registro.
create function public.licitacao_gerar_eventos(p_versoes jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_total integer;
begin
  insert into public.licitacao_eventos (fonte, identificador, observada_em, ocorrido_em, tipo, mudancas, atualizada_antes, atualizada_fonte)
  select n.fonte, n.identificador, n.observada_em,
    coalesce(public.licitacao_instante(n.dados->>'atualizadaFonte'), n.observada_em),
    c.tipo, c.mudancas, ant.dados->>'atualizadaFonte', n.dados->>'atualizadaFonte'
  from jsonb_to_recordset(p_versoes) as x(fonte text, identificador text, observada_em timestamptz)
  join public.licitacao_versoes_fonte n using (fonte, identificador, observada_em)
  cross join lateral (
    select v.dados from public.licitacao_versoes_fonte v
    where v.fonte = n.fonte and v.identificador = n.identificador and v.observada_em < n.observada_em
    order by v.observada_em desc limit 1) ant
  cross join lateral public.licitacao_comparar_versoes(ant.dados, n.dados,
    coalesce(public.licitacao_instante(n.dados->>'atualizadaFonte'), n.observada_em)) c
  on conflict (fonte, identificador, observada_em) do nothing;
  get diagnostics v_total = row_count;
  return v_total;
end;
$$;

create function public.licitacao_eventos_novas_versoes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.licitacao_gerar_eventos(
    (select coalesce(jsonb_agg(jsonb_build_object('fonte', fonte, 'identificador', identificador, 'observada_em', observada_em)), '[]')
     from novas));
  return null;
end;
$$;
create trigger gerar_eventos after insert on public.licitacao_versoes_fonte
referencing new table as novas for each statement execute function public.licitacao_eventos_novas_versoes();

-- Eventos recentes dos certames que passam no filtro comum (2.006), um por certame, tipo e dia
-- (o mesmo ato chega pelo PNCP e pelo Compras.gov.br; prevalece o do PNCP, que tem o ato).
-- Favoritos do usuário primeiro.
create function public.licitacao_eventos_recentes(p_filtro jsonb default '{}'::jsonb, p_dias integer default 30,
  p_limite integer default 100)
returns table (id bigint, chave text, fonte text, tipo text, mudancas jsonb, ocorrido_em timestamptz,
  ato jsonb, ato_consultado_em timestamptz, favorito boolean, objeto text, orgao text, localidade text,
  modalidade text, situacao text, encerramento_em timestamptz, link text)
language sql stable security invoker set search_path = '' as $$
  with eventos as (
    select distinct on (a.chave, e.tipo, (e.ocorrido_em at time zone 'America/Sao_Paulo')::date)
      e.id, a.chave, e.fonte, e.tipo, e.mudancas, e.ocorrido_em, e.ato, e.ato_consultado_em
    from public.licitacao_eventos e
    join public.licitacao_fonte_atual a on a.fonte = e.fonte and a.identificador = e.identificador
    where e.ocorrido_em >= now() - make_interval(days => greatest(1, least(coalesce(p_dias, 30), 365)))
    order by a.chave, e.tipo, (e.ocorrido_em at time zone 'America/Sao_Paulo')::date,
      (e.fonte = 'PNCP') desc, jsonb_array_length(e.mudancas) desc, e.id desc
  )
  select ev.id, ev.chave, ev.fonte, ev.tipo, ev.mudancas, ev.ocorrido_em, ev.ato, ev.ato_consultado_em,
    f.chave is not null, o.objeto, o.orgao, o.localidade, o.modalidade, o.situacao, o.encerramento_em, o.link
  from eventos ev
  join public.licitacao_oportunidades_filtradas(p_filtro) o on o.chave = ev.chave
  left join public.licitacao_favoritos f on f.chave = ev.chave and f.usuario_id = (select auth.uid())
  order by f.chave is not null desc, ev.ocorrido_em desc, ev.id desc
  limit greatest(1, least(coalesce(p_limite, 100), 500));
$$;

-- Coletor: eventos do PNCP dos últimos 14 dias ainda sem ato consultado.
create function public.licitacao_eventos_sem_ato(p_limite integer default 40)
returns table (id bigint, identificador text, atualizada_antes text, atualizada_fonte text)
language sql stable set search_path = '' as $$
  select e.id, e.identificador, e.atualizada_antes, e.atualizada_fonte
  from public.licitacao_eventos e
  where e.fonte = 'PNCP' and e.ato_consultado_em is null and e.ato_tentativas < 3
    and e.observada_em > now() - interval '14 days'
  order by e.id desc limit greatest(1, least(coalesce(p_limite, 40), 200));
$$;

-- Coletor: grava o ato encontrado ({} quando o histórico não tem ato na janela) ou a falha.
create function public.licitacao_registrar_ato(p_id bigint, p_ato jsonb, p_erro text default null)
returns void language plpgsql set search_path = '' as $$
begin
  if p_erro is null and (p_ato is null or jsonb_typeof(p_ato) <> 'object') then
    raise exception 'Ato precisa ser um objeto.' using errcode = '22023';
  end if;
  if p_erro is not null then
    update public.licitacao_eventos set ato_tentativas = ato_tentativas + 1, ato_erro = left(p_erro, 1000) where id = p_id;
  else
    update public.licitacao_eventos set ato = p_ato, ato_consultado_em = now(), ato_erro = null where id = p_id;
  end if;
end;
$$;

revoke all on function public.licitacao_comparar_versoes(jsonb, jsonb, timestamptz), public.licitacao_gerar_eventos(jsonb),
  public.licitacao_eventos_novas_versoes(), public.licitacao_eventos_recentes(jsonb, integer, integer),
  public.licitacao_eventos_sem_ato(integer), public.licitacao_registrar_ato(bigint, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.licitacao_comparar_versoes(jsonb, jsonb, timestamptz),
  public.licitacao_eventos_recentes(jsonb, integer, integer) to authenticated, service_role;
grant execute on function public.licitacao_gerar_eventos(jsonb), public.licitacao_eventos_sem_ato(integer),
  public.licitacao_registrar_ato(bigint, jsonb, text) to service_role;

-- Carga inicial: eventos de todo o histórico já gravado.
select public.licitacao_gerar_eventos(
  (select coalesce(jsonb_agg(jsonb_build_object('fonte', fonte, 'identificador', identificador, 'observada_em', observada_em)), '[]')
   from public.licitacao_versoes_fonte));
commit;
