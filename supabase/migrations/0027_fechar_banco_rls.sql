-- =============================================================================
-- 0027 — Fechar o banco (Obra Aberta, Fase 1.5.02)
--
-- Situação em 11/12/2026 (levantada no SQL Editor):
--   * A maioria das tabelas está com RLS DESLIGADA: qualquer um com a anon key
--     (que vai no JavaScript do site) lê e grava tudo, sem login.
--   * As que têm RLS ligada usam policy `using (true)` para anon.
--   * As policies "por usuário" (auth.uid() = user_id) que existem em algumas
--     tabelas nunca valeram, porque a RLS delas está desligada.
--
-- O que esta migration faz:
--   1. Cria public.is_staff(): admin, gestor ou funcionário em profiles.role.
--   2. Em cada tabela do sistema: apaga as policies antigas, liga a RLS, tira
--      todo acesso do `anon` e cria UMA policy "equipe_tudo" (equipe logada lê e
--      grava tudo). Para a equipe o comportamento fica igual ao de hoje; quem
--      não está logado deixa de ver qualquer coisa.
--   3. profiles: cada usuário lê o próprio perfil; a equipe lê todos; ninguém
--      grava pelo app (papéis mudam só pelo painel do Supabase).
--   4. Views passam a respeitar a RLS (security_invoker) e saem do anon.
--   5. Funções: o anon perde EXECUTE; quem tinha acesso logado continua tendo.
--
-- NÃO mexe em: tabelas e views da Central de Licitações que já têm policy por
-- papel (licitacao_coletas, licitacao_execucao_municipios, licitacao_municipios,
-- licitacao_regioes_*, licitacao_revisoes_local, licitacao_versoes_fonte,
-- monitoramento_pncp, views licitacao_*), nem no storage (ver 0028).
--
-- Muda de comportamento (de propósito):
--   * materiais, medicao_boletins, medicao_itens tinham RLS ligada SEM policy,
--     ou seja, nem a equipe conseguia ler/gravar pelo app. Passam a funcionar
--     para a equipe.
--
-- Reverter: 0027_fechar_banco_rls.down.sql
-- Idempotente: pode rodar de novo sem erro.
-- =============================================================================

begin;

-- 1. Papel de equipe -----------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('admin', 'gestor', 'funcionario')
  );
$$;

revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated, service_role;

-- 2. Tabelas do sistema: só equipe logada --------------------------------------
do $$
declare
  t text;
  p record;
  tabelas text[] := array[
    'acervo_documentos', 'agenda', 'agenda_locais', 'agenda_pessoas', 'agenda_tipos',
    'auditoria_compras', 'autoridades', 'bancos_categorias', 'bancos_contas',
    'bancos_movimentacoes', 'categorias_documentos', 'clientes', 'contratos',
    'cotacoes_fornecedor', 'custo_real_pagamentos', 'diarios_obra', 'documento_arquivos',
    'documento_historico', 'documentos', 'documentos_obras', 'empresa_config',
    'emprestimo_documentos', 'emprestimo_garantias', 'emprestimo_parcelas',
    'emprestimo_rateios', 'emprestimos', 'entregas', 'etapas', 'financeiro',
    'financial_records', 'folha_mensal', 'folha_pagamento', 'fornecedores', 'funcionarios',
    'insumos', 'licitacao_checklist', 'licitacoes', 'materiais', 'medicao_boletins',
    'medicao_itens', 'medicoes', 'memoria_calculo', 'obras', 'pedidos_compra',
    'pessoas_proximas', 'planilha_categorias', 'planilha_itens', 'planilhas',
    'profissionais', 'propostas', 'referencia_itens', 'referencia_versoes', 'riscos',
    'servico_insumos', 'servicos', 'solicitacoes_compra', 'venda_bdi'
  ];
begin
  foreach t in array tabelas loop
    if to_regclass(format('public.%I', t)) is null then
      raise notice 'tabela % não existe, pulando', t;
      continue;
    end if;

    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;

    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy equipe_tudo on public.%I for all to authenticated '
      'using ((select public.is_staff())) with check ((select public.is_staff()))', t);
  end loop;
end $$;

-- 3. profiles --------------------------------------------------------------------
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'profiles' loop
    execute format('drop policy %I on public.profiles', p.policyname);
  end loop;
end $$;

alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;

create policy perfil_proprio_ou_equipe on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));

-- 4. Views: respeitar a RLS de quem consulta ------------------------------------
do $$
declare
  v text;
  views text[] := array[
    'acervo_alertas', 'bancos_contas_saldo', 'emprestimos_resumo',
    'movimentacoes_consolidadas', 'servicos_custo'
  ];
begin
  foreach v in array views loop
    if to_regclass(format('public.%I', v)) is null then
      raise notice 'view % não existe, pulando', v;
      continue;
    end if;
    execute format('alter view public.%I set (security_invoker = true)', v);
    execute format('revoke all on public.%I from anon', v);
    execute format('grant select on public.%I to authenticated', v);
  end loop;
end $$;

-- 5. Funções: anon perde EXECUTE, logado mantém o que tinha ---------------------
-- Guarda a lista num schema fora da API, para o script de reversão.
create schema if not exists bastidores;
revoke all on schema bastidores from public, anon, authenticated;

create table if not exists bastidores.rls_0027_funcoes (
  assinatura text primary key,
  authenticated_tinha boolean not null
);

do $$
declare
  f record;
begin
  for f in
    select p.oid, p.oid::regprocedure::text as assinatura
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and has_function_privilege('anon', p.oid, 'execute')
      and p.proname <> 'is_staff'
  loop
    insert into bastidores.rls_0027_funcoes (assinatura, authenticated_tinha)
    values (f.assinatura, has_function_privilege('authenticated', f.oid, 'execute'))
    on conflict (assinatura) do nothing;

    -- preserva o acesso logado antes de tirar o PUBLIC
    if has_function_privilege('authenticated', f.oid, 'execute') then
      execute format('grant execute on function %s to authenticated', f.assinatura);
    end if;
    execute format('revoke execute on function %s from public, anon', f.assinatura);
  end loop;
end $$;

-- Objetos novos criados pelo postgres no schema public não ganham mais acesso
-- automático do anon. (O EXECUTE global do PUBLIC em funções novas continua:
-- migrations futuras devem fazer `revoke execute ... from public, anon`.)
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon;

commit;
