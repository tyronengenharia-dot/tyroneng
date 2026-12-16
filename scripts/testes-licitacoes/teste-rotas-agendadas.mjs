// Teste das rotas agendadas (H27): /api/coletas-complementares cobre também o PNCP, como garantia
// para o agendamento das 10h UTC de /api/monitoramento-pncp. As rotas reais são carregadas com o
// cliente Supabase trocado por um sobre o PGlite, como no teste-0039.
// Uso: node teste-rotas-agendadas.mjs C:/Projetos/TyronGestão   (pasta com PGlite e dados.json)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, criarBanco, cliente, simularFontes, contar } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const MIGRACOES = [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql', '0041_licitacao_eventos.sql']

const falsos = fileURLToPath(new URL('./falsos-rotas/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'supabaseServer.mjs', `export async function createSupabaseServer() {
  return { auth: { getUser: async () => ({ data: { user: null } }) } }
}`)
writeFileSync(falsos + 'supabase-js.mjs', `export function createClient() { return globalThis.__servico }`)
process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://pglite.local'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'chave-de-teste'
process.env.CRON_SECRET = 'segredo-de-teste'
const { createJiti } = createRequire(`${repo}/package.json`)('jiti')
const jiti = createJiti(`${repo}/package.json`, { jsx: true, alias: {
  '@/lib/supabaseServer': falsos + 'supabaseServer.mjs', '@supabase/supabase-js': falsos + 'supabase-js.mjs', '@': `${repo}/src` } })
const diaria = (await jiti.import(`${repo}/src/app/api/coletas-complementares/route.ts`)).GET
const pncp = (await jiti.import(`${repo}/src/app/api/monitoramento-pncp/route.ts`)).GET

const chamar = async (rota, autorizacao = 'Bearer segredo-de-teste') => {
  const resposta = await rota(new Request('http://local/api/x', { headers: autorizacao ? { authorization: autorizacao } : {} }))
  return { status: resposta.status, corpo: await resposta.json() }
}
const usar = async () => { const db = await criarBanco(repo, MIGRACOES); globalThis.__servico = cliente(db); return db }
const estados = r => Object.fromEntries(r.corpo.fontes.map(f => [f.fonte, f.estado]))
const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const execucoes = async db => (await db.query(`select fonte, referencia, paginas, lidos, concluida is not null as concluida, erro
  from public.licitacao_coletas order by fonte`)).rows

// Acesso.
let db = await usar()
simularFontes(D)
assert.equal((await chamar(diaria, null)).status, 401)
assert.equal((await chamar(diaria, 'Bearer outro')).status, 401)
assert.equal(await contar(db, 'select count(*)::int n from public.licitacao_coletas'), 0)
console.log('acesso: sem segredo ou com segredo errado, 401 e nada coletado')

// Agendamento das 10h não disparou: o das 11h coleta as três fontes.
let r = await chamar(diaria)
assert.equal(r.status, 200)
assert.deepEqual(estados(r), { PNCP: 'concluída', 'Compras.gov.br': 'concluída', 'TCE-RJ': 'concluída' })
assert.deepEqual((await execucoes(db)).map(e => [e.fonte, e.referencia, e.concluida]),
  [['Compras.gov.br', hoje, true], ['PNCP', hoje, true], ['TCE-RJ', hoje, true]])
assert.equal((await execucoes(db)).find(e => e.fonte === 'PNCP').lidos, 200)
// Repetição no mesmo dia não refaz nada.
let chamadas = simularFontes(D)
r = await chamar(diaria)
assert.deepEqual(estados(r), { PNCP: 'já iniciada', 'Compras.gov.br': 'já iniciada', 'TCE-RJ': 'já iniciada' })
assert.equal(chamadas.length, 0)
console.log('sem o agendamento das 10h, o das 11h coleta PNCP, Compras.gov.br e TCE-RJ; repetido no mesmo dia, não consulta nada')

// Agendamento das 10h concluiu: o das 11h não refaz o PNCP.
db = await usar()
simularFontes(D)
assert.equal((await chamar(pncp)).corpo.estado, 'concluída')
chamadas = simularFontes(D)
r = await chamar(diaria)
assert.deepEqual(estados(r), { PNCP: 'já iniciada', 'Compras.gov.br': 'concluída', 'TCE-RJ': 'concluída' })
assert.equal(chamadas.filter(u => u.hostname === 'pncp.gov.br').length, 0)
console.log('com o PNCP concluído às 10h, o das 11h só coleta as outras duas fontes')

// Agendamento das 10h parou com erro: o das 11h retoma do cursor.
db = await usar()
let falhou = false
simularFontes(D, { falhas: u => u.pathname.endsWith('/proposta') && u.searchParams.get('pagina') === '3' && !falhou ? (falhou = true, 500) : null })
r = await chamar(pncp)
assert.equal(r.status, 502)
chamadas = simularFontes(D)
r = await chamar(diaria)
assert.deepEqual(estados(r), { PNCP: 'concluída', 'Compras.gov.br': 'concluída', 'TCE-RJ': 'concluída' })
assert.deepEqual(chamadas.filter(u => u.pathname.endsWith('/proposta')).map(u => u.searchParams.get('pagina')), ['3', '4'])
let p = (await execucoes(db)).find(e => e.fonte === 'PNCP')
assert.equal(p.lidos, 200); assert.equal(p.erro, null)
console.log('PNCP parado com erro na página 3 às 10h: o das 11h continua da página 3 e conclui')

// As duas rotas ao mesmo tempo sobre a mesma execução pendente: uma avança, a outra cede; nada duplicado.
db = await usar()
falhou = false
simularFontes(D, { falhas: u => u.pathname.endsWith('/proposta') && u.searchParams.get('pagina') === '2' && !falhou ? (falhou = true, 500) : null })
await chamar(pncp)
simularFontes(D)
const [dez, onze] = await Promise.all([chamar(pncp), chamar(diaria)])
const resultadosPncp = [dez.corpo.estado, estados(onze).PNCP].sort()
assert.deepEqual(resultadosPncp, ['concluída', 'outra execução avançou'])
p = (await execucoes(db)).find(e => e.fonte === 'PNCP')
assert.equal(p.lidos, 200); assert.ok(p.concluida)
assert.equal(await contar(db, `select count(*)::int n from public.licitacao_versoes_fonte where fonte = 'PNCP'`), 200)
console.log('10h e 11h juntas sobre a mesma execução: uma conclui, a outra responde "outra execução avançou"; 200 lidos, 200 versões')
console.log('OK — todos os testes passaram')
