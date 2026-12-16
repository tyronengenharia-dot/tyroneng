-- =============================================================================
-- REVERSÃO da 0027 — devolve o banco ao estado de 11/12/2026 (aberto ao anon).
-- Usar só se algo quebrar e não houver correção rápida.
--
-- As policies antigas das tabelas que estavam com RLS desligada NÃO são
-- recriadas: com a RLS desligada elas não tinham efeito nenhum. Desligar a RLS
-- de novo reproduz exatamente o comportamento anterior.
-- =============================================================================

begin;

-- Tabelas que estavam com RLS DESLIGADA
do $$
declare
  t text;
  tabelas text[] := array[
    'acervo_documentos', 'agenda', 'agenda_locais', 'agenda_pessoas', 'agenda_tipos',
    'auditoria_compras', 'autoridades', 'categorias_documentos', 'clientes', 'contratos',
    'cotacoes_fornecedor', 'diarios_obra', 'documento_arquivos', 'documento_historico',
    'documentos', 'documentos_obras', 'entregas', 'etapas', 'financeiro',
    'financial_records', 'folha_mensal', 'folha_pagamento', 'fornecedores', 'funcionarios',
    'insumos', 'licitacao_checklist', 'licitacoes', 'medicoes', 'memoria_calculo', 'obras',
    'pedidos_compra', 'pessoas_proximas', 'planilha_categorias', 'planilha_itens',
    'planilhas', 'profissionais', 'propostas', 'referencia_itens', 'referencia_versoes',
    'riscos', 'servico_insumos', 'servicos', 'solicitacoes_compra'
  ];
begin
  foreach t in array tabelas loop
    if to_regclass(format('public.%I', t)) is null then continue; end if;
    execute format('drop policy if exists equipe_tudo on public.%I', t);
    execute format('alter table public.%I disable row level security', t);
    execute format('grant all on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- Tabelas que estavam com RLS LIGADA e policy "anon_all" (using true)
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('bancos_categorias', 'bancos_categorias_anon_all'),
      ('bancos_contas', 'bancos_contas_anon_all'),
      ('bancos_movimentacoes', 'bancos_mov_anon_all'),
      ('custo_real_pagamentos', 'custo_real_pagamentos_anon_all'),
      ('empresa_config', 'empresa_config_anon_all'),
      ('emprestimo_documentos', 'emp_docs_anon_all'),
      ('emprestimo_garantias', 'emp_garantias_anon_all'),
      ('emprestimo_parcelas', 'emp_parcelas_anon_all'),
      ('emprestimo_rateios', 'emp_rateios_anon_all'),
      ('emprestimos', 'emprestimos_anon_all'),
      ('venda_bdi', 'venda_bdi_anon_all')
    ) as x(tabela, policy)
  loop
    if to_regclass(format('public.%I', r.tabela)) is null then continue; end if;
    execute format('drop policy if exists equipe_tudo on public.%I', r.tabela);
    execute format('drop policy if exists %I on public.%I', r.policy, r.tabela);
    execute format(
      'create policy %I on public.%I for all to anon, authenticated using (true) with check (true)',
      r.policy, r.tabela);
    execute format('grant all on public.%I to anon, authenticated', r.tabela);
  end loop;
end $$;

-- Tabelas que estavam com RLS LIGADA e SEM policy
do $$
declare
  t text;
begin
  foreach t in array array['materiais', 'medicao_boletins', 'medicao_itens'] loop
    if to_regclass(format('public.%I', t)) is null then continue; end if;
    execute format('drop policy if exists equipe_tudo on public.%I', t);
    execute format('grant all on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- profiles
drop policy if exists perfil_proprio_ou_equipe on public.profiles;
alter table public.profiles disable row level security;
grant all on public.profiles to anon, authenticated;

-- Views
do $$
declare
  v text;
begin
  foreach v in array array['acervo_alertas', 'bancos_contas_saldo', 'emprestimos_resumo',
                           'movimentacoes_consolidadas', 'servicos_custo'] loop
    if to_regclass(format('public.%I', v)) is null then continue; end if;
    execute format('alter view public.%I set (security_invoker = false)', v);
    execute format('grant all on public.%I to anon, authenticated', v);
  end loop;
end $$;

-- Funções
do $$
declare
  f record;
begin
  if to_regclass('bastidores.rls_0027_funcoes') is null then return; end if;
  for f in select assinatura from bastidores.rls_0027_funcoes loop
    begin
      execute format('grant execute on function %s to public, anon', f.assinatura);
    exception when undefined_function then
      raise notice 'função % não existe mais', f.assinatura;
    end;
  end loop;
end $$;

alter default privileges in schema public grant all on tables to anon;
alter default privileges in schema public grant execute on functions to anon;

drop table if exists bastidores.rls_0027_funcoes;
drop schema if exists bastidores;
drop function if exists public.is_staff();

commit;
