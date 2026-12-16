// Teste da migration 0073 (OB0.10, decisão D11: total = soma das linhas como aparecem) num
// Postgres embutido. Monta o esquema simulado da obra, aplica a cadeia do app do cliente
// (0048 … 0062) e a view do caixa (0009 + segurança da 0027), depois a 0073, a volta e a
// 0073 de novo. Compara o banco com a regra das telas (src/lib/totaisPlanilha.ts).
// Não toca no banco real. Rodar na raiz do projeto:
//   npx esbuild scripts/testes-obras/teste-0073.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-0073.mjs --format=esm && node .tmp-0073.mjs; rm -f .tmp-0073.mjs
import { abrirBanco } from './pglite'
import { readFileSync } from 'node:fs'
import { somaDasLinhas, totalDaLinha } from '@/lib/totaisPlanilha'

const MIG = 'supabase/migrations/'
const ler = (f: string) => readFileSync(MIG + f, 'utf8')
const db = await abrirBanco() // precisa do pacote: ver ./pglite.ts
let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const q = async <T = Record<string, unknown>>(sql: string, params?: unknown[]) => (await db.query<T>(sql, params)).rows
async function como<T>(papel: string, claims: object, fn: () => Promise<T>): Promise<T> {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false); set role ${papel};`)
  try { return await fn() } finally { await db.exec('reset role;') }
}
async function erro(p: Promise<unknown>) { try { await p; return null } catch (e) { return (e as { code?: string }).code ?? String(e) } }

const STAFF = '11111111-1111-1111-1111-111111111111'
const CLI = '22222222-2222-2222-2222-222222222222'
const staff = { sub: STAFF, role: 'authenticated', email: 'eng@tyron.com' }
const cliente = { sub: CLI, role: 'authenticated', email: 'cliente@x.com' }
const OBRA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const CONTA = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const [PV, PC, PA1, PA2, C1, C2, C3, B1, B2, B3] = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(id)

// ── Esquema: o mesmo do teste do app do cliente (scripts/testes-painel/teste-0048.mjs) ──
await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Storage do Supabase, só o necessário para as policies da 0054
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb, created_at timestamptz default now(), owner uuid);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated;

create table profiles (id uuid primary key, role text default 'viewer');
create table obras (id uuid primary key, name text, client text, location text, budget numeric, status text, start_date date, end_date date, description text, contrato jsonb default '{}', custo_real_espelho jsonb);
create table etapas (id uuid primary key default gen_random_uuid(), obra_id uuid, nome text, ordem int, data_inicio date, data_fim date, duracao_dias int, percentual_fisico numeric, percentual_financeiro numeric, valor numeric, status text);
create table diarios_obra (id uuid primary key default gen_random_uuid(), obra_id uuid, data date, numero int, clima_manha text, clima_tarde text, temperatura_max numeric, temperatura_min numeric, chuva_mm numeric, horas_improdutivas numeric, funcionarios jsonb, total_funcionarios int, servicos jsonb, ocorrencias text, observacoes text, fotos jsonb, responsavel_nome text, responsavel_cargo text);
-- Como no banco real: documentos = gerais da empresa (sem obra_id); documentos_obras = de cada obra
create table documentos (id uuid primary key default gen_random_uuid(), nome text, arquivo_url text, descricao text, status text, user_id uuid, created_at timestamptz default now());
create table documentos_obras (id uuid primary key default gen_random_uuid(), obra_id uuid, nome text, tipo text, url text, descricao text, tamanho_kb int, data_upload date, created_at timestamptz default now());
create table planilhas (id uuid primary key default gen_random_uuid(), obra_id uuid references obras(id), tipo text, aditivo_numero int, status text, aprovado_em timestamptz, aprovado_por uuid, fechado_em timestamptz);
create table planilha_categorias (id uuid primary key default gen_random_uuid(), obra_id uuid, planilha_id uuid, tipo text, nome text, ordem int);
create table planilha_itens (id uuid primary key default gen_random_uuid(), categoria_id uuid, obra_id uuid, planilha_id uuid, tipo text, codigo text, descricao text, quantidade numeric, unidade text, valor_unitario numeric, ordem int);
create table medicao_boletins (id uuid primary key default gen_random_uuid(), obra_id uuid, numero int, periodo text, data_medicao date, status text default 'rascunho', observacao text, conta_id uuid, data_pagamento date);
create table medicao_itens (id uuid primary key default gen_random_uuid(), boletim_id uuid, planilha_item_id uuid, quantidade numeric, valor_unitario numeric);
create table empresa_config (singleton boolean primary key default true, razao_social text, rt_nome text, rt_titulo text, rt_crea text);
create table venda_bdi (obra_id uuid primary key, lucro numeric);

create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('admin','gestor','funcionario')); $$;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated, service_role;

do $$ declare t text; begin
  foreach t in array array['profiles','obras','etapas','diarios_obra','documentos','documentos_obras','planilhas','planilha_categorias','planilha_itens','medicao_boletins','medicao_itens','empresa_config','venda_bdi'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('create policy equipe_tudo on %I for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
  end loop; end $$;
create policy perfil_proprio on profiles for select to authenticated using (id = auth.uid());

-- RPCs originais (sem checagem), como estão hoje
create function fechar_venda(p_obra_id uuid) returns void language plpgsql security definer as $$ begin update planilhas set status='fechada' where obra_id=p_obra_id and tipo='venda' and status='rascunho'; end $$;
create function aprovar_custo_planejado(p_obra_id uuid, p_aprovado_por uuid default null) returns void language plpgsql security definer as $$ begin null; end $$;
create function criar_aditivo(p_obra_id uuid) returns uuid language plpgsql security definer as $$ begin return null; end $$;
create function fechar_aditivo(p_planilha_id uuid) returns void language plpgsql security definer as $$ begin null; end $$;
create function criar_boletim_medicao(p_obra_id uuid, p_periodo text default null, p_data date default current_date) returns uuid language plpgsql security definer as $$ begin return null; end $$;
create function reabrir_custo_planejado(p_obra_id uuid, p_apagar_custo_real boolean default false) returns void language plpgsql security definer as $$ begin null; end $$;
`)

// Caixa (colunas que a 0009 usa), com RLS de equipe como no banco real
await db.exec(`
alter table medicao_boletins add column comprovante_url text, add column forma_pagamento text;
create table bancos_contas (id uuid primary key default gen_random_uuid(), nome text, tipo text, banco text, agencia text, numero_conta text, titular text, saldo_inicial numeric(14,2) not null default 0, cor text, ativo boolean default true, observacoes text, created_at timestamptz default now(), updated_at timestamptz default now());
create table bancos_movimentacoes (id uuid primary key default gen_random_uuid(), data date, tipo text, valor numeric(14,2), status text, conta_id uuid, obra_id uuid, categoria_id uuid, descricao text, anexo_url text, forma_pagamento text, beneficiario text, transferencia_id uuid);
create table custo_real_pagamentos (id uuid primary key default gen_random_uuid(), data date, valor numeric(14,2), status text, conta_id uuid, obra_id uuid, descricao text, comprovante_url text);
create table emprestimo_parcelas (id uuid primary key default gen_random_uuid(), numero int, data_pagamento date, valor_pago numeric(14,2), conta_id uuid, comprovante_url text, forma_pagamento text);
create table emprestimo_rateios (id uuid primary key default gen_random_uuid(), data date, valor numeric(14,2), status text, conta_id uuid, obra_id uuid, descricao text, comprovante_url text);
do $$ declare t text; begin
  foreach t in array array['bancos_contas','bancos_movimentacoes','custo_real_pagamentos','emprestimo_parcelas','emprestimo_rateios'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('create policy equipe_tudo on %I for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
  end loop; end $$;
`)

// Cadeia do app do cliente, como no banco real
for (const f of ['0048_obra_aberta_painel', '0051_obra_aberta_documentos', '0054_obra_fotos', '0055_obra_avisos',
  '0056_obra_entrega', '0057_obra_pessoas', '0060_obra_push', '0062_obra_documentos']) await db.exec(ler(f + '.sql'))

// View do caixa: o trecho da 0009 e a segurança da 0027
const v9 = ler('0009_caixa_unificado.sql')
const ini = v9.indexOf('drop view if exists bancos_contas_saldo;')
const fim = v9.indexOf('group by c.id;', ini) + 'group by c.id;'.length
ok(ini > 0 && fim > ini, 'trecho das views achado na 0009')
await db.exec(v9.slice(ini, fim))
await db.exec(`
grant select on movimentacoes_consolidadas to anon, authenticated, service_role;
grant select on bancos_contas_saldo        to anon, authenticated, service_role;
do $$ declare v text; begin
  foreach v in array array['bancos_contas_saldo', 'movimentacoes_consolidadas'] loop
    execute format('alter view public.%I set (security_invoker = true)', v);
    execute format('revoke all on public.%I from anon', v);
    execute format('grant select on public.%I to authenticated', v);
  end loop; end $$;
`)

// ── Dados: linhas com fração de centavo, onde as duas regras dão números diferentes ──
type Linha = { cat: string | null; plan: string; tipo: string; q: number; v: number; id?: string }
const linhas: Linha[] = [
  { id: id(101), cat: C1, plan: PV, tipo: 'venda', q: 1, v: 0.005 },
  { id: id(102), cat: C1, plan: PV, tipo: 'venda', q: 1, v: 0.005 },
  { id: id(103), cat: C1, plan: PV, tipo: 'venda', q: 1, v: 0.005 },
  { id: id(104), cat: C2, plan: PV, tipo: 'venda', q: 118.37, v: 92.235 },   // MAGARI: 10.917,86
  { id: id(105), cat: C2, plan: PV, tipo: 'venda', q: 22.6681, v: 48.3 },    // MAGARI: 1.094,87
  { id: id(106), cat: C2, plan: PV, tipo: 'venda', q: 45.3362, v: 16 },      // MAGARI: 725,38
  { cat: C3, plan: PC, tipo: 'custo_planejado', q: 1, v: 999.999 },          // custo: nunca vai ao cliente
  { cat: null, plan: PA1, tipo: 'aditivo', q: 1, v: 10.005 },                // aditivo fechado
  { cat: null, plan: PA2, tipo: 'aditivo', q: 1, v: 7.777 },                 // aditivo em rascunho: fora
]
const medicoes = [
  { b: B1, item: id(104), q: 0.5, v: 92.235 }, { b: B1, item: id(101), q: 1, v: 0.005 },                                   // pago
  { b: B2, item: id(101), q: 1, v: 0.005 }, { b: B2, item: id(102), q: 1, v: 0.005 }, { b: B2, item: id(105), q: 1.5, v: 48.3 }, // aprovado
  { b: B3, item: id(103), q: 1, v: 0.005 },                                                                                 // rascunho: fora
]
await db.exec(`
insert into profiles values ('${STAFF}', 'admin');
insert into obras (id, name) values ('${OBRA}', 'Obra do teste');
insert into obra_painel (obra_id, ativo) values ('${OBRA}', true);
insert into bancos_contas (id, nome) values ('${CONTA}', 'Conta da obra');
insert into planilhas (id, obra_id, tipo, status, aditivo_numero) values
  ('${PV}', '${OBRA}', 'venda', 'fechada', null), ('${PC}', '${OBRA}', 'custo_planejado', 'aprovada', null),
  ('${PA1}', '${OBRA}', 'aditivo', 'fechada', 1), ('${PA2}', '${OBRA}', 'aditivo', 'rascunho', 2);
insert into planilha_categorias (id, obra_id, planilha_id, tipo, nome, ordem) values
  ('${C1}', '${OBRA}', '${PV}', 'venda', 'Meio centavo', 1), ('${C2}', '${OBRA}', '${PV}', 'venda', 'Itens da MAGARI', 2),
  ('${C3}', '${OBRA}', '${PC}', 'custo_planejado', 'Custo', 1);
insert into planilha_itens (id, categoria_id, obra_id, planilha_id, tipo, codigo, descricao, quantidade, unidade, valor_unitario, ordem) values
${linhas.map((l, i) => `  (${l.id ? `'${l.id}'` : 'gen_random_uuid()'}, ${l.cat ? `'${l.cat}'` : 'null'}, '${OBRA}', '${l.plan}', '${l.tipo}', 'I${i}', 'item ${i}', ${l.q}, 'un', ${l.v}, ${i})`).join(',\n')};
insert into medicao_boletins (id, obra_id, numero, status, data_medicao, data_pagamento, conta_id) values
  ('${B1}', '${OBRA}', 1, 'pago', '2026-11-01', '2026-11-05', '${CONTA}'),
  ('${B2}', '${OBRA}', 2, 'aprovado', '2026-12-01', null, '${CONTA}'),
  ('${B3}', '${OBRA}', 3, 'rascunho', '2026-12-10', null, null);
insert into medicao_itens (boletim_id, planilha_item_id, quantidade, valor_unitario) values
${medicoes.map(m => `  ('${m.b}', '${m.item}', ${m.q}, ${m.v})`).join(',\n')};
`)

// ── O que a tela mostra (regra das telas) e o que o banco somava antes ──
const it = (ls: { q: number; v: number }[]) => ls.map(l => ({ quantidade: l.q, valor_unitario: l.v }))
const exato = (ls: { q: number; v: number }[]) => ls.reduce((s, l) => s + l.q * l.v, 0)
const venda = linhas.filter(l => l.tipo === 'venda'), aditivo = linhas.filter(l => l.plan === PA1)
const doBoletim = (b: string) => medicoes.filter(m => m.b === b)
const tela = {
  contratado_inicial: somaDasLinhas(it(venda)),
  aditivos: somaDasLinhas(it(aditivo)),
  contratado: somaDasLinhas(it([...venda, ...aditivo])),
  medido: somaDasLinhas(it([...doBoletim(B1), ...doBoletim(B2)])),
  pago: somaDasLinhas(it(doBoletim(B1))),
  b1: somaDasLinhas(it(doBoletim(B1))),
  b2: somaDasLinhas(it(doBoletim(B2))),
  c1: somaDasLinhas(it(venda.filter(l => l.cat === C1))),
  c2: somaDasLinhas(it(venda.filter(l => l.cat === C2))),
  c1_medido: somaDasLinhas(it(medicoes.filter(m => m.b !== B3 && [id(101), id(102), id(103)].includes(m.item)))),
}
ok(tela.contratado_inicial === 12738.14 && tela.aditivos === 10.01 && tela.b1 === 46.13 && tela.b2 === 72.47,
  `regra das telas: Venda 12.738,14, aditivo 10,01, boletim 1 = 46,13, boletim 2 = 72,47`)
ok(totalDaLinha(1, 0.005) === 0.01, 'cada linha de meio centavo aparece como 0,01')

const perto = (a: unknown, b: number) => Math.abs(Number(a) - b) < 1e-9
type Fin = { contratado_inicial: number; aditivos: number; contratado: number; medido: number; pago: number
  categorias: { nome: string; contratado: number; medido: number }[]; aditivos_lista: { valor: number }[]; boletins: { numero: number; valor: number }[] }
const financeiro = async () => (await como('authenticated', staff, () => q<{ p: { financeiro: Fin } }>(`select painel_obra('${OBRA}') as p`)))[0].p.financeiro
const avisos = async () => (await como('authenticated', staff, () => q<{ a: { medicoes: { numero: number; valor: number }[] }[] }>(`select painel_avisos_pendentes('${OBRA}', false) as a`)))[0].a[0].medicoes
const caixa = async (claims = staff) => como('authenticated', claims, () => q<{ origem_id: string; valor: string }>(`select origem_id, valor from movimentacoes_consolidadas where origem = 'medicao' order by origem_id`))
const saldo = async () => (await como('authenticated', staff, () => q<{ saldo_atual: string; saldo_previsto: string }>(`select saldo_atual, saldo_previsto from bancos_contas_saldo where id = '${CONTA}'`)))[0]
const snapshot = async () => ({
  obra: (await q<{ d: string }>(`select pg_get_functiondef('public.painel_obra(uuid)'::regprocedure) as d`))[0].d,
  avisos: (await q<{ d: string }>(`select pg_get_functiondef('public.painel_avisos_pendentes(uuid, boolean)'::regprocedure) as d`))[0].d,
  view: (await q<{ d: string }>(`select pg_get_viewdef('public.movimentacoes_consolidadas'::regclass) as d`))[0].d,
})
async function seguranca(etapa: string) {
  const [v] = await q<{ reloptions: string[] | null }>(`select reloptions from pg_class where oid = 'public.movimentacoes_consolidadas'::regclass`)
  ok((v.reloptions ?? []).includes('security_invoker=true'), `${etapa}: a view do caixa segue com security_invoker`)
  const [p] = await q<Record<string, boolean>>(`select
      has_table_privilege('anon', 'public.movimentacoes_consolidadas', 'select') as anon_view,
      has_table_privilege('authenticated', 'public.movimentacoes_consolidadas', 'select') as auth_view,
      has_function_privilege('anon', 'public.painel_obra(uuid)', 'execute') as anon_obra,
      has_function_privilege('authenticated', 'public.painel_obra(uuid)', 'execute') as auth_obra,
      has_function_privilege('anon', 'public.painel_avisos_pendentes(uuid, boolean)', 'execute') as anon_avisos,
      has_function_privilege('service_role', 'public.painel_avisos_pendentes(uuid, boolean)', 'execute') as srv_avisos`)
  ok(!p.anon_view && p.auth_view && !p.anon_obra && p.auth_obra && !p.anon_avisos && p.srv_avisos, `${etapa}: permissões iguais (anon fora; logado e serviço dentro)`)
  const f = await q<{ proname: string; prosecdef: boolean; proconfig: string[] }>(`select proname, prosecdef, proconfig from pg_proc where proname in ('painel_obra', 'painel_avisos_pendentes')`)
  ok(f.length === 2 && f.every(x => x.prosecdef && (x.proconfig ?? []).some(c => c.startsWith('search_path='))), `${etapa}: funções seguem security definer com search_path fixo`)
  ok((await caixa(cliente)).length === 0, `${etapa}: cliente sem acesso não vê nada do caixa (a RLS vale na view)`)
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_obra('${OBRA}')`)))) === '42501', `${etapa}: cliente sem acesso não abre o painel da obra`)
}

// ── Antes da 0073: o banco soma a conta sem arredondar as linhas ──
const antes = await snapshot()
let f = await financeiro()
ok(perto(f.contratado_inicial, exato(venda)) && !perto(f.contratado_inicial, tela.contratado_inicial),
  `antes: app do cliente mostra Venda ${f.contratado_inicial} (a tela mostra ${tela.contratado_inicial})`)
const caixaAntes = await caixa()
ok(caixaAntes.length === 2 && perto(caixaAntes[0].valor, exato(doBoletim(B1))), `antes: caixa recebe ${caixaAntes[0]?.valor} do boletim 1 (a tela mostra ${tela.b1})`)
const saldoAntes = await saldo()
ok(saldoAntes.saldo_atual === '46.12', `antes: saldo da conta ${saldoAntes.saldo_atual} (o boletim pago mostra ${tela.b1})`)
await seguranca('antes')

// ── 0073 ──
const up = ler('0073_total_soma_das_linhas.sql')
const down = ler('0073_total_soma_das_linhas.down.sql')
await db.exec(up)
await db.exec(up)
ok(true, '0073 aplicada duas vezes (idempotente)')

async function conferirNovo(etapa: string) {
  const g = await financeiro()
  ok(perto(g.contratado_inicial, tela.contratado_inicial) && perto(g.aditivos, tela.aditivos) && perto(g.contratado, tela.contratado),
    `${etapa}: app do cliente = tela no contratado (${g.contratado_inicial} + ${g.aditivos} = ${g.contratado})`)
  ok(perto(g.medido, tela.medido) && perto(g.pago, tela.pago), `${etapa}: medido ${g.medido} e pago ${g.pago} = tela`)
  const cat = Object.fromEntries(g.categorias.map(c => [c.nome, c]))
  ok(perto(cat['Meio centavo'].contratado, tela.c1) && perto(cat['Itens da MAGARI'].contratado, tela.c2) && perto(cat['Meio centavo'].medido, tela.c1_medido),
    `${etapa}: por categoria = tela (${cat['Meio centavo'].contratado}, ${cat['Itens da MAGARI'].contratado}; medido ${cat['Meio centavo'].medido})`)
  ok(g.aditivos_lista.length === 1 && perto(g.aditivos_lista[0].valor, tela.aditivos), `${etapa}: aditivo fechado = ${g.aditivos_lista[0]?.valor}; rascunho fora`)
  ok(g.boletins.map(b => `${b.numero}:${b.valor}`).join(' ') === `2:${tela.b2} 1:${tela.b1}`, `${etapa}: boletins aprovados e pagos = tela; rascunho fora`)
  const a = await avisos()
  ok(a.map(m => `${m.numero}:${m.valor}`).join(' ') === `1:${tela.b1} 2:${tela.b2}`, `${etapa}: e-mail de avisos com o valor da tela (${a.map(m => m.valor).join(' e ')})`)
  const c = await caixa()
  ok(c.length === 2 && perto(c[0].valor, tela.b1) && perto(c[1].valor, tela.b2), `${etapa}: caixa recebe ${c[0]?.valor} e ${c[1]?.valor}; rascunho fora`)
  const s = await saldo()
  ok(s.saldo_atual === '46.13' && s.saldo_previsto === '118.60', `${etapa}: saldo da conta ${s.saldo_atual} (previsto ${s.saldo_previsto}) = boletins da tela`)
}
await conferirNovo('depois')
await seguranca('depois')
const depois = await snapshot()
ok(depois.obra !== antes.obra && depois.avisos !== antes.avisos && depois.view !== antes.view, 'as três definições mudaram')
const diferencas = (a: string, b: string) => a.split('\n').filter((l, i) => l !== b.split('\n')[i]).length
ok(diferencas(antes.obra, depois.obra) === 8 && diferencas(antes.avisos, depois.avisos) === 1 && diferencas(antes.view, depois.view) === 1,
  'só as linhas das somas mudaram: 8 em painel_obra, 1 em painel_avisos_pendentes, 1 na view do caixa')

// ── Volta ──
await db.exec(down)
const voltou = await snapshot()
ok(voltou.obra === antes.obra, 'volta: painel_obra igual à da 0062')
ok(voltou.avisos === antes.avisos, 'volta: painel_avisos_pendentes igual à da 0055')
ok(voltou.view === antes.view, 'volta: view do caixa igual à da 0009')
f = await financeiro()
ok(perto(f.contratado_inicial, exato(venda)) && (await saldo()).saldo_atual === '46.12', 'volta: números voltam aos de antes')
await seguranca('volta')

// ── 0073 de novo depois da volta ──
await db.exec(up)
await conferirNovo('reaplicada')
await seguranca('reaplicada')

await db.close()
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
