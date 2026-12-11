-- A atribuição do local de execução precisa de uma versão identificável da fonte.
begin;
create table public.licitacao_execucao_municipios (
  fonte text not null,
  identificador text not null,
  observada_em timestamptz not null,
  codigo_ibge integer not null references public.licitacao_municipios(codigo_ibge),
  primary key (fonte, identificador, observada_em, codigo_ibge),
  foreign key (fonte, identificador, observada_em)
    references public.licitacao_versoes_fonte(fonte, identificador, observada_em)
);
alter table public.licitacao_execucao_municipios enable row level security;
revoke all on public.licitacao_execucao_municipios from anon, authenticated;
grant select on public.licitacao_execucao_municipios to authenticated;
grant select, insert, update, delete on public.licitacao_execucao_municipios to service_role;
create policy leitura_gestao on public.licitacao_execucao_municipios for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));

create or replace view public.licitacao_catalogo with (security_invoker=true) as
with atuais as (
  select distinct on (fonte, identificador)
    fonte, identificador, observada_em, dados - 'original' as dados
  from public.licitacao_versoes_fonte
  order by fonte, identificador, observada_em desc
), identificados as (
  select *, case when fonte='PNCP' then identificador
    else coalesce(dados->>'controlePncp', fonte||':'||identificador) end as chave
  from atuais
), resumo as (
  select chave, array_agg(fonte order by fonte) as fontes,
    (array_agg(dados order by observada_em desc, fonte))[1] as dados,
    max(observada_em) as atualizada,
    (array_agg(nullif(trim(dados->>'municipio'),'') order by observada_em desc, fonte)
      filter (where fonte in ('PNCP','Compras.gov.br') and nullif(trim(dados->>'municipio'),'') is not null))[1] as municipio_unidade,
    (array_agg(nullif(trim(dados->>'municipio'),'') order by observada_em desc, fonte)
      filter (where fonte='TCE-RJ'))[1] as ente_informante
  from identificados group by chave
), locais as (
  select v.chave, array_agg(distinct (m.nome || '/' || m.uf) order by (m.nome || '/' || m.uf)) as municipios_execucao
  from public.licitacao_execucao_municipios e
  join identificados v using (fonte, identificador, observada_em)
  join public.licitacao_municipios m using (codigo_ibge)
  group by v.chave
)
select r.*, l.municipios_execucao from resumo r left join locais l using (chave);

-- Mantém a posição e o significado dos campos usados pelos filtros e indicadores atuais.
create or replace view public.licitacao_consulta with (security_invoker=true) as
select c.chave, c.fontes, c.dados, c.atualizada,
  upper(trim(c.dados->>'municipio')) as localidade,
  upper(trim(c.dados->>'modalidade')) as modalidade,
  substring(c.dados->>'publicada' from '^([0-9]{4}-[0-9]{2})') as mes,
  c.municipio_unidade, c.ente_informante, c.municipios_execucao
from public.licitacao_catalogo c;
commit;
