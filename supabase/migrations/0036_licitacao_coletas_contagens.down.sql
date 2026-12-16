-- Reverte 0036: volta a confirmação de página sem contagens (0020) e remove as colunas.
begin;
drop function public.confirmar_pagina_licitacoes(bigint, jsonb, jsonb, jsonb, jsonb);
-- O avanço do cursor e as versões da página são confirmados na mesma transação.
create function public.confirmar_pagina_licitacoes(p_id bigint, p_cursor jsonb, p_proximo jsonb, p_itens jsonb)
returns boolean language plpgsql set search_path='' as $$
declare execucao public.licitacao_coletas;
begin
 select * into strict execucao from public.licitacao_coletas where id=p_id for update;
 if execucao.concluida is not null or execucao.cursor <> p_cursor then return false; end if;
 insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados)
 select execucao.fonte, pagina.identificador,statement_timestamp(),pagina.dados
 from (select distinct on (item->>'id') item->>'id' identificador, item dados
       from jsonb_array_elements(p_itens) item) pagina
 left join lateral (select v.dados from public.licitacao_versoes_fonte v
   where v.fonte=execucao.fonte and v.identificador=pagina.identificador
   order by observada_em desc limit 1) anterior on true
 where pagina.dados is distinct from anterior.dados;
 update public.licitacao_coletas set atualizada=now(), erro=null, paginas=paginas+1,
 lidos=lidos+jsonb_array_length(p_itens), cursor=coalesce(p_proximo,cursor),
 concluida=case when p_proximo is null then now() end where id=p_id;
 return true;
end;
$$;
revoke all on function public.confirmar_pagina_licitacoes(bigint,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.confirmar_pagina_licitacoes(bigint,jsonb,jsonb,jsonb) to service_role;
alter table public.licitacao_coletas drop column inseridos, drop column alterados, drop column repetidos,
  drop column rejeitados, drop column rejeicoes;
commit;
