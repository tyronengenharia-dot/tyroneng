begin;
alter table public.licitacao_execucao_municipios
  add column documento text not null check (btrim(documento) <> ''),
  add column url_documento text not null check (url_documento ~ '^https://[^[:space:]]+$'),
  add column trecho text not null check (btrim(trecho) <> ''),
  add column pagina integer check (pagina > 0),
  add column item_documento text check (btrim(item_documento) <> ''),
  add column verificado_em timestamptz not null,
  add column sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  add constraint execucao_localizador check (pagina is not null or item_documento is not null);

-- Evidências antigas continuam na tabela para auditoria. O catálogo usa a
-- mesma versão corrente da fonte adotada pela visão de locais da migração 0024.
create view public.licitacao_evidencias_execucao with (security_invoker=true) as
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
revoke all on public.licitacao_evidencias_execucao from public, anon, authenticated;
grant select on public.licitacao_evidencias_execucao to authenticated, service_role;
commit;
