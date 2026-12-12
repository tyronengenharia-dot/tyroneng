-- Reverte 0032: recálculo volta à versão da 0031 e as colunas novas são removidas.
begin;
lock table public.licitacao_versoes_fonte in share row exclusive mode;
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
    publicada_em, abertura_em, encerramento_em, mes, link, busca)
  select r.chave, r.fontes, r.dados, r.atualizada, r.primeira, r.municipio_unidade, r.ente_informante,
    r.dados->>'objeto', r.dados->>'orgao',
    coalesce(substring(r.dados->>'cnpj' from '^(\d{14})$'), substring(r.chave from '^(\d{14})-1-')),
    upper(trim(r.dados->>'municipio')), upper(trim(r.dados->>'modalidade')),
    coalesce(public.licitacao_numero(r.dados->'valor'), r.valor),
    coalesce(public.licitacao_instante(r.dados->>'publicada'), r.publicada),
    coalesce(public.licitacao_instante(r.dados->>'abertura'), r.abertura),
    coalesce(public.licitacao_instante(r.dados->>'prazo'), r.prazo),
    substring(r.dados->>'publicada' from '^([0-9]{4}-[0-9]{2})'),
    r.dados->>'link',
    setweight(to_tsvector('portuguese', public.licitacao_sem_acento(r.dados->>'objeto')), 'A') ||
    setweight(to_tsvector('portuguese', public.licitacao_sem_acento(r.dados->>'orgao')), 'B')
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
      -- Campo ausente na versão principal é completado pela fonte mais recente que o tenha.
      (array_agg(public.licitacao_numero(v.dados->'valor') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_numero(v.dados->'valor') is not null))[1] as valor,
      (array_agg(public.licitacao_instante(v.dados->>'publicada') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'publicada') is not null))[1] as publicada,
      (array_agg(public.licitacao_instante(v.dados->>'abertura') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'abertura') is not null))[1] as abertura,
      (array_agg(public.licitacao_instante(v.dados->>'prazo') order by a.observada_em desc, a.fonte)
        filter (where public.licitacao_instante(v.dados->>'prazo') is not null))[1] as prazo
    from public.licitacao_fonte_atual a
    join public.licitacao_versoes_fonte v using (fonte, identificador, observada_em)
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
    mes = excluded.mes, link = excluded.link, busca = excluded.busca;
  get diagnostics total = row_count;
  return total;
end;
$$;
revoke all on function public.licitacao_recalcular_oportunidades(text[]) from public, anon, authenticated;
grant execute on function public.licitacao_recalcular_oportunidades(text[]) to service_role;
alter table public.licitacao_oportunidades
  drop column situacao_id, drop column situacao, drop column esfera, drop column poder, drop column uf,
  drop column unidade_ibge, drop column unidade, drop column processo, drop column numero_compra, drop column srp,
  drop column amparo_legal, drop column modo_disputa, drop column instrumento, drop column plataforma,
  drop column atualizada_fonte;
select public.licitacao_recalcular_oportunidades(array(select chave from public.licitacao_oportunidades));
commit;
