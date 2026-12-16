-- 1.026 · Contagem por execução e fonte: inseridos, alterados, repetidos e rejeitados.
-- As contagens são calculadas na mesma transação que grava as versões da página,
-- então batem com licitacao_versoes_fonte. Execuções anteriores ficam nulas (não medidas).
begin;

alter table public.licitacao_coletas
  add column inseridos integer check (inseridos >= 0),
  add column alterados integer check (alterados >= 0),
  add column repetidos integer check (repetidos >= 0),
  add column rejeitados integer check (rejeitados >= 0),
  add column rejeicoes jsonb check (jsonb_typeof(rejeicoes) = 'object');
-- Só as execuções novas começam em zero; as antigas continuam nulas.
alter table public.licitacao_coletas
  alter column inseridos set default 0, alter column alterados set default 0,
  alter column repetidos set default 0, alter column rejeitados set default 0,
  alter column rejeicoes set default '{}'::jsonb;
-- Uma execução que já tinha páginas confirmadas antes desta migração continua nula
-- até o fim: somar só o restante daria um número parcial com cara de completo.
comment on column public.licitacao_coletas.inseridos is 'Identificadores novos para a fonte. Nulo: execução anterior à 0036.';
comment on column public.licitacao_coletas.alterados is 'Identificadores já conhecidos cuja versão mudou.';
comment on column public.licitacao_coletas.repetidos is 'Registros iguais à última versão, inclusive repetidos na mesma página.';
comment on column public.licitacao_coletas.rejeitados is 'Registros descartados antes da gravação; soma de rejeicoes.';
comment on column public.licitacao_coletas.rejeicoes is 'Rejeitados por motivo: {"motivo": quantidade}.';

-- Troca a assinatura: o parâmetro novo tem padrão, então o código publicado antes
-- desta migração continua chamando com quatro argumentos.
drop function public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb);
create function public.confirmar_pagina_licitacoes(p_id bigint, p_cursor jsonb, p_proximo jsonb, p_itens jsonb,
  p_rejeicoes jsonb default '{}'::jsonb)
returns boolean language plpgsql set search_path = '' as $$
declare
  execucao public.licitacao_coletas;
  v_inseridos integer; v_alterados integer; v_repetidos integer; v_rejeitados integer; v_gravadas integer;
  v_medida boolean;
  v_motivo text; v_quantidade jsonb;
begin
  if p_rejeicoes is null or jsonb_typeof(p_rejeicoes) <> 'object' then
    raise exception 'Rejeições inválidas: objeto esperado' using errcode = '22023';
  end if;
  for v_motivo, v_quantidade in select * from jsonb_each(p_rejeicoes) loop
    if length(v_motivo) not between 1 and 100 or jsonb_typeof(v_quantidade) <> 'number'
       or (v_quantidade::text)::numeric <> trunc((v_quantidade::text)::numeric) or (v_quantidade::text)::numeric < 0 then
      raise exception 'Rejeições inválidas: %', v_motivo using errcode = '22023';
    end if;
  end loop;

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
    rejeicoes = case when v_medida then (select coalesce(jsonb_object_agg(motivo, total), '{}'::jsonb) from (
      select motivo, sum(n) as total from (
        select key as motivo, (value::text)::bigint as n from jsonb_each(coalesce(execucao.rejeicoes, '{}'::jsonb))
        union all select key, (value::text)::bigint from jsonb_each(p_rejeicoes)) t
      group by motivo) somadas) end,
    cursor = coalesce(p_proximo, cursor),
    concluida = case when p_proximo is null then now() end
  where id = p_id;
  return true;
end;
$$;
revoke all on function public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb) to service_role;
commit;
