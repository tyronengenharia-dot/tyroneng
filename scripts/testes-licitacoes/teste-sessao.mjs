// Minhas licitações abrindo vazia: reproduz o roubo da trava de login com o supabase-js real e confere a correção
// (src/lib/licitacaoSessao.ts). O Node 24 tem navigator.locks, a mesma trava do navegador.
// Uso: node teste-sessao.mjs C:/Projetos/TyronGestão
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const { createClient } = exigir('@supabase/supabase-js')
const { navigatorLock } = exigir('@supabase/auth-js')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { alias: { '@': `${repo}/src` } })
const S = await jiti.import(`${repo}/src/lib/licitacaoSessao.ts`)
assert.ok(globalThis.navigator?.locks, 'este Node não tem navigator.locks')

// Trava curta (300 ms em vez de 5 s) e servidor de login lento (700 ms em vez de uma conexão ruim).
const ESPERA_TRAVA = 300, LOGIN_LENTO = 700
const espera = ms => new Promise(r => setTimeout(r, ms))
const jwt = sub => ['{"alg":"HS256","typ":"JWT"}', JSON.stringify({ sub, role: 'authenticated', exp: 4102444800 })]
  .map(p => Buffer.from(p).toString('base64url')).join('.') + '.x'
let n = 0
// Cada "aba" é um cliente; abas da mesma conta dividem a chave guardada e a trava do navegador.
function novaConta() {
  const chave = `sb-teste${++n}-auth-token`
  return { chave, guardado: new Map([[chave, JSON.stringify({
    access_token: jwt('u-1'), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800,
    user: { id: 'u-1', aud: 'authenticated', role: 'authenticated' },
  })]]) }
}
function novoCliente({ chave, guardado } = novaConta()) {
  const chamadas = []
  const fetch = async (url) => {
    const u = String(url)
    chamadas.push(u.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*/, ''))
    if (u.includes('/auth/v1/user')) { await espera(LOGIN_LENTO); return Response.json({ id: 'u-1', aud: 'authenticated' }) }
    if (u.includes('/rest/v1/profiles')) return Response.json({ role: 'admin' })
    if (u.includes('/rest/v1/licitacoes')) return Response.json([{ id: 'L1' }, { id: 'L2' }])
    return new Response('{}', { status: 404 })
  }
  const db = createClient('http://teste.local', 'anon', {
    global: { fetch },
    auth: {
      storageKey: chave, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
      // O supabase-js não repassa lockAcquireTimeout: o prazo curto entra pela própria função de trava.
      lock: (nome, prazo, fn) => navigatorLock(nome, prazo > 0 ? ESPERA_TRAVA : prazo, fn),
      storage: { getItem: k => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v), removeItem: k => guardado.delete(k) },
    },
  })
  return { db, chamadas, conta: { chave, guardado } }
}
// Outra aba da mesma conta, já aberta, lê a sessão (ex.: ao voltar a ficar visível) logo depois.
async function abrirOutraAba(conta) {
  const { db } = novoCliente(conta)
  await db.auth.getSession()
  return () => espera(20).then(() => db.auth.getSession())
}
async function abrirPagina() {
  const c = novoCliente()
  await c.db.auth.getSession() // fim da inicialização
  return { ...c, outraAba: await abrirOutraAba(c.conta) }
}
const ler = db => db.from('licitacoes').select('id')
const avisos = []
const avisoOriginal = console.warn
console.warn = (...a) => avisos.push(a.join(' '))

// 1. Como era: menu e página pedem getUser() na mesma volta da leitura da lista. getUser() vai ao servidor de
//    login com a trava presa; a lista fica esperando a trava. Outra aba da mesma conta pede a trava, espera o
//    prazo e rouba: getUser() falha e a leitura da lista é abortada. Sem dados, a página mostrava
//    "Nenhuma licitação ainda." (e com getUser() falho, sem usuário: salvar não fazia nada).
{
  const { db, outraAba } = await abrirPagina()
  const u1 = db.auth.getUser()              // menu (useRole)
  const lista = ler(db)                     // página: lista
  const u2 = db.auth.getUser()              // página: usuário
  const [rl, r1, , ro] = await Promise.allSettled([lista, u1, u2, outraAba()])
  assert.equal(ro.status, 'fulfilled', 'a outra aba consegue a trava roubando')
  assert.equal(r1.status, 'rejected'); assert.match(r1.reason.message, /stole it/)
  assert.equal(rl.status, 'fulfilled')
  assert.equal(rl.value.data, null, 'sem dados: a página mostrava "Nenhuma licitação ainda."')
  assert.match(rl.value.error?.message ?? '', /AbortError/)
  assert.ok(S.ehErroDeTrava(rl.value.error), `erro inesperado: ${JSON.stringify(rl.value.error)}`)
  assert.ok(avisos.some(a => /Forcefully acquiring the lock/.test(a)), 'o roubo aparece no console')
}

// 2. Como ficou na página: sessão guardada (getSession, sem ida ao servidor) e papel em profiles. A trava é solta
//    em milissegundos e a outra aba não chega a roubar.
{
  const { db, chamadas, outraAba } = await abrirPagina()
  avisos.length = 0
  const [sessao, lista, ro] = await Promise.all([S.lerSessaoCentral(db), ler(db), outraAba()])
  assert.deepEqual(sessao, { userId: 'u-1', papel: 'admin' })
  assert.equal(lista.error, null)
  assert.deepEqual(lista.data.map(l => l.id), ['L1', 'L2'])
  assert.equal(ro.error, null)
  assert.ok(!chamadas.includes('/auth/v1/user'), 'não deve ir ao servidor de login')
  assert.ok(!avisos.some(a => /Forcefully/.test(a)), 'sem roubo')
}

// 3. O menu global (fora da Central) ainda chama getUser(). Se a trava for roubada por causa dele, a leitura da
//    lista é repetida e chega.
{
  const { db, outraAba } = await abrirPagina()
  let tentativas = 0
  const u1 = db.auth.getUser()              // menu
  const lista = S.comNovaTentativa(async () => { tentativas++; const r = await ler(db); if (r.error) throw r.error; return r.data }, 3, 50)
  const [rl] = await Promise.allSettled([lista, u1, outraAba()])
  assert.equal(rl.status, 'fulfilled', `a lista devia chegar: ${rl.reason?.message}`)
  assert.deepEqual(rl.value.map(l => l.id), ['L1', 'L2'])
  assert.equal(tentativas, 2, 'a primeira tentativa é abortada pelo roubo, a segunda lê')
}

// 4. Regras do apoio.
{
  const roubo = { message: "AbortError: Lock broken by another request with the 'steal' option.", details: '', hint: '', code: '' }
  assert.ok(S.ehErroDeTrava(roubo))
  assert.ok(S.ehErroDeTrava(Object.assign(new Error('Acquiring an exclusive Navigator LockManager lock "lock:sb-x" timed out'), { name: 'NavigatorLockAcquireTimeoutError' })))
  assert.ok(!S.ehErroDeTrava({ message: 'permission denied for table licitacoes', code: '42501' }))
  assert.ok(!S.ehErroDeTrava(null))

  let k = 0
  const r = await S.comNovaTentativa(async () => (++k < 3 ? { data: null, error: roubo } : { data: [1], error: null }), 3, 1)
  assert.deepEqual([k, r.data], [3, [1]])
  k = 0
  const r2 = await S.comNovaTentativa(async () => { k++; return { data: null, error: roubo } }, 3, 1)
  assert.equal(k, 3); assert.equal(r2.error, roubo, 'depois da última tentativa, devolve o erro')
  k = 0
  await assert.rejects(S.comNovaTentativa(async () => { k++; throw { message: 'permission denied', code: '42501' } }, 3, 1))
  assert.equal(k, 1, 'erro que não é da trava não é repetido')

  assert.match(S.mensagemFalhaLeitura(roubo), /Tente de novo/)
  assert.match(S.mensagemFalhaLeitura({ message: 'JWT expired' }), /sessão expirou/)
  assert.match(S.mensagemFalhaLeitura({ message: 'Failed to fetch' }), /Verifique a conexão/)

  const semSessao = { auth: { getSession: async () => ({ data: { session: null }, error: null }) }, from: () => { throw new Error('não devia ler') } }
  assert.deepEqual(await S.lerSessaoCentral(semSessao), { userId: null, papel: null })
}

console.warn = avisoOriginal
console.log('OK — todos os testes passaram')
