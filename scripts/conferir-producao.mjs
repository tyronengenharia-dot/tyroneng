// Conferência do site no ar (item 3.03): só pedidos públicos, sem login e sem gravar nada.
// Uso: node scripts/conferir-producao.mjs [https://tyronengenharia.com]
// Sai com código 1 se algo obrigatório falhar; "AVISO" não reprova.
import { REDIRECIONAMENTOS_WIX } from '../src/content/redirecionamentos-wix.ts'

const BASE = (process.argv[2] ?? 'https://tyronengenharia.com').replace(/\/$/, '')
const host = new URL(BASE).host
let falhas = 0
let avisos = 0
const ok = (cond, msg, aviso = false) => {
  console.log(`${cond ? 'OK   ' : aviso ? 'AVISO' : 'FALHA'} ${msg}`)
  if (!cond) aviso ? avisos++ : falhas++
}
const pede = (url, extra = {}) => fetch(url, { redirect: 'manual', headers: { 'user-agent': 'tyron-conferencia/1.0' }, ...extra })
const destino = r => r.headers.get('location') ?? ''
const caminhoDe = loc => { try { const u = new URL(loc, BASE); return u.host === host ? u.pathname + u.search + u.hash : u.href } catch { return loc } }

// 1. Endereço principal, https e www
const raiz = await pede(`${BASE}/`)
const html = await raiz.text()
ok(raiz.status === 200 && html.includes('<title>'), `raiz ${raiz.status}`)
ok(!html.includes('Prévia do site'), 'raiz sem a faixa de prévia da equipe (site ligado para o público)')
if (!host.startsWith('www.') && !host.endsWith('workers.dev')) {
  const www = await pede(`https://www.${host}/obras?x=1`)
  ok([301, 308].includes(www.status) && destino(www) === `${BASE}/obras?x=1`, `www → raiz permanente, mantendo caminho (${www.status} ${destino(www) || '-'})`)
  const http = await pede(`http://${host}/`)
  ok([301, 308].includes(http.status) && destino(http).startsWith('https://'), `http → https (${http.status})`)
}
ok(/max-age=\d{7,}/.test(raiz.headers.get('strict-transport-security') ?? ''), 'HSTS (navegador só usa https)', true)

// 2. Buscadores
const robots = await (await pede(`${BASE}/robots.txt`)).text()
ok(/Allow: \//.test(robots) && !/Disallow: \/\s*$/m.test(robots), 'robots libera o site')
ok(['/admin', '/api', '/painel', '/login'].every(p => robots.includes(`Disallow: ${p}`)), 'robots bloqueia admin, api, painel e login')
ok(robots.includes(`Sitemap: ${BASE}/sitemap.xml`) || host.endsWith('workers.dev'), 'robots aponta o sitemap do domínio')
const sm = await pede(`${BASE}/sitemap.xml`)
const urls = [...(await sm.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
ok(sm.status === 200 && urls.length >= 8, `sitemap com ${urls.length} páginas`)
for (const u of urls) {
  const r = await pede(u.replace(/^https:\/\/[^/]+/, BASE))
  ok(r.status === 200, `sitemap: ${new URL(u).pathname} ${r.status}`)
}

// 3. Endereços do Wix
for (const { source, destination } of REDIRECIONAMENTOS_WIX) {
  const r = await pede(`${BASE}${source}`)
  ok(r.status === 308 && caminhoDe(destino(r)) === destination, `wix ${decodeURI(source)} → ${destination} (${r.status} ${caminhoDe(destino(r)) || '-'})`)
}
for (const p of ['/chacaramacacu', '/tyronbuffet', '/investimento']) {
  ok((await pede(`${BASE}${p}`)).status === 404, `${p} 404 (decisão de 12/12; /investimento só abre com oferta autorizada, 7.04)`)
}
ok((await pede(`${BASE}/pagina-que-nao-existe-${Date.now()}`)).status === 404, 'página inexistente 404')

// 4. Áreas fechadas
const admin = await pede(`${BASE}/admin`)
ok([302, 303, 307].includes(admin.status) && caminhoDe(destino(admin)).startsWith('/login'), `/admin sem login → /login (${admin.status})`)
const painel = await pede(`${BASE}/painel`)
ok([302, 303, 307].includes(painel.status) && caminhoDe(destino(painel)).startsWith('/painel/entrar'), `/painel sem login → /painel/entrar (${painel.status})`)
ok((await pede(`${BASE}/painel/entrar`)).status === 200, '/painel/entrar 200')
const arq = await pede(`${BASE}/api/arquivo/comprovantes/x/y.pdf`)
ok(arq.status === 404, `/api/arquivo sem login 404 (${arq.status})`)
ok((await pede(`${BASE}/api/monitoramento-pncp`)).status === 401, 'coleta sem o segredo 401')

// 5. E-mail (Zoho) continua no DNS
const raizDominio = host.replace(/^www\./, '')
if (!raizDominio.endsWith('workers.dev')) {
  const mx = await (await fetch(`https://cloudflare-dns.com/dns-query?name=${raizDominio}&type=MX`, { headers: { accept: 'application/dns-json' } })).json()
  ok((mx.Answer ?? []).some(a => /zoho\.com\.?$/.test(a.data)), 'MX do e-mail (Zoho) respondendo')
}

console.log(`\n${falhas} falha(s), ${avisos} aviso(s) em ${BASE}`)
process.exit(falhas ? 1 : 0)
