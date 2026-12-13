// Teste do item 1.033: sincronização manual autenticada, com registro e proteção contra execução dupla.
// Uso: copie esta pasta para um diretório temporário com PGlite e o dados.json do teste-0031:
//   node teste-0039.mjs C:/Projetos/TyronGestão
// A rota real (/api/coletas/sincronizar) é carregada com os clientes Supabase trocados por
// versões que falam com o PGlite: a sessão vem de globalThis.__usuario.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, cliente, simularFontes, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const GESTOR = '00000000-0000-0000-0000-000000000003'
const FUNCIONARIO = '00000000-0000-0000-0000-000000000004'
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql'])
await db.exec(`insert into auth.users values ('${GESTOR}','g@x'), ('${FUNCIONARIO}','f@x');
  insert into public.profiles values ('${GESTOR}','gestor'), ('${FUNCIONARIO}','funcionario');`)

// Clientes Supabase falsos para a rota.
const falsos = fileURLToPath(new URL('./falsos-0039/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'supabaseServer.mjs', `export async function createSupabaseServer() {
  const db = globalThis.__db, usuario = globalThis.__usuario
  return {
    auth: { getUser: async () => ({ data: { user: usuario ? { id: usuario } : null } }) },
    from: () => ({ select: () => ({ eq: (_c, id) => ({ maybeSingle: async () =>
      ({ data: (await db.query('select role from public.profiles where id = $1', [id])).rows[0] ?? null }) }) }) }),
  }
}`)
writeFileSync(falsos + 'supabase-js.mjs', `export function createClient() { return globalThis.__servico }`)
globalThis.__db = db
globalThis.__servico = cliente(db)
process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://pglite.local'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'chave-de-teste'
const { createJiti } = createRequire(`${repo}/package.json`)('jiti')
const jiti = createJiti(`${repo}/package.json`, { alias: {
  '@/lib/supabaseServer': falsos + 'supabaseServer.mjs', '@supabase/supabase-js': falsos + 'supabase-js.mjs', '@': `${repo}/src` } })
const { POST } = await jiti.import(`${repo}/src/app/api/coletas/sincronizar/route.ts`)

const pedir = async (usuario, corpo, tipo = 'application/json') => {
  globalThis.__usuario = usuario
  const resposta = await POST(new Request('http://local/api/coletas/sincronizar', {
    method: 'POST', headers: tipo ? { 'content-type': tipo } : {}, body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }))
  return { status: resposta.status, ...(await resposta.json()) }
}
const registros = async () => (await db.query(`select fonte, usuario_id, resultado, erro, coleta_id, concluida_em is not null as fechada
  from public.licitacao_sincronizacoes order by id`)).rows
const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())

// ── Acesso ──────────────────────────────────────────────────────────────────
simularFontes(D)
assert.equal((await pedir(null, { fonte: 'PNCP' })).status, 401)
assert.equal((await pedir(SEM_PERFIL, { fonte: 'PNCP' })).status, 403)
assert.equal((await pedir(FUNCIONARIO, { fonte: 'PNCP' })).status, 403)
assert.equal((await pedir(ADMIN, 'fonte=PNCP', 'application/x-www-form-urlencoded')).status, 415)
assert.equal((await pedir(ADMIN, 'fonte=PNCP', null)).status, 415)
assert.equal((await pedir(ADMIN, { fonte: 'Outra' })).status, 400)
assert.equal((await pedir(ADMIN, '{quebrado')).status, 400)
assert.deepEqual(await registros(), [])
console.log('acesso: sem sessão 401; sem perfil e funcionário 403; formulário e corpo sem tipo 415; fonte inválida e JSON quebrado 400; nada registrado')

// ── PNCP sem coleta: o gestor sincroniza agora ──────────────────────────────
let r = await pedir(GESTOR, { fonte: 'PNCP' })
assert.deepEqual(r, { status: 200, resultado: 'concluída', mensagem: 'Coleta concluída.' })
const coletaPncp = (await db.query(`select id, referencia, lidos, concluida from public.licitacao_coletas where fonte = 'PNCP'`)).rows
assert.equal(coletaPncp.length, 1); assert.equal(coletaPncp[0].referencia, hoje); assert.equal(coletaPncp[0].lidos, 200)
assert.deepEqual(await registros(), [{ fonte: 'PNCP', usuario_id: GESTOR, resultado: 'concluída', erro: null, coleta_id: coletaPncp[0].id, fechada: true }])
const sit = await comoUsuario(db, ADMIN, 'authenticated', async () => (await db.query(`select estado from public.licitacao_coletas_situacao where fonte = 'PNCP'`)).rows[0])
assert.equal(sit.estado, 'em_dia')
console.log(`PNCP: coleta concluída na hora (${coletaPncp[0].lidos} registros), registrada com o gestor e ligada à execução; situação em dia`)

// Mesmo dia: não roda de novo.
r = await pedir(ADMIN, { fonte: 'PNCP' })
assert.equal(r.status, 200); assert.equal(r.resultado, 'já concluída hoje'); assert.match(r.mensagem, /cron de amanhã/)
assert.equal((await db.query(`select count(*)::int n from public.licitacao_coletas where fonte = 'PNCP'`)).rows[0].n, 1)
console.log('segundo pedido no mesmo dia: "já concluída hoje", sem nova execução')

// ── Proteção contra execução dupla ──────────────────────────────────────────
// Pedido manual ativo para a mesma fonte.
const { rows: [{ id: ativo }] } = await db.query(`select public.licitacao_abrir_sincronizacao('TCE-RJ', $1) id`, [ADMIN])
r = await pedir(GESTOR, { fonte: 'TCE-RJ' })
assert.equal(r.status, 409); assert.match(r.mensagem, /Já existe uma sincronização manual de TCE-RJ/)
// Pedido ativo esquecido há mais de 6 minutos é dado como interrompido e libera a fonte.
await db.query(`update public.licitacao_sincronizacoes set solicitada_em = now() - interval '7 minutes' where id = $1`, [ativo])
r = await pedir(GESTOR, { fonte: 'TCE-RJ' })
assert.equal(r.resultado, 'concluída')
const interrompido = (await db.query(`select resultado, erro from public.licitacao_sincronizacoes where id = $1`, [ativo])).rows[0]
assert.deepEqual(interrompido, { resultado: 'interrompida', erro: 'Sem resposta em 6 minutos.' })
console.log('pedido ativo na mesma fonte: 409; pedido esquecido há 7 min marcado como interrompido e a fonte liberada')

// Coleta do cron avançando agora (pendente, sem erro, atualizada há menos de 2 min).
await db.exec(`insert into public.licitacao_coletas(fonte, referencia, atualizada, paginas) values ('Compras.gov.br', '${hoje}', now(), 3)`)
r = await pedir(ADMIN, { fonte: 'Compras.gov.br' })
assert.equal(r.status, 409); assert.match(r.mensagem, /está em andamento agora/)
// Pendente com erro registrado: a sincronização manual retoma e conclui na mesma execução.
await db.exec(`update public.licitacao_coletas set erro = 'HTTP 500 em dadosabertos.compras.gov.br', cursor = '{}' where fonte = 'Compras.gov.br'`)
const pendente = (await db.query(`select id from public.licitacao_coletas where fonte = 'Compras.gov.br'`)).rows[0].id
r = await pedir(ADMIN, { fonte: 'Compras.gov.br' })
assert.equal(r.resultado, 'concluída')
const retomada = (await db.query(`select id, erro, concluida from public.licitacao_coletas where fonte = 'Compras.gov.br'`)).rows
assert.equal(retomada.length, 1); assert.equal(retomada[0].id, pendente); assert.equal(retomada[0].erro, null); assert.ok(retomada[0].concluida)
assert.equal((await registros()).at(-1).coleta_id, pendente)
console.log('coleta do cron avançando: 409; pendente com erro: retomada na mesma execução e concluída')

// ── Falha durante a coleta e nova tentativa ─────────────────────────────────
await db.exec(`delete from public.licitacao_sincronizacoes; delete from public.licitacao_coletas where fonte = 'PNCP'`)
// HTTP 500: o coletor do PNCP refaz 429/502/503/504 sozinho, então a falha precisa ser outra.
let falhou = false
simularFontes(D, { falhas: u => u.hostname === 'pncp.gov.br' && u.searchParams.get('pagina') === '2' && !falhou ? (falhou = true, 500) : null })
r = await pedir(ADMIN, { fonte: 'PNCP' })
assert.equal(r.status, 502); assert.equal(r.resultado, 'erro'); assert.match(r.mensagem, /A coleta parou: .*HTTP 500.*continua de onde parou/)
let ultimo = (await registros()).at(-1)
assert.equal(ultimo.resultado, 'erro'); assert.match(ultimo.erro, /HTTP 500/)
const parada = (await db.query(`select cursor, paginas from public.licitacao_coletas where fonte = 'PNCP'`)).rows[0]
assert.equal(parada.cursor.pagina, 2); assert.equal(parada.paginas, 1)
// Retentativa imediata é permitida (a pendente tem erro) e continua da página 2.
const chamadas = simularFontes(D)
r = await pedir(ADMIN, { fonte: 'PNCP' })
assert.equal(r.resultado, 'concluída')
assert.deepEqual(chamadas.filter(u => u.pathname.endsWith('/proposta')).map(u => u.searchParams.get('pagina')), ['2', '3', '4'])
console.log('falha na página 2: resposta 502 com a causa, erro registrado; nova tentativa imediata continua da página 2 e conclui')

// ── Permissões no banco ─────────────────────────────────────────────────────
await assert.rejects(comoUsuario(db, ADMIN, 'authenticated', () => db.query(`select public.licitacao_abrir_sincronizacao('PNCP', $1)`, [ADMIN])), /permission denied/)
await assert.rejects(comoUsuario(db, ADMIN, 'authenticated', () => db.query(`select public.licitacao_fechar_sincronizacao(1, 'concluída')`)), /permission denied/)
await assert.rejects(comoUsuario(db, ADMIN, 'authenticated', () => db.query(`insert into public.licitacao_sincronizacoes(fonte) values ('PNCP')`)), /permission denied/)
const vistos = async sub => (await comoUsuario(db, sub, 'authenticated', () => db.query('select count(*)::int n from public.licitacao_sincronizacoes'))).rows[0].n
assert.ok(await vistos(GESTOR) > 0); assert.equal(await vistos(SEM_PERFIL), 0); assert.equal(await vistos(FUNCIONARIO), 0)
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query('select * from public.licitacao_sincronizacoes')), /permission denied/)
await assert.rejects(db.query(`insert into public.licitacao_sincronizacoes(fonte, concluida_em) values ('PNCP', now())`), /check/)
console.log('banco: só a chave de serviço abre e fecha pedidos; gestor lê o registro, sem perfil e funcionário não; anônimo negado; resultado obrigatório ao fechar')

// ── Reversão e reaplicação ──────────────────────────────────────────────────
await db.exec(migracao(repo, '0039_licitacao_sincronizacao_manual.down.sql'))
await assert.rejects(db.query('select * from public.licitacao_sincronizacoes'))
await db.exec(migracao(repo, '0039_licitacao_sincronizacao_manual.sql'))
assert.equal((await pedir(ADMIN, { fonte: 'TCE-RJ' })).resultado, 'já concluída hoje')
console.log('reversão e reaplicação conferidas')
console.log('OK — todos os testes passaram')
