-- 1.027 · Campos descartados na validação (ajustes), separados dos registros rejeitados.
-- Um registro com data impossível, valor fora da faixa ou CNPJ inválido é mantido sem
-- o campo; a contagem por motivo fica em licitacao_coletas.ajustes. As regras estão em
-- src/lib/licitacaoValidacao.ts. Execuções anteriores ficam nulas (não medidas).
begin;

alter table public.licitacao_coletas add column ajustes jsonb check (jsonb_typeof(ajustes) = 'object');
alter table public.licitacao_coletas alter column ajustes set default '{}'::jsonb;
comment on column public.licitacao_coletas.ajustes is 'Campos descartados por motivo, com o registro mantido: {"motivo": quantidade}. Nulo: execução anterior à 0037.';

-- Contagem por motivo: objeto de inteiros não negativos com motivos de 1 a 100 caracteres.
create function public.licitacao_validar_contagem(p jsonb, p_nome text)
returns void language plpgsql immutable set search_path = '' as $$
declare v_motivo text; v_quantidade jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception '% inválidas: objeto esperado', p_nome using errcode = '22023';
  end if;
  for v_motivo, v_quantidade in select * from jsonb_each(p) loop
    if length(v_motivo) not between 1 and 100 or jsonb_typeof(v_quantidade) <> 'number'
       or (v_quantidade::text)::numeric <> trunc((v_quantidade::text)::numeric) or (v_quantidade::text)::numeric < 0 then
      raise exception '% inválidas: %', p_nome, v_motivo using errcode = '22023';
    end if;
  end loop;
end;
$$;

-- Soma duas contagens por motivo; nulo conta como vazio.
create function public.licitacao_somar_contagem(a jsonb, b jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(motivo, total), '{}'::jsonb) from (
    select key as motivo, sum((value::text)::bigint) as total
    from (select * from jsonb_each(coalesce(a, '{}'::jsonb)) union all select * from jsonb_each(coalesce(b, '{}'::jsonb))) t
    group by key) somadas
$$;

drop function public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb);
create function public.confirmar_pagina_licitacoes(p_id bigint, p_cursor jsonb, p_proximo jsonb, p_itens jsonb,
  p_rejeicoes jsonb default '{}'::jsonb, p_ajustes jsonb default '{}'::jsonb)
returns boolean language plpgsql set search_path = '' as $$
declare
  execucao public.licitacao_coletas;
  v_inseridos integer; v_alterados integer; v_repetidos integer; v_rejeitados integer; v_gravadas integer;
  v_medida boolean;
begin
  perform public.licitacao_validar_contagem(p_rejeicoes, 'Rejeições');
  perform public.licitacao_validar_contagem(p_ajustes, 'Ajustes');

  select * into strict execucao from public.licitacao_coletas where id = p_id for update;
  if execucao.concluida is not null or execucao.cursor <> p_cursor then return false; end if;
  v_medida := not (execucao.inseridos is null and execucao.paginas > 0);

  with pagina as (
    select distinct on (item->>'id') item->>'id' as identificador, item as dados
    from jsonb_array_elements(p_itens) item
  ), comparada as (
    select pagina.*, anterior.dados as anterior, anterior.existe
    from pagina left join lateral (
      select v.dados, true as existe from public.licitacao_versoes_fonte v
      where v.fonte = execucao.fonte and v.identificador = pagina.identificador
      order by v.observada_em desc limit 1) anterior on true
  ), gravadas as (
    insert into public.licitacao_versoes_fonte(fonte, identificador, observada_em, dados)
    select execucao.fonte, identificador, statement_timestamp(), dados
    from comparada where dados is distinct from anterior
    returning 1
  )
  select count(*) filter (where existe is null),
         count(*) filter (where existe and dados is distinct from anterior),
         count(*) filter (where dados is not distinct from anterior)
           + jsonb_array_length(p_itens) - (select count(*) from pagina),
         (select count(*) from gravadas)
  into v_inseridos, v_alterados, v_repetidos, v_gravadas
  from comparada;
  if v_gravadas <> v_inseridos + v_alterados then
    raise exception 'Contagem divergente na confirmação da página';
  end if;

  select coalesce(sum((value::text)::integer), 0) into v_rejeitados from jsonb_each(p_rejeicoes);
  update public.licitacao_coletas set atualizada = now(), erro = null, paginas = paginas + 1,
    lidos = lidos + jsonb_array_length(p_itens),
    inseridos = case when v_medida then coalesce(inseridos, 0) + v_inseridos end,
    alterados = case when v_medida then coalesce(alterados, 0) + v_alterados end,
    repetidos = case when v_medida then coalesce(repetidos, 0) + v_repetidos end,
    rejeitados = case when v_medida then coalesce(rejeitados, 0) + v_rejeitados end,
    rejeicoes = case when v_medida then public.licitacao_somar_contagem(execucao.rejeicoes, p_rejeicoes) end,
    -- Mesma regra das contagens da 0036: execução que já tinha páginas sem medir ajustes segue nula.
    ajustes = case when not (execucao.ajustes is null and execucao.paginas > 0)
      then public.licitacao_somar_contagem(execucao.ajustes, p_ajustes) end,
    cursor = coalesce(p_proximo, cursor),
    concluida = case when p_proximo is null then now() end
  where id = p_id;
  return true;
end;
$$;
revoke all on function public.licitacao_validar_contagem(jsonb, text), public.licitacao_somar_contagem(jsonb, jsonb),
  public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.licitacao_validar_contagem(jsonb, text), public.licitacao_somar_contagem(jsonb, jsonb),
  public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
commit;
