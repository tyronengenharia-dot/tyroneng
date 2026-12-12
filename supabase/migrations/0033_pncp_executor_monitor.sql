-- 1.056 · PNCP no executor com cursor e monitor lido da tabela única.
-- A tabela monitoramento_pncp deixa de ser gravada pelo código. Ela fica
-- preservada para a conferência de paridade e será removida em migração própria.
begin;

alter table public.licitacao_coletas drop constraint licitacao_coletas_fonte_check;
alter table public.licitacao_coletas add constraint licitacao_coletas_fonte_check
  check (fonte in ('PNCP','Compras.gov.br','TCE-RJ'));

-- Mesmo formato que o monitor já consome (ColetaPncp em src/lib/pncp.ts).
-- Executa com as permissões de quem chama: só admin e gestor leem as tabelas.
create function public.licitacao_monitor_pncp()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'atualizada', coalesce(
      (select max(c.concluida) from public.licitacao_coletas c where c.fonte = 'PNCP'),
      (select m.atualizada from public.monitoramento_pncp m where m.id)),
    'oportunidades', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.chave, 'objeto', o.objeto, 'orgao', o.orgao, 'cnpj', o.orgao_cnpj,
        'municipio', o.dados->>'municipio', 'modalidade', o.dados->>'modalidade',
        'valor', o.valor_estimado, 'publicada', o.publicada_em, 'abertura', o.abertura_em,
        'prazo', o.encerramento_em, 'link', o.link,
        'situacaoId', o.situacao_id, 'situacao', o.situacao, 'esfera', o.esfera, 'poder', o.poder,
        'uf', o.uf, 'codigoIbge', o.unidade_ibge, 'unidade', o.unidade, 'processo', o.processo,
        'numeroCompra', o.numero_compra, 'srp', o.srp, 'amparoLegal', o.amparo_legal,
        'modoDisputa', o.modo_disputa, 'instrumento', o.instrumento, 'plataforma', o.plataforma,
        'informacaoComplementar', o.dados->>'informacaoComplementar', 'atualizadaFonte', o.atualizada_fonte
      ) order by o.encerramento_em, o.chave)
      from public.licitacao_oportunidades o
      where o.fontes @> array['PNCP'] and o.encerramento_em > now() and (o.uf = 'RJ' or o.uf is null)
    ), '[]'::jsonb));
$$;
revoke all on function public.licitacao_monitor_pncp() from public, anon;
grant execute on function public.licitacao_monitor_pncp() to authenticated, service_role;

comment on table public.monitoramento_pncp is
  'Legado até 1.056: última coleta PNCP em JSON único. Não é mais gravada; manter só até a conferência de paridade.';
commit;
