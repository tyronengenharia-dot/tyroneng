-- 1.055 · Campos oficiais do PNCP e do Compras.gov.br no estado corrente.
-- Os coletores passam a gravar situação oficial, esfera, poder, UF, código IBGE
-- e nome da unidade, processo, número, SRP, amparo legal, modo de disputa,
-- instrumento, plataforma, informação complementar e data de atualização na fonte.
-- Registros já gravados ficam com esses campos nulos até a próxima coleta.
begin;

lock table public.licitacao_versoes_fonte in share row exclusive mode;

alter table public.licitacao_oportunidades
  add column situacao_id smallint,
  add column situacao text,
  add column esfera text,
  add column poder text,
  add column uf text,
  add column unidade_ibge integer check (unidade_ibge between 1000000 and 9999999),
  add column unidade text,
  add column processo text,
  add column numero_compra text,
  add column srp boolean,
  add column amparo_legal text,
  add column modo_disputa text,
  add column instrumento text,
  add column plataforma text,
  add column atualizada_fonte timestamptz;
create index licitacao_oportunidades_situacao on public.licitacao_oportunidades (situacao_id);
create index licitacao_oportunidades_esfera on public.licitacao_oportunidades (esfera);
create index licitacao_oportunidades_uf on public.licitacao_oportunidades (uf);
create index licitacao_oportunidades_unidade_ibge on public.licitacao_oportunidades (unidade_ibge);
create index licitacao_oportunidades_atualizada_fonte on public.licitacao_oportunidades (atualizada_fonte desc);

create or replace function public.licitacao_recalcular_oportunidades(p_chaves text[])
returns integer language plpgsql security definer set search_path = '' as $$
declare total integer;
begin
  if coalesce(cardinality(p_chaves), 0) = 0 then return 0; end if;

  delete from public.licitacao_oportunidades o
  where o.chave = any (p_chaves)
    and not exists (select 1 from public.licitacao_fonte_atual a where a.chave = o.chave);

  insert into public.licitacao_oportunidades as o (
    chave, fontes, dados, atualizada, primeira_observacao, municipio_unidade, ente_informante,
    objeto, orgao, orgao_cnpj, localidade, modalidade, valor_estimado,
    publicada_em, abertura_em, encerramento_em, mes, link, busca,
    situacao_id, situacao, esfera, poder, uf, unidade_ibge, unidade, processo, numero_compra,
    srp, amparo_legal, modo_disputa, instrumento, plataforma, atualizada_fonte)
  select r.chave, r.fontes, r.dados, r.atualizada, r.primeira, r.municipio_unidade, r.ente_informante,
    r.dados->>'objeto', r.dados->>'orgao',
    coalesce(r.cnpj, substring(r.chave from '^(\d{14})-1-')),
    upper(trim(r.dados->>'municipio')), upper(trim(r.dados->>'modalidade')),
    r.valor, r.publicada, r.abertura, r.prazo,
    substring(r.dados->>'publicada' from '^([0-9]{4}-[0-9]{2})'),
    r.dados->>'link',
    setweight(to_tsvector('portuguese', public.licitacao_sem_acento(r.dados->>'objeto')), 'A') ||
    setweight(to_tsvector('portuguese', public.licitacao_sem_acento(r.dados->>'orgao')), 'B') ||
    setweight(to_tsvector('portuguese', public.licitacao_sem_acento(r.informacao)), 'C'),
    case when r.situacao_id ~ '^\d{1,4}$' then r.situacao_id::smallint end, r.situacao,
    upper(r.esfera), upper(r.poder), upper(r.uf),
    case when r.unidade_ibge ~ '^\d{7}$' then r.unidade_ibge::integer end,
    r.unidade, r.processo, r.numero_compra,
    case r.srp when 'true' then true when 'false' then false end,
    r.amparo_legal, r.modo_disputa, r.instrumento, r.plataforma,
    public.licitacao_instante(r.atualizada_fonte)
  from (
    select a.chave,
      array_agg(a.fonte order by a.fonte) as fontes,
      (array_agg(v.dados - 'original' order by a.observada_em desc, a.fonte))[1] as dados,
      max(a.observada_em) as atualizada,
      min(p.primeira) as primeira,
      (array_agg(nullif(trim(v.dados->>'municipio'), '') order by a.observada_em desc, a.fonte)
        filter (where a.fonte in ('PNCP','Compras.gov.br') and nullif(trim(v.dados->>'municipio'), '') is not null))[1]
        as municipio_unidade,
      (array_agg(nullif(trim(v.dados->>'municipio'), '') order by a.observada_em desc, a.fonte)
        filter (where a.fonte = 'TCE-RJ'))[1] as ente_informante,
      -- Cada campo vem da fonte mais recente do certame que o informe.
      (array_agg(public.licitacao_numero(v.dados->'valor') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_numero(v.dados->'valor') is not null))[1] as valor,
      (array_agg(public.licitacao_instante(v.dados->>'publicada') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'publicada') is not null))[1] as publicada,
      (array_agg(public.licitacao_instante(v.dados->>'abertura') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'abertura') is not null))[1] as abertura,
      (array_agg(public.licitacao_instante(v.dados->>'prazo') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'prazo') is not null))[1] as prazo,
      (array_agg(c.cnpj order by a.observada_em desc, a.fonte) filter (where c.cnpj is not null))[1] as cnpj,
      (array_agg(c.situacao_id order by a.observada_em desc, a.fonte) filter (where c.situacao_id is not null))[1] as situacao_id,
      (array_agg(c.situacao order by a.observada_em desc, a.fonte) filter (where c.situacao is not null))[1] as situacao,
      (array_agg(c.esfera order by a.observada_em desc, a.fonte) filter (where c.esfera is not null))[1] as esfera,
      (array_agg(c.poder order by a.observada_em desc, a.fonte) filter (where c.poder is not null))[1] as poder,
      (array_agg(c.uf order by a.observada_em desc, a.fonte) filter (where c.uf is not null))[1] as uf,
      (array_agg(c.unidade_ibge order by a.observada_em desc, a.fonte) filter (where c.unidade_ibge is not null))[1] as unidade_ibge,
      (array_agg(c.unidade order by a.observada_em desc, a.fonte) filter (where c.unidade is not null))[1] as unidade,
      (array_agg(c.processo order by a.observada_em desc, a.fonte) filter (where c.processo is not null))[1] as processo,
      (array_agg(c.numero_compra order by a.observada_em desc, a.fonte) filter (where c.numero_compra is not null))[1] as numero_compra,
      (array_agg(c.srp order by a.observada_em desc, a.fonte) filter (where c.srp is not null))[1] as srp,
      (array_agg(c.amparo_legal order by a.observada_em desc, a.fonte) filter (where c.amparo_legal is not null))[1] as amparo_legal,
      (array_agg(c.modo_disputa order by a.observada_em desc, a.fonte) filter (where c.modo_disputa is not null))[1] as modo_disputa,
      (array_agg(c.instrumento order by a.observada_em desc, a.fonte) filter (where c.instrumento is not null))[1] as instrumento,
      (array_agg(c.plataforma order by a.observada_em desc, a.fonte) filter (where c.plataforma is not null))[1] as plataforma,
      (array_agg(c.informacao order by a.observada_em desc, a.fonte) filter (where c.informacao is not null))[1] as informacao,
      (array_agg(c.atualizada_fonte order by a.observada_em desc, a.fonte) filter (where c.atualizada_fonte is not null))[1] as atualizada_fonte
    from public.licitacao_fonte_atual a
    join public.licitacao_versoes_fonte v using (fonte, identificador, observada_em)
    cross join lateral (
      select
        substring(v.dados->>'cnpj' from '^(\d{14})$') as cnpj,
        nullif(btrim(v.dados->>'situacaoId'), '') as situacao_id,
        nullif(btrim(v.dados->>'situacao'), '') as situacao,
        nullif(btrim(v.dados->>'esfera'), '') as esfera,
        nullif(btrim(v.dados->>'poder'), '') as poder,
        nullif(btrim(v.dados->>'uf'), '') as uf,
        nullif(btrim(v.dados->>'codigoIbge'), '') as unidade_ibge,
        nullif(btrim(v.dados->>'unidade'), '') as unidade,
        nullif(btrim(v.dados->>'processo'), '') as processo,
        nullif(btrim(v.dados->>'numeroCompra'), '') as numero_compra,
        nullif(btrim(v.dados->>'srp'), '') as srp,
        nullif(btrim(v.dados->>'amparoLegal'), '') as amparo_legal,
        nullif(btrim(v.dados->>'modoDisputa'), '') as modo_disputa,
        nullif(btrim(v.dados->>'instrumento'), '') as instrumento,
        nullif(btrim(v.dados->>'plataforma'), '') as plataforma,
        nullif(btrim(v.dados->>'informacaoComplementar'), '') as informacao,
        nullif(btrim(v.dados->>'atualizadaFonte'), '') as atualizada_fonte
    ) c
    cross join lateral (
      select min(x.observada_em) as primeira from public.licitacao_versoes_fonte x
      where x.fonte = a.fonte and x.identificador = a.identificador
    ) p
    where a.chave = any (p_chaves)
    group by a.chave
  ) r
  order by r.chave
  on conflict (chave) do update set
    fontes = excluded.fontes, dados = excluded.dados, atualizada = excluded.atualizada,
    primeira_observacao = excluded.primeira_observacao, municipio_unidade = excluded.municipio_unidade,
    ente_informante = excluded.ente_informante, objeto = excluded.objeto, orgao = excluded.orgao,
    orgao_cnpj = excluded.orgao_cnpj, localidade = excluded.localidade, modalidade = excluded.modalidade,
    valor_estimado = excluded.valor_estimado, publicada_em = excluded.publicada_em,
    abertura_em = excluded.abertura_em, encerramento_em = excluded.encerramento_em,
    mes = excluded.mes, link = excluded.link, busca = excluded.busca,
    situacao_id = excluded.situacao_id, situacao = excluded.situacao, esfera = excluded.esfera,
    poder = excluded.poder, uf = excluded.uf, unidade_ibge = excluded.unidade_ibge, unidade = excluded.unidade,
    processo = excluded.processo, numero_compra = excluded.numero_compra, srp = excluded.srp,
    amparo_legal = excluded.amparo_legal, modo_disputa = excluded.modo_disputa,
    instrumento = excluded.instrumento, plataforma = excluded.plataforma,
    atualizada_fonte = excluded.atualizada_fonte;
  get diagnostics total = row_count;
  return total;
end;
$$;
revoke all on function public.licitacao_recalcular_oportunidades(text[]) from public, anon, authenticated;
grant execute on function public.licitacao_recalcular_oportunidades(text[]) to service_role;

-- Recalcula tudo; os campos novos ficam nulos até a próxima coleta de cada fonte.
select public.licitacao_recalcular_oportunidades(array(select chave from public.licitacao_oportunidades));
commit;
