// Aplica migrações do Supabase pela API de gerenciamento (api.supabase.com), sem o conector.
//
// Só fala com o projeto da NEXT_PUBLIC_SUPABASE_URL deste repositório (.env.local): o ref sai
// dessa URL e não há como passar outro. Precisa de SUPABASE_ACCESS_TOKEN no .env.local
// (token pessoal "sbp_...", criado em supabase.com → Account → Access Tokens). O token vale
// para a conta inteira; a trava de projeto é este script. Apague o token quando não precisar mais.
//
// Uso:
//   node scripts/aplicar-migracao.mjs                         situação: arquivos locais × histórico do banco (só leitura)
//   node scripts/aplicar-migracao.mjs 0074                    mostra o que faria, sem gravar nada
//   node scripts/aplicar-migracao.mjs 0074 --aplicar          aplica e registra no histórico de migrações do Supabase
//   node scripts/aplicar-migracao.mjs 0074 --aplicar --forcar aplica mesmo se o nome já constar no histórico
//   node scripts/aplicar-migracao.mjs --consulta "select ..." consulta só leitura, para conferir o resultado
//
// Uma migração por vez, na ordem. Reverter não é automático: o arquivo .down.sql fica para
// ser aplicado de propósito, depois de olhar o que ele faz.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { parseEnv } from 'node:util'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PASTA = path.join(RAIZ, 'supabase', 'migrations')
const API = 'https://api.supabase.com/v1'

class Parada extends Error {}
const sair = msg => { throw new Parada(msg) }
const fim = () => { throw new Parada('') }

async function main() {
// --- configuração -------------------------------------------------------------------------
const arqEnv = path.join(RAIZ, '.env.local')
if (!existsSync(arqEnv)) sair('Falta o .env.local na raiz do projeto.')
// só o .env.local deste projeto vale: variáveis do terminal podem ser de outro projeto
const env = parseEnv(readFileSync(arqEnv, 'utf8'))

const url = env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const ref = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(url.trim())?.[1]
if (!ref) sair('NEXT_PUBLIC_SUPABASE_URL do .env.local não tem o formato https://<ref>.supabase.co; nada foi feito.')

const token = (env.SUPABASE_ACCESS_TOKEN ?? '').trim()
const exigirToken = () => {
  if (!token) sair('Falta SUPABASE_ACCESS_TOKEN no .env.local (token pessoal sbp_..., em supabase.com → Account → Access Tokens).')
  if (!token.startsWith('sbp_')) sair('SUPABASE_ACCESS_TOKEN não parece um token pessoal (deveria começar com sbp_). Não use a service_role aqui.')
}

// --- argumentos ---------------------------------------------------------------------------
const args = process.argv.slice(2)
const flag = f => args.includes(f)
const iConsulta = args.indexOf('--consulta')
const consulta = iConsulta >= 0 ? args[iConsulta + 1] : null
const alvo = args.find((a, i) => !a.startsWith('--') && (iConsulta < 0 || i !== iConsulta + 1))

// --- API ----------------------------------------------------------------------------------
async function api(metodo, caminho, corpo) {
  exigirToken()
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'aplicar-migracao/1.0' },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(180_000),
  })
  const texto = await r.text()
  let dados
  try { dados = texto ? JSON.parse(texto) : null } catch { dados = texto }
  if (!r.ok) {
    const motivo = typeof dados === 'object' && dados ? (dados.message ?? dados.error ?? JSON.stringify(dados)) : texto
    const dica = { 401: ' (token inválido ou apagado)', 403: ' (o token é de uma conta do Supabase sem acesso a este projeto: crie o token logado na conta dona do projeto)', 404: ' (projeto não encontrado nesta conta)' }[r.status] ?? ''
    throw new Parada(`${metodo} ${caminho} → ${r.status}${dica}: ${motivo}`)
  }
  return dados
}

const projeto = async () => {
  const p = await api('GET', `/projects/${ref}`)
  if (p?.id !== ref && p?.ref !== ref) sair(`A API devolveu outro projeto (${p?.id ?? p?.ref}); nada foi feito.`)
  return p
}

// nomes no histórico podem ter vindo com ou sem o número na frente (conector, painel, este script)
const semNumero = nome => String(nome ?? '').replace(/\.sql$/, '').replace(/^\d+_/, '').toLowerCase()
const historico = async () => (await api('GET', `/projects/${ref}/database/migrations`)) ?? []

const locais = () => readdirSync(PASTA).filter(f => f.endsWith('.sql') && !f.endsWith('.down.sql')).sort()

// --- modos --------------------------------------------------------------------------------
if (consulta !== null) {
  if (!consulta) sair('Uso: --consulta "select ..."')
  if (!/^\s*(select|with|explain|show|table)\b/i.test(consulta)) sair('--consulta é só para leitura (select/with/explain/show). Mudanças vão por arquivo de migração.')
  const p = await projeto()
  console.log(`Projeto: ${p.name} (${ref})\n`)
  const linhas = await api('POST', `/projects/${ref}/database/query`, { query: consulta, read_only: true })
  if (Array.isArray(linhas) && linhas.length && typeof linhas[0] === 'object') console.table(linhas)
  else console.log(JSON.stringify(linhas, null, 2))
  fim()
}

if (!alvo) {
  const p = await projeto()
  const hist = await historico()
  const aplicadas = new Set(hist.map(h => semNumero(h.name)))
  console.log(`Projeto: ${p.name} (${ref}) · ${hist.length} registros no histórico do banco\n`)
  const faltando = []
  for (const f of locais()) {
    const consta = aplicadas.has(semNumero(f))
    if (!consta) faltando.push(f)
  }
  console.log(faltando.length
    ? `Arquivos locais cujo nome NÃO consta no histórico (${faltando.length}):\n  ${faltando.join('\n  ')}\n\n` +
      'Atenção: migrações aplicadas pelo editor SQL do painel não entram no histórico. Confira o PLANO antes de aplicar.'
    : 'Todos os arquivos locais constam no histórico.')
  const ultimos = hist.slice(-8)
  if (ultimos.length) console.log(`\nÚltimos no histórico:\n  ${ultimos.map(h => `${h.version}  ${h.name}`).join('\n  ')}`)
  fim()
}

// aplicar (ou simular) uma migração
const candidatos = locais().filter(f => f === alvo || f.startsWith(`${alvo}_`) || f === `${alvo}.sql`)
if (candidatos.length !== 1) sair(candidatos.length
  ? `"${alvo}" casa com mais de um arquivo: ${candidatos.join(', ')}. Use o nome completo.`
  : `Nenhum arquivo supabase/migrations/${alvo}*.sql (os .down.sql não são aplicados por aqui).`)
const arquivo = candidatos[0]
const nome = arquivo.replace(/\.sql$/, '')
const sql = readFileSync(path.join(PASTA, arquivo), 'utf8')
if (!sql.trim()) sair(`${arquivo} está vazio.`)
// o .down.sql vai junto como "rollback" do registro; ele não é executado aqui
const arqDown = path.join(PASTA, `${nome}.down.sql`)
const reversao = existsSync(arqDown) ? readFileSync(arqDown, 'utf8').trim() || null : null

const p = await projeto()
const hist = await historico()
const ja = hist.filter(h => semNumero(h.name) === semNumero(nome))

console.log(`Projeto:  ${p.name} (${ref})`)
console.log(`Arquivo:  supabase/migrations/${arquivo} · ${sql.split('\n').length} linhas`)
console.log(`Registro: ${nome}`)
console.log(`Reversão: ${reversao ? `${nome}.down.sql (guardada junto, não executada)` : 'sem .down.sql'}`)
const cabecalho = sql.split('\n').filter(l => l.startsWith('--')).slice(0, 6)
if (cabecalho.length) console.log(`\n${cabecalho.join('\n')}\n`)
if (ja.length) console.log(`AVISO: já consta no histórico como ${ja.map(h => `${h.version} ${h.name}`).join(', ')}.`)

if (!flag('--aplicar')) {
  console.log('\nSimulação: nada foi gravado. Para aplicar, repita com --aplicar.')
  fim()
}
if (ja.length && !flag('--forcar')) sair('Não apliquei: o nome já consta no histórico. Se for mesmo para rodar de novo, use --forcar.')

const inicio = Date.now()
try {
  await api('POST', `/projects/${ref}/database/migrations`, { name: nome, query: sql, ...(reversao ? { rollback: reversao } : {}) })
} catch (e) {
  sair(`\nFALHA ao aplicar ${arquivo}. O Supabase desfaz a migração inteira quando há erro.\n${e.message}`)
}
const depois = await historico()
const registrada = depois.find(h => semNumero(h.name) === semNumero(nome) && !ja.some(a => a.version === h.version))
console.log(`\nAplicada em ${((Date.now() - inicio) / 1000).toFixed(1)} s.` +
  (registrada ? ` Registrada no histórico como ${registrada.version}.` : ' AVISO: não apareceu registro novo no histórico; conferir.'))
console.log('Confira o resultado com --consulta antes de seguir para a próxima.')
}

try {
  await main()
} catch (e) {
  if (!(e instanceof Parada)) throw e
  if (e.message) { console.error(e.message); process.exitCode = 1 }
}
