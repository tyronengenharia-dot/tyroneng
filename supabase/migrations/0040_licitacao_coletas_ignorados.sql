-- 1.038 · Registros recebidos e deixados de fora por estarem fora do escopo do catálogo.
-- A fase de alterações do PNCP (consulta por data de atualização) só grava certames que o
-- catálogo já acompanha ou com prazo de proposta aberto; os demais são contados aqui, por
-- motivo, sem entrar na regra de página recusada. recebidos = lidos + rejeitados + ignorados.
begin;

alter table public.licitacao_coletas add column ignorados jsonb check (jsonb_typeof(ignorados) = 'object');
alter table public.licitacao_coletas alter column ignorados set default '{}'::jsonb;
comment on column public.licitacao_coletas.ignorados is 'Registros válidos fora do escopo do catálogo, por motivo. Nulo: execução anterior à 0040.';

drop function public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb, jsonb);
create function public.confirmar_pagina_licitacoes(p_id bigint, p_cursor jsonb, p_proximo jsonb, p_itens jsonb,
  p_rejeicoes jsonb default '{}'::jsonb, p_ajustes jsonb default '{}'::jsonb,
  p_ignorados jsonb default '{}'::jsonb)
returns boolean language plpgsql set search_path = '' as $$
declare
  execucao public.licitacao_coletas;
  v_inseridos integer; v_alterados integer; v_repetidos integer; v_rejeitados integer; v_gravadas integer;
  v_medida boolean;
begin
  perform public.licitacao_validar_contagem(p_rejeicoes, 'Rejeições');
  perform public.licitacao_validar_contagem(p_ajustes, 'Ajustes');
  perform public.licitacao_validar_contagem(p_ignorados, 'Ignorados');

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
    ignorados = case when not (execucao.ignorados is null and execucao.paginas > 0)
      then public.licitacao_somar_contagem(execucao.ignorados, p_ignorados) end,
    cursor = coalesce(p_proximo, cursor),
    concluida = case when p_proximo is null then now() end
  where id = p_id;
  return true;
end;
$$;
revoke all on function public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
commit;
