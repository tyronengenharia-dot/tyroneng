// Teste do 2.088 (desempenho do Painel): no servidor, getUser() segura a trava do cliente do Supabase durante a
// ida ao servidor de login, e as leituras do mesmo Promise.all esperam por ela. usuarioDoServidor
// (src/lib/licitacaoSessao.ts) confere o usuário com o token explícito e não segura a trava.
// Usa o cliente de servidor real (@supabase/ssr) com a sessão num cookie, como nas páginas.
// Uso: node teste-desempenho.mjs C:/Projetos/TyronGestão
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const { createServerClient } = exigir('@supabase/ssr')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { alias: { '@': `${repo}/src` } })
const S = await jiti.import(`${repo}/src/lib/licitacaoSessao.ts`)

const LOGIN = 500, LEITURA = 40, LEITURAS = 12
const espera = ms => new Promise(r => setTimeout(r, ms))
const jwt = sub => ['{"alg":"HS256","typ":"JWT"}', JSON.stringify({ sub, role: 'authenticated', exp: 4102444800 })]
  .map(p => Buffer.from(p).toString('base64url')).join('.') + '.x'

function servidor({ comSessao = true, loginRecusa = false } = {}) {
  const chamadas = []
  const fetch = async (url, init = {}) => {
    const u = String(url).replace(/^https?:\/\/[^/]+/, '')
    const auth = new Headers(init.headers).get('authorization') ?? ''
    chamadas.push({ u: u.replace(/\?.*/, ''), auth, em: performance.now() })
    if (u.startsWith('/auth/v1/user')) {
      await espera(LOGIN)
      return loginRecusa ? Response.json({ msg: 'invalid JWT' }, { status: 401 }) : Response.json({ id: 'u-1', aud: 'authenticated' })
    }
    await espera(LEITURA)
    return Response.json([{ id: 1 }])
  }
  const sessao = { access_token: jwt('u-1'), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800,
    user: { id: 'u-1', aud: 'authenticated', role: 'authenticated' } }
  const cookies = comSessao ? [{ name: 'sb-teste-auth-token', value: 'base64-' + Buffer.from(JSON.stringify(sessao)).toString('base64url') }] : []
  const db = createServerClient('http://teste.supabase.co', 'anon', {
    cookies: { getAll: () => cookies, setAll: () => {} }, global: { fetch },
  })
  return { db, chamadas }
}

// Como na página: as leituras vão para o Promise.all ainda sem rodar (o supabase-js só dispara a consulta quando
// alguém espera por ela) e a conferência do usuário é chamada na hora, dentro da mesma lista.
async function medir(db, usuario, chamadas) {
  const t0 = performance.now()
  const leituras = Array.from({ length: LEITURAS }, (_, i) => db.from(`tabela${i}`).select('*'))
  const todos = await Promise.all([...leituras.slice(0, 10), usuario(db), ...leituras.slice(10)])
  const u = todos[10], rs = todos.filter((_, i) => i !== 10)
  const saidas = chamadas.filter(c => c.u.startsWith('/rest/v1/tabela')).map(c => c.em - t0)
  return { u, rs, primeira: Math.min(...saidas), ultima: Math.max(...saidas) }
}

// Jeito antigo: as leituras saem depois da volta do login.
{
  const { db, chamadas } = servidor()
  const r = await medir(db, d => d.auth.getUser().then(x => x.data.user?.id ?? null), chamadas)
  assert.equal(r.u, 'u-1')
  assert.ok(r.primeira >= LOGIN, `antigo: a primeira leitura saiu em ${Math.round(r.primeira)} ms, antes da volta do login`)
  console.log(`antigo (getUser): leituras saem entre ${Math.round(r.primeira)} e ${Math.round(r.ultima)} ms (login ${LOGIN} ms)`)
}

// Jeito novo: as leituras correm junto com a conferência do login.
{
  const { db, chamadas } = servidor()
  const r = await medir(db, S.usuarioDoServidor, chamadas)
  assert.equal(r.u, 'u-1')
  assert.ok(r.rs.every(x => !x.error && x.data?.length === 1))
  assert.ok(r.ultima < LOGIN / 2, `novo: a última leitura saiu em ${Math.round(r.ultima)} ms`)
  const login = chamadas.filter(c => c.u === '/auth/v1/user')
  assert.equal(login.length, 1, 'o usuário continua conferido no servidor de login')
  assert.equal(login[0].auth, `Bearer ${jwt('u-1')}`, 'com o token da sessão')
  assert.ok(chamadas.filter(c => c.u.startsWith('/rest/v1/')).every(c => c.auth === `Bearer ${jwt('u-1')}`), 'leituras com o token da sessão')
  console.log(`novo (usuarioDoServidor): leituras saem até ${Math.round(r.ultima)} ms; login conferido uma vez, em paralelo`)
}

// Sem sessão: ninguém, sem ida ao login. Token recusado pelo login: ninguém.
{
  const { db, chamadas } = servidor({ comSessao: false })
  assert.equal(await S.usuarioDoServidor(db), null)
  assert.equal(chamadas.filter(c => c.u === '/auth/v1/user').length, 0)
  const recusa = servidor({ loginRecusa: true })
  assert.equal(await S.usuarioDoServidor(recusa.db), null)
  console.log('sem sessão e com token recusado: nenhum usuário')
}

// As telas da Central não chamam mais getUser() sem token junto com as leituras.
for (const p of ['src/app/admin/licitacao/page.tsx', 'src/app/admin/licitacao/monitoramento/calendario/page.tsx',
  'src/app/admin/licitacao/monitoramento/armazenamento/page.tsx']) {
  const texto = readFileSync(`${repo}/${p}`, 'utf8')
  assert.doesNotMatch(texto, /auth\.getUser\(\)/, p)
  assert.match(texto, /usuarioDoServidor\(db\)/, p)
}
console.log('Painel, Calendário e Armazenamento usam usuarioDoServidor')

console.log('OK — todos os testes passaram')
