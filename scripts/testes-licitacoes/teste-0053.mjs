// Teste da 0053 (2.066 · notas e decisões com autoria; 2.071 · nomes no histórico) e da tela de Minhas
// licitações (linha do tempo, etapa no cabeçalho). Uso: node teste-0053.mjs C:/Projetos/TyronGestão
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
    status text not null default 'analise' check (status in ('analise','preparacao','enviada','ganhou','perdeu')),
    created_at timestamptz not null default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated;
  create policy equipe_tudo on public.licitacoes for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
  insert into public.licitacoes (id, titulo) values ('${L1}', 'Drenagem'), ('${L2}', 'Escola');`)
await db.exec(migracao(repo, '0043_licitacoes_resultado.sql'))
for (const m of ['0051_licitacao_etapas_kanban.sql', '0052_licitacao_mover_conflito.sql']) await db.exec(migracao(repo, m))
const subir = () => db.exec(migracao(repo, '0053_licitacao_notas.sql'))
await subir(); await subir()

const como = (sub, sql, params) => comoUsuario(db, sub, sub ? 'authenticated' : 'anon', () => db.query(sql, params))
const nota = (sub, lic, texto, tipo = 'nota') => como(sub, `insert into public.licitacao_notas (licitacao_id, tipo, texto) values ($1, $2, $3) returning *`, [lic, tipo, texto]).then(r => r.rows[0])

// Escrever: equipe, com autor = quem escreve, texto aparado.
const n1 = await nota(FUNCIONARIO, L1, '  Visita técnica dia 18/12  ')
assert.equal(n1.autor, FUNCIONARIO); assert.equal(n1.texto, 'Visita técnica dia 18/12'); assert.equal(n1.editada_em, null)
const n2 = await nota(ADMIN, L1, 'Vamos participar; teto 12%.', 'decisao')
assert.equal(n2.tipo, 'decisao')
await assert.rejects(nota(FUNCIONARIO, L1, '   '), /check constraint/)
await assert.rejects(nota(FUNCIONARIO, L1, 'x'.repeat(4001)), /check constraint/)
await assert.rejects(nota(FUNCIONARIO, L1, 'ok', 'ata'), /check constraint/)
await assert.rejects(como(FUNCIONARIO, `insert into public.licitacao_notas (licitacao_id, texto, autor) values ($1, 'em nome de outro', $2)`, [L1, ADMIN]), /row-level security/)
await assert.rejects(nota(SEM_PERFIL, L1, 'de fora'), /row-level security/)
await assert.rejects(nota(null, L1, 'anônimo'), /permission denied/)
assert.equal(await comoUsuario(db, SEM_PERFIL, 'authenticated', () => contar(db, 'select count(*)::int n from public.licitacao_notas')), 0)
assert.equal(await comoUsuario(db, FUNCIONARIO, 'authenticated', () => contar(db, 'select count(*)::int n from public.licitacao_notas')), 2)
console.log('escrever: equipe, autor sempre quem escreve, texto aparado, 1 a 4000 caracteres, nota ou decisão; fora da equipe não lê nem escreve')

// Editar: só o autor; autor, licitação e criação não mudam; editada_em marca a mudança.
const ed = (await como(FUNCIONARIO, `update public.licitacao_notas set texto = ' Visita técnica dia 19/12 ', autor = $2, licitacao_id = $3, criada_em = '2020-01-01'
  where id = $1 returning *`, [n1.id, ADMIN, L2])).rows[0]
assert.equal(ed.texto, 'Visita técnica dia 19/12'); assert.equal(ed.autor, FUNCIONARIO); assert.equal(ed.licitacao_id, L1)
assert.equal(new Date(ed.criada_em).getTime(), new Date(n1.criada_em).getTime()); assert.ok(ed.editada_em)
const mesmo = (await como(FUNCIONARIO, `update public.licitacao_notas set texto = texto where id = $1 returning editada_em`, [n1.id])).rows[0]
assert.equal(new Date(mesmo.editada_em).getTime(), new Date(ed.editada_em).getTime())
assert.equal((await como(FUNCIONARIO, `update public.licitacao_notas set texto = 'mudei a do admin' where id = $1 returning id`, [n2.id])).rows.length, 0)
assert.equal((await como(ADMIN, `update public.licitacao_notas set texto = 'admin mudando a da Ana' where id = $1 returning id`, [n1.id])).rows.length, 0)
console.log('editar: só quem escreveu (nem o admin edita a nota de outro); autor, licitação e data de criação preservados; "editada" só quando o texto ou o tipo muda')

// Apagar: o autor ou um admin.
assert.equal((await como(FUNCIONARIO, `delete from public.licitacao_notas where id = $1 returning id`, [n2.id])).rows.length, 0)
const n3 = await nota(FUNCIONARIO, L1, 'rascunho')
assert.equal((await como(FUNCIONARIO, `delete from public.licitacao_notas where id = $1 returning id`, [n3.id])).rows.length, 1)
const n4 = await nota(FUNCIONARIO, L2, 'nota da Ana na escola')
assert.equal((await como(ADMIN, `delete from public.licitacao_notas where id = $1 returning id`, [n4.id])).rows.length, 1)
console.log('apagar: quem escreveu ou um admin')

// Nomes de autores: equipe vê nome do cadastro ou o início do e-mail; fora da equipe, nada.
const autores = sub => como(sub, `select autor, nome from public.licitacao_autores($1) order by autor desc`, [[ADMIN, FUNCIONARIO]]).then(r => r.rows)
assert.deepEqual(await autores(FUNCIONARIO), [{ autor: FUNCIONARIO, nome: 'ana.souza' }, { autor: ADMIN, nome: 'Rodrigo Ramos' }])
assert.deepEqual(await autores(SEM_PERFIL), [])
await assert.rejects(autores(null), /permission denied/)
console.log('autores: nome do cadastro, senão o início do e-mail; só para a equipe')

// Apagar a licitação leva as notas; reversão e reaplicação.
await db.exec(`select set_config('request.jwt.claim.sub', '', false)`)
await db.query(`update public.licitacoes set etapa = 'orcamento' where id = $1`, [L1])
await db.query(`insert into public.licitacao_notas (licitacao_id, texto, autor) values ($1, 'vai junto', $2)`, [L2, ADMIN])
await db.query(`delete from public.licitacoes where id = $1`, [L2])
assert.equal(await contar(db, `select count(*)::int n from public.licitacao_notas where licitacao_id = $1`, [L2]), 0)
await db.exec(migracao(repo, '0053_licitacao_notas.down.sql')); await db.exec(migracao(repo, '0053_licitacao_notas.down.sql'))
assert.equal(await contar(db, `select count(*)::int n from pg_class where relname = 'licitacao_notas'`), 0)
assert.equal(await contar(db, `select count(*)::int n from public.licitacao_movimentacoes where licitacao_id = $1`, [L1]), 1)
await subir()
console.log('licitação apagada leva as notas; reversão repetível sem tocar no histórico da 0051; reaplicação')

// Regras da tela.
const H = await carregarTs(repo)('src/lib/licitacaoHistorico.ts')
const movs = [
  { id: 1, de: null, para: 'em_analise', motivo: null, autor: ADMIN, em: '2026-12-01T12:00:00Z' },
  { id: 2, de: 'em_analise', para: 'descartada', motivo: 'Fora da região', autor: FUNCIONARIO, em: '2026-12-14T20:00:00Z' },
  { id: 3, de: 'descartada', para: 'em_analise', motivo: null, autor: null, em: '2026-12-14T20:00:00Z' },
]
const notas = [{ id: 7, tipo: 'decisao', texto: 'Retomar', autor: ADMIN, criada_em: '2026-12-14T20:00:00Z', editada_em: null },
  { id: 5, tipo: 'nota', texto: 'Ligar para o órgão', autor: 'desconhecido', criada_em: '2026-12-10T09:00:00Z', editada_em: '2026-12-11T09:00:00Z' }]
const hist = H.montarHistorico(movs, notas, new Map([[ADMIN, 'Rodrigo Ramos']]), FUNCIONARIO)
assert.deepEqual(hist.map(i => i.chave), ['n7', 'm3', 'm2', 'n5', 'm1'])
assert.deepEqual(hist.map(i => i.autor), ['Rodrigo Ramos', 'Sistema', 'Você', 'Alguém da equipe', 'Rodrigo Ramos'])
assert.equal(hist[2].texto, 'De Em análise para Descartada'); assert.equal(hist[2].motivo, 'Fora da região'); assert.equal(hist[2].deMim, true)
assert.equal(hist[4].texto, 'Cadastrada em Em análise')
assert.equal(H.formatarQuando('2026-12-14T20:54:26Z'), '14/12/2026, 17:54')
assert.deepEqual(H.validarNota('  oi  '), { ok: true, texto: 'oi' })
assert.equal(H.validarNota('   ').ok, false); assert.equal(H.validarNota('x'.repeat(4001)).ok, false)
assert.match(H.mensagemErroNotas({ code: 'PGRST205' }), /0053/); assert.match(H.mensagemErroNotas({ code: '42501' }), /quem escreveu/)
console.log('tela: linha do tempo da mais recente, nota acima da movimentação do mesmo instante, "Você", "Sistema", motivo, horário de Brasília, validação')

// Cabeçalho com a etapa e o histórico desenhados (sem banco: o histórico mostra "Carregando…").
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react'); globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const falsos = fileURLToPath(new URL('./falsos-historico/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'supabase.mjs', 'export const supabase = {}')
writeFileSync(falsos + 'role.mjs', 'export const useRole = () => ({ isAdmin: false })')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: {
  '@/lib/supabaseClient': falsos + 'supabase.mjs', '@/hooks/useRole': falsos + 'role.mjs', '@': `${repo}/src` } })
const { LicitacaoTopbar } = await jiti.import(`${repo}/src/components/licitacoes/LicitacaoTopbar.tsx`)
const { HistoricoLicitacao } = await jiti.import(`${repo}/src/components/licitacoes/HistoricoLicitacao.tsx`)
const lic = { id: L1, titulo: 'Drenagem', orgao: 'PREFEITURA', status: 'analise', oportunidadeChave: null, etapa: 'analise_tecnica',
  etapaDesde: new Date(Date.now() - 2.5 * 86_400_000).toISOString(), checklist: [] }
const nada = () => {}
const topo = renderToStaticMarkup(React.createElement(LicitacaoTopbar, { lic, onStatusChange: nada, onEtapaChange: async () => null, onEdit: nada }))
assert.match(topo, /<label for="etapa-licitacao" class="sr-only">Etapa no Kanban<\/label><select id="etapa-licitacao"/)
assert.match(topo, /<option value="analise_tecnica" selected="">Análise técnica<\/option>/)
assert.equal([...topo.matchAll(/<optgroup /g)].length, 5); assert.equal([...topo.matchAll(/<option /g)].length, 17)
assert.match(topo, /2 dias nesta etapa/); assert.match(topo, /href="\/admin\/licitacao\/monitoramento\/kanban\?todas=1"/)
assert.match(topo, /title="Situação"[^>]*>Em Análise</)
const antigo = renderToStaticMarkup(React.createElement(LicitacaoTopbar, { lic: { ...lic, etapa: undefined }, onStatusChange: nada, onEtapaChange: async () => null, onEdit: nada }))
assert.doesNotMatch(antigo, /etapa-licitacao/); assert.match(antigo, /<option value="perdeu">/)
const caixa = renderToStaticMarkup(React.createElement(HistoricoLicitacao, { licitacaoId: L1, meuId: FUNCIONARIO, versao: 0 }))
assert.match(caixa, /<h2 id="historico-titulo"[^>]*>Histórico e notas<\/h2>/); assert.match(caixa, /Carregando…/)
assert.match(caixa, /<input type="radio"[^>]*name="tipo-nota" checked="" value="nota"/); assert.match(caixa, /maxLength="4000"|maxlength="4000"/)
assert.match(caixa, /Salvar nota/); assert.match(caixa, /aria-live="polite"/)
rmSync(falsos, { recursive: true, force: true })
console.log('cabeçalho: seletor de etapa por fase com rótulo, dias na etapa e link do Kanban; sem a 0051, o seletor antigo; caixa de histórico com formulário de nota ou decisão')
console.log('OK — todos os testes passaram')
