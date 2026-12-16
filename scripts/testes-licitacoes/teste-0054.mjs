// Teste da 0054 (2.067 · tarefas com responsável e vencimento) e das regras e do desenho da tela.
// Uso: node teste-0054.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, comoUsuario, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const FUNCIONARIO = '00000000-0000-0000-0000-000000000004'
const L1 = '00000000-0000-0000-0000-0000000000b1', L2 = '00000000-0000-0000-0000-0000000000b2'

const db = await criarBanco(repo, MIGRACOES_BASE)
await db.exec(`
  alter table auth.users add column raw_user_meta_data jsonb;
  update auth.users set raw_user_meta_data = '{"full_name": "Rodrigo Ramos"}' where id = '${ADMIN}';
  insert into auth.users values ('${FUNCIONARIO}', 'ana.souza@tyron.com', '{}');
  insert into public.profiles values ('${FUNCIONARIO}', 'funcionario');
  create function public.is_staff() returns boolean language sql stable security definer set search_path = '' as
    $$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','gestor','funcionario')) $$;
  grant execute on function public.is_staff() to authenticated;
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), titulo text not null,
    status text not null default 'analise', created_at timestamptz not null default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated;
  create policy equipe_tudo on public.licitacoes for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
  insert into public.licitacoes (id, titulo) values ('${L1}', 'Drenagem'), ('${L2}', 'Escola');`)
const subir = () => db.exec(migracao(repo, '0054_licitacao_tarefas.sql'))
await subir(); await subir()

const como = (sub, sql, params) => comoUsuario(db, sub, sub ? 'authenticated' : 'anon', () => db.query(sql, params))
const criar = (sub, campos) => {
  const c = { licitacao_id: L1, ...campos }
  const nomes = Object.keys(c)
  return como(sub, `insert into public.licitacao_tarefas (${nomes.join(', ')}) values (${nomes.map((_, i) => `$${i + 1}`).join(', ')}) returning *`, Object.values(c)).then(r => r.rows[0])
}
const alterar = (sub, id, sets, params = []) => como(sub, `update public.licitacao_tarefas set ${sets} where id = $1 returning *`, [id, ...params]).then(r => r.rows[0])

// Criar: equipe, quem cria é quem está logado, título aparado, conclusão ignorada, responsável só da equipe.
const t1 = await criar(FUNCIONARIO, { titulo: '  Pedir CND  ', responsavel: ADMIN, vence_em: '2026-12-18', concluida_em: '2026-01-01', concluida_por: ADMIN })
assert.equal(t1.titulo, 'Pedir CND'); assert.equal(t1.criada_por, FUNCIONARIO); assert.equal(t1.responsavel, ADMIN)
assert.equal(t1.vence_em, '2026-12-18'); assert.equal(t1.concluida_em, null); assert.equal(t1.concluida_por, null)
const t2 = await criar(ADMIN, { titulo: 'Visita técnica' })
assert.equal(t2.responsavel, null); assert.equal(t2.vence_em, null)
await assert.rejects(criar(FUNCIONARIO, { titulo: 'x', responsavel: SEM_PERFIL }), e => e.code === '23514' && /responsável precisa ser alguém da equipe/.test(e.message))
await assert.rejects(criar(FUNCIONARIO, { titulo: '   ' }), /check constraint/)
await assert.rejects(criar(FUNCIONARIO, { titulo: 'x'.repeat(301) }), /check constraint/)
await assert.rejects(criar(FUNCIONARIO, { titulo: 'em nome de outro', criada_por: ADMIN }), /row-level security/)
await assert.rejects(criar(SEM_PERFIL, { titulo: 'de fora' }), /row-level security/)
await assert.rejects(criar(null, { titulo: 'anônimo' }), /permission denied/)
assert.equal(await comoUsuario(db, SEM_PERFIL, 'authenticated', () => contar(db, 'select count(*)::int n from public.licitacao_tarefas')), 0)
console.log('criar: equipe, criador sempre quem está logado, título aparado de 1 a 300, nasce aberta, responsável só da equipe; fora da equipe não lê nem cria')

// Editar e concluir: qualquer pessoa da equipe; o banco grava quem concluiu e quando; reabrir limpa.
const e1 = await alterar(ADMIN, t1.id, `titulo = 'Pedir CND federal', responsavel = $2, vence_em = '2026-12-19', licitacao_id = $3, criada_por = $2, criada_em = '2020-01-01'`, [FUNCIONARIO, L2])
assert.equal(e1.titulo, 'Pedir CND federal'); assert.equal(e1.responsavel, FUNCIONARIO); assert.equal(e1.vence_em, '2026-12-19')
assert.equal(e1.licitacao_id, L1); assert.equal(e1.criada_por, FUNCIONARIO); assert.equal(new Date(e1.criada_em).getTime(), new Date(t1.criada_em).getTime())
await assert.rejects(alterar(ADMIN, t1.id, 'responsavel = $2', [SEM_PERFIL]), /responsável precisa/)
const c1 = await alterar(FUNCIONARIO, t1.id, `concluida_em = '2020-01-01', concluida_por = $2`, [ADMIN])
assert.ok(Date.now() - new Date(c1.concluida_em).getTime() < 60_000); assert.equal(c1.concluida_por, FUNCIONARIO)
const c2 = await alterar(ADMIN, t1.id, `concluida_em = now() + interval '1 day', titulo = 'Pedir CND federal e estadual'`)
assert.equal(new Date(c2.concluida_em).getTime(), new Date(c1.concluida_em).getTime()); assert.equal(c2.concluida_por, FUNCIONARIO)
const r1 = await alterar(ADMIN, t1.id, 'concluida_em = null')
assert.equal(r1.concluida_em, null); assert.equal(r1.concluida_por, null)
assert.equal(await comoUsuario(db, SEM_PERFIL, 'authenticated', () => db.query(`update public.licitacao_tarefas set titulo = 'x' returning id`)).then(r => r.rows.length), 0)
console.log('editar e concluir: toda a equipe; licitação, criador e criação preservados; conclusão gravada pelo banco (quem e quando), mantida em edições e limpa ao reabrir')

// Apagar: quem criou ou um admin.
assert.equal((await como(FUNCIONARIO, `delete from public.licitacao_tarefas where id = $1 returning id`, [t2.id])).rows.length, 0)
assert.equal((await como(ADMIN, `delete from public.licitacao_tarefas where id = $1 returning id`, [t2.id])).rows.length, 1)
const t3 = await criar(FUNCIONARIO, { titulo: 'rascunho' })
assert.equal((await como(FUNCIONARIO, `delete from public.licitacao_tarefas where id = $1 returning id`, [t3.id])).rows.length, 1)
const t4 = await criar(FUNCIONARIO, { titulo: 'do funcionário' })
assert.equal((await como(ADMIN, `delete from public.licitacao_tarefas where id = $1 returning id`, [t4.id])).rows.length, 1)
console.log('apagar: quem criou ou um admin')

// Equipe para escolher responsável.
const equipe = sub => como(sub, `select usuario, nome, papel from public.licitacao_equipe() order by usuario`).then(r => r.rows)
assert.deepEqual(await equipe(FUNCIONARIO), [{ usuario: ADMIN, nome: 'Rodrigo Ramos', papel: 'admin' }, { usuario: FUNCIONARIO, nome: 'ana.souza', papel: 'funcionario' }])
assert.deepEqual(await equipe(SEM_PERFIL), [])
await assert.rejects(equipe(null), /permission denied/)
console.log('equipe: admin, gestor e funcionário com nome (cadastro ou início do e-mail) e papel; só para a equipe')

// Cascata, reversão e reaplicação.
await db.exec(`select set_config('request.jwt.claim.sub', '', false)`)
await db.query(`insert into public.licitacao_tarefas (licitacao_id, titulo, criada_por) values ($1, 'vai junto', $2)`, [L2, ADMIN])
await db.query(`delete from public.licitacoes where id = $1`, [L2])
assert.equal(await contar(db, `select count(*)::int n from public.licitacao_tarefas where licitacao_id = $1`, [L2]), 0)
await db.exec(migracao(repo, '0054_licitacao_tarefas.down.sql')); await db.exec(migracao(repo, '0054_licitacao_tarefas.down.sql'))
assert.equal(await contar(db, `select count(*)::int n from pg_class where relname = 'licitacao_tarefas'`), 0)
await subir()
console.log('licitação apagada leva as tarefas; reversão repetível; reaplicação')

// Regras da tela.
const T = await carregarTs(repo)('src/lib/licitacaoTarefas.ts')
const hoje = '2026-12-14'
const p = (vence_em, concluida_em = null) => T.prazoTarefa({ vence_em, concluida_em }, hoje)
assert.deepEqual(p('2026-12-12'), { situacao: 'atrasada', texto: 'Atrasada há 2 dias' })
assert.deepEqual(p('2026-12-13'), { situacao: 'atrasada', texto: 'Atrasada há 1 dia' })
assert.deepEqual(p('2026-12-14'), { situacao: 'hoje', texto: 'Vence hoje' })
assert.deepEqual(p('2026-12-15'), { situacao: 'breve', texto: 'Vence amanhã' })
assert.deepEqual(p('2026-12-17'), { situacao: 'breve', texto: 'Vence 17/12' })
assert.deepEqual(p('2027-01-05'), { situacao: 'futura', texto: 'Vence 05/01' })
assert.deepEqual(p(null), { situacao: 'sem_prazo', texto: 'Sem prazo' })
assert.equal(p('2026-12-01', '2026-12-02T10:00:00Z').situacao, 'concluida')
assert.equal(T.hojeBrasilia(new Date('2026-12-15T02:30:00Z')), '2026-12-14')
const linhas = [
  { id: 1, titulo: 'a', vence_em: null, concluida_em: null, criada_em: '2026-12-01T00:00:00Z' },
  { id: 2, titulo: 'b', vence_em: '2026-12-20', concluida_em: null, criada_em: '2026-12-02T00:00:00Z' },
  { id: 3, titulo: 'c', vence_em: '2026-12-10', concluida_em: null, criada_em: '2026-12-03T00:00:00Z' },
  { id: 4, titulo: 'd', vence_em: '2026-12-10', concluida_em: '2026-12-05T00:00:00Z', criada_em: '2026-12-01T00:00:00Z' },
  { id: 5, titulo: 'e', vence_em: null, concluida_em: '2026-12-09T00:00:00Z', criada_em: '2026-12-01T00:00:00Z' },
]
const o = T.ordenarTarefas(linhas)
assert.deepEqual(o.abertas.map(t => t.id), [3, 2, 1]); assert.deepEqual(o.concluidas.map(t => t.id), [5, 4])
assert.deepEqual(T.resumoTarefas(linhas, hoje), { abertas: 3, atrasadas: 1, concluidas: 2 })
const eq = new Map([[ADMIN, 'Rodrigo Ramos']])
assert.deepEqual([null, FUNCIONARIO, ADMIN, SEM_PERFIL].map(id => T.nomeResponsavel(id, eq, FUNCIONARIO)), ['Sem responsável', 'Você', 'Rodrigo Ramos', 'Fora da equipe'])
assert.deepEqual(T.validarTarefa('  CND ', ''), { ok: true, titulo: 'CND', venceEm: null })
assert.deepEqual(T.validarTarefa('CND', '2026-12-18'), { ok: true, titulo: 'CND', venceEm: '2026-12-18' })
assert.equal(T.validarTarefa('  ', '').ok, false); assert.equal(T.validarTarefa('x'.repeat(301), '').ok, false); assert.equal(T.validarTarefa('x', '18/12').ok, false)
assert.match(T.mensagemErroTarefas({ code: 'PGRST205' }), /0054/)
assert.equal(T.mensagemErroTarefas({ code: '23514', message: 'O responsável precisa ser alguém da equipe.' }), 'O responsável precisa ser alguém da equipe.')
assert.match(T.mensagemErroTarefas({ code: '23514', message: 'violates check constraint' }), /1 a 300/)
const abertasPainel = [
  { id: 1, titulo: 'a', responsavel: FUNCIONARIO, vence_em: '2026-12-12', licitacao_id: 'x', licitacao: 'Drenagem' },
  { id: 2, titulo: 'b', responsavel: ADMIN, vence_em: '2026-12-21', licitacao_id: 'x', licitacao: 'Drenagem' },
  { id: 3, titulo: 'c', responsavel: FUNCIONARIO, vence_em: null, licitacao_id: 'y', licitacao: 'Escola' },
  { id: 4, titulo: 'd', responsavel: null, vence_em: '2026-12-22', licitacao_id: 'y', licitacao: 'Escola' },
  { id: 5, titulo: 'e', responsavel: null, vence_em: '2026-12-14', licitacao_id: 'y', licitacao: 'Escola' },
]
const quadro = T.painelTarefas(abertasPainel, hoje, FUNCIONARIO, 2)
assert.deepEqual({ ...quadro, lista: quadro.lista.map(t => t.id) }, { abertas: 5, atrasadas: 1, semana: 2, minhas: 2, lista: [1, 5], restantes: 1 })
assert.equal(T.painelTarefas(abertasPainel, hoje, null).minhas, 0)
assert.deepEqual([...T.contarPorLicitacao(abertasPainel, hoje)], [['x', { abertas: 2, atrasadas: 1 }], ['y', { abertas: 3, atrasadas: 0 }]])
console.log('Painel e Kanban: atrasadas, vencendo em 7 dias (até o mesmo dia da semana seguinte), suas abertas, lista pelo vencimento; contagem por licitação')
console.log('tela: prazo (atrasada, hoje, amanhã, em até 3 dias, futura, sem prazo, concluída) no dia de Brasília, ordem por vencimento, resumo, nomes e validação')

// Desenho (sem banco: "Carregando…").
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react'); globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const falsos = fileURLToPath(new URL('./falsos-tarefas/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'supabase.mjs', 'export const supabase = {}')
writeFileSync(falsos + 'role.mjs', 'export const useRole = () => ({ isAdmin: false })')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: {
  '@/lib/supabaseClient': falsos + 'supabase.mjs', '@/hooks/useRole': falsos + 'role.mjs', '@': `${repo}/src` } })
const { TarefasLicitacao } = await jiti.import(`${repo}/src/components/licitacoes/TarefasLicitacao.tsx`)
const html = renderToStaticMarkup(React.createElement(TarefasLicitacao, { licitacaoId: L1, meuId: FUNCIONARIO }))
assert.match(html, /<h2 id="tarefas-titulo"[^>]*>Tarefas<\/h2>/); assert.match(html, /Carregando…/)
assert.match(html, /<label for="nova-tarefa" class="sr-only">Nova tarefa<\/label>/)
assert.match(html, /<label for="nova-tarefa-resp" class="sr-only">Responsável<\/label><select id="nova-tarefa-resp"/)
assert.match(html, /<option value="" selected="">Sem responsável<\/option>/)
assert.match(html, /type="date"[^>]*min="\d{4}-\d{2}-\d{2}"/); assert.match(html, /aria-live="polite"/)
rmSync(falsos, { recursive: true, force: true })
console.log('caixa de tarefas: campo, responsável e vencimento com rótulos acessíveis; aviso falado')
console.log('OK — todos os testes passaram')
