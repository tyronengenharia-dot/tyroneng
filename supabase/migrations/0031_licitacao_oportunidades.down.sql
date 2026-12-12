-- Reverte 0031: visões voltam às definições das migrações 0024, 0025 e 0026.
begin;
drop trigger if exists sincronizar_atuais on public.licitacao_versoes_fonte;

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

create or replace view public.licitacao_consulta with (security_invoker=true) as
select c.chave, c.fontes, c.dados, c.atualizada,
  upper(trim(c.dados->>'municipio')) as localidade,
  upper(trim(c.dados->>'modalidade')) as modalidade,
  substring(c.dados->>'publicada' from '^([0-9]{4}-[0-9]{2})') as mes,
  c.municipio_unidade, c.ente_informante, c.municipios_execucao
from public.licitacao_catalogo c;

create or replace view public.licitacao_fontes_revisao with (security_invoker=true) as
select case when fonte='PNCP' then identificador
            else coalesce(dados->>'controlePncp', fonte||':'||identificador) end chave,
       fonte, identificador, observada_em
from (select distinct on (fonte,identificador) fonte,identificador,observada_em,dados
      from public.licitacao_versoes_fonte order by fonte,identificador,observada_em desc) atuais;

create or replace view public.licitacao_evidencias_execucao with (security_invoker=true) as
select case when v.fonte='PNCP' then v.identificador
            else coalesce(v.dados->>'controlePncp', v.fonte||':'||v.identificador) end as chave,
       e.fonte, e.identificador, e.observada_em, e.codigo_ibge,
       m.nome || '/' || m.uf as municipio, e.documento, e.url_documento,
       e.trecho, e.pagina, e.item_documento, e.verificado_em, e.sha256
from public.licitacao_execucao_municipios e
join public.licitacao_versoes_fonte v using (fonte,identificador,observada_em)
join public.licitacao_municipios m using (codigo_ibge)
where not exists (
  select 1 from public.licitacao_versoes_fonte nova
  where nova.fonte=v.fonte and nova.identificador=v.identificador and nova.observada_em>v.observada_em
);

drop function if exists public.licitacao_sincronizar_atuais();
drop function if exists public.licitacao_recalcular_oportunidades(text[]);
drop table if exists public.licitacao_oportunidades;
drop table if exists public.licitacao_fonte_atual;
drop function if exists public.licitacao_numero(jsonb);
drop function if exists public.licitacao_instante(text);
drop function if exists public.licitacao_sem_acento(text);
drop function if exists public.licitacao_chave(text,text,jsonb);
commit;
