begin;

create table public.licitacao_coletas (
 id bigint generated always as identity primary key,
 fonte text not null check (fonte in ('Compras.gov.br','TCE-RJ')),
 referencia date not null,
 cursor jsonb not null default '{}',
 iniciada timestamptz not null default now(),
 atualizada timestamptz not null default now(),
 concluida timestamptz,
 paginas integer not null default 0,
 lidos integer not null default 0,
 erro text,
 unique (fonte, referencia)
);
create unique index licitacao_coletas_pendente on public.licitacao_coletas(fonte) where concluida is null;
alter table public.licitacao_coletas enable row level security;
revoke all on public.licitacao_coletas from anon, authenticated;
grant select on public.licitacao_coletas to authenticated;
grant select,insert,update on public.licitacao_coletas to service_role;
create policy leitura_gestao on public.licitacao_coletas for select to authenticated
using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','gestor')));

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

-- Uma linha por certame com vínculo oficial comprovado. Registros do TCE
-- mantêm identidade própria até existir evidência de correspondência.
create view public.licitacao_catalogo with (security_invoker=true) as
with atuais as (
 select distinct on (fonte,identificador) fonte,identificador,dados - 'original' as dados,observada_em
 from public.licitacao_versoes_fonte order by fonte,identificador,observada_em desc
), identificados as (
 select *,case when fonte='PNCP' then identificador
               else coalesce(dados->>'controlePncp',fonte||':'||identificador) end chave
 from atuais
)
select chave, array_agg(fonte order by fonte) fontes,
 (array_agg(dados order by observada_em desc,fonte))[1] dados,
 max(observada_em) atualizada from identificados group by chave;
revoke all on public.licitacao_catalogo from public,anon,authenticated;
grant select on public.licitacao_catalogo to authenticated,service_role;
commit;

