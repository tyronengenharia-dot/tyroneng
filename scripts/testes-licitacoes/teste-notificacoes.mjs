// Teste da tela da central de notificações (2.089): regras, lista, ações e sino na barra da Central.
// Uso: node teste-notificacoes.mjs C:/Projetos/TyronGestão
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react')
globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const falsos = fileURLToPath(new URL('./falsos-notificacoes/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'navigation.mjs', `export const usePathname = () => globalThis.__caminho
export const useRouter = () => ({ refresh: () => globalThis.__chamadas.push(['refresh']), push: l => globalThis.__chamadas.push(['push', l]) })`)
// Cliente falso: registra cada update com os filtros, como o supabase-js monta.
writeFileSync(falsos + 'supabaseClient.mjs', `export const supabase = { from: tabela => ({ update: mudanca => {
  const q = { filtros: [], then: (ok, nao) => { globalThis.__chamadas.push(['update', tabela, mudanca, q.filtros]); return Promise.resolve({ error: globalThis.__erro ?? null }).then(ok, nao) } }
  q.is = (c, v) => { q.filtros.push(['is', c, v]); return q }; q.in = (c, v) => { q.filtros.push(['in', c, v]); return q }
  return q } }) }`)
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: {
  'next/navigation': falsos + 'navigation.mjs', '@/lib/supabaseClient': falsos + 'supabaseClient.mjs', '@': `${repo}/src` } })
const N = await jiti.import(`${repo}/src/lib/licitacaoNotificacoes.ts`)
const { NotificacoesLista } = await jiti.import(`${repo}/src/components/licitacoes/NotificacoesLista.tsx`)
const { CentralNav, SinoLink, moduloAtivo } = await jiti.import(`${repo}/src/components/licitacoes/CentralNav.tsx`)

// Regras.
assert.equal(N.lerVisao('todas'), 'todas'); assert.equal(N.lerVisao('arquivadas'), 'arquivadas')
for (const v of [undefined, '', 'x', ['todas']]) assert.equal(N.lerVisao(v), 'nao-lidas')
for (const ok of ['/admin/licitacao', '/admin/licitacao/notificacoes', '/admin/licitacao/monitoramento?abertas=1', '/admin/acervotecnico'])
  assert.equal(N.linkSeguro(ok), ok, ok)
for (const ruim of [null, '', 'https://fora.com', '//fora.com', '/admin/licitacaox', '/admin/obras', '/admin/acervotecnicox', '/admin/acervotecnico//fora.com', '/admin/licitacao//fora.com',
  '/admin/licitacao/\\fora', '/admin/licitacao/ x', 'javascript:alert(1)', '/admin/licitacao/' + 'a'.repeat(1000)])
  assert.equal(N.linkSeguro(ruim), null, String(ruim))
const AGORA = new Date('2026-12-15T18:00:00-03:00')
assert.equal(N.quandoChegou('2026-12-15T17:59:40-03:00', AGORA), 'agora')
assert.equal(N.quandoChegou('2026-12-15T17:55:00-03:00', AGORA), 'há 5 min')
assert.equal(N.quandoChegou('2026-12-15T09:02:00-03:00', AGORA), 'hoje, 09:02')
assert.equal(N.quandoChegou('2026-12-15T00:30:00-03:00', AGORA), 'hoje, 00:30')
assert.equal(N.quandoChegou('2026-12-14T23:50:00-03:00', AGORA), 'ontem, 23:50')
assert.equal(N.quandoChegou('2026-12-15T02:30:00Z', AGORA), 'ontem, 23:30', 'dia de Brasília, não UTC')
assert.equal(N.quandoChegou('2026-12-03T10:00:00-03:00', AGORA), '03/12/2026')
assert.deepEqual(N.rotuloSino(null), { curto: null, falado: 'Notificações' })
assert.deepEqual(N.rotuloSino(0), { curto: null, falado: 'Notificações' })
assert.deepEqual(N.rotuloSino(1), { curto: '1', falado: 'Notificações, 1 não lida' })
assert.deepEqual(N.rotuloSino(150), { curto: '99+', falado: 'Notificações, 150 não lidas' })
// Os tipos da tela são os mesmos que o banco aceita.
const sql = readFileSync(`${repo}/supabase/migrations/0068_licitacao_notificacoes.sql`, 'utf8')
const tiposBanco = sql.match(/tipo in \(([^)]+)\)/)[1].match(/'([a-z]+)'/g).map(t => t.slice(1, -1))
assert.deepEqual(Object.keys(N.ROTULO_TIPO).sort(), tiposBanco.sort())
console.log('regras: visão padrão "não lidas", link só da Central, hora de Brasília, sino com 99+, tipos iguais aos do banco')

// Lista.
const ITENS = [
  { id: 'a', tipo: 'alteracao', titulo: 'Retificação na favorita', texto: 'Nova data de abertura.', chave: 'PNCP-1', licitacao_id: null,
    link: '/admin/licitacao/monitoramento/oportunidade?chave=PNCP-1', criada_em: new Date(Date.now() - 5 * 60_000).toISOString(), lida_em: null, arquivada_em: null },
  { id: 'b', tipo: 'aviso', titulo: 'Link de fora', texto: null, chave: null, licitacao_id: null,
    link: 'https://fora.com', criada_em: new Date(Date.now() - 2 * 86_400_000).toISOString(), lida_em: new Date().toISOString(), arquivada_em: null },
]
const render = props => renderToStaticMarkup(React.createElement(NotificacoesLista, props))
let html = render({ itens: ITENS, visao: 'nao-lidas', naoLidas: 1, limite: null })
assert.match(html, /Marcar todas como lidas/)
assert.match(html, /<a href="\/admin\/licitacao\/monitoramento\/oportunidade\?chave=PNCP-1"[^>]*>Retificação na favorita<\/a>/)
assert.doesNotMatch(html, /fora\.com/, 'link de fora não vira link')
assert.match(html, /<p class="[^"]*">Link de fora<\/p>/)
assert.match(html, /Alteração · <time[^>]*>há 5 min<\/time><span class="sr-only"> · não lida<\/span>/)
assert.match(html, /Nova data de abertura\./)
assert.match(html, /Marcar como lida: Retificação na favorita/); assert.match(html, /Marcar como não lida: Link de fora/)
assert.match(html, /Arquivar: Retificação na favorita/)
html = render({ itens: [{ ...ITENS[1], arquivada_em: new Date().toISOString() }], visao: 'arquivadas', naoLidas: 3, limite: 200 })
assert.doesNotMatch(html, /Marcar todas/); assert.doesNotMatch(html, /Marcar como/); assert.match(html, /Desarquivar: Link de fora/)
assert.match(html, /Mostrando as 200 mais recentes/)
for (const [visao, texto] of [['nao-lidas', /Nada novo por aqui/], ['todas', /Nenhuma notificação ainda/], ['arquivadas', /Nenhuma notificação arquivada/]])
  assert.match(render({ itens: [], visao, naoLidas: 0, limite: null }), texto)
assert.doesNotMatch(render({ itens: [], visao: 'nao-lidas', naoLidas: 0, limite: null }), /Marcar todas/)
assert.match(render({ itens: [], visao: 'todas', naoLidas: 0, arquivadas: 2, limite: null }), /Nenhuma notificação fora das arquivadas/, 'com tudo arquivado, "Todas" não diz "ainda"')
console.log('lista: título com link só se for da Central, tipo e hora, ações com nome para leitor de tela, vazios por visão')

// Ações: o que cada botão grava e onde (cliente falso que registra a consulta montada).
const QUANDO = new Date('2026-12-15T21:00:00Z')
assert.deepEqual(N.mudancaPara('lida', { lida_em: null }, QUANDO), { lida_em: '2026-12-15T21:00:00.000Z' })
assert.deepEqual(N.mudancaPara('nao-lida', { lida_em: 'x' }, QUANDO), { lida_em: null })
assert.deepEqual(N.mudancaPara('arquivar', { lida_em: null }, QUANDO), { arquivada_em: '2026-12-15T21:00:00.000Z', lida_em: '2026-12-15T21:00:00.000Z' })
assert.deepEqual(N.mudancaPara('arquivar', { lida_em: '2026-12-01T10:00:00Z' }, QUANDO), { arquivada_em: '2026-12-15T21:00:00.000Z', lida_em: '2026-12-01T10:00:00Z' }, 'mantém quando foi lida')
assert.deepEqual(N.mudancaPara('desarquivar', { lida_em: 'x' }, QUANDO), { arquivada_em: null })
const { supabase: falso } = await import(new URL('./falsos-notificacoes/supabaseClient.mjs', import.meta.url))
globalThis.__chamadas = []
assert.equal((await N.salvarMudanca(falso, 'todas', { lida_em: 'T' })).error, null)
assert.equal((await N.salvarMudanca(falso, ['a', 'b'], { arquivada_em: null })).error, null)
assert.deepEqual(globalThis.__chamadas, [
  ['update', 'licitacao_notificacoes', { lida_em: 'T' }, [['is', 'lida_em', null], ['is', 'arquivada_em', null]]],
  ['update', 'licitacao_notificacoes', { arquivada_em: null }, [['in', 'id', ['a', 'b']]]],
])
console.log('ações: lida, não lida, arquivar (conta como lida, guarda a hora original) e desarquivar; "todas" só as não lidas e não arquivadas')

// Sino e barra.
globalThis.__chamadas = []
const B = '/admin/licitacao'
assert.equal(moduloAtivo(`${B}/notificacoes`), null, 'a central de notificações não marca Minhas licitações')
assert.equal(moduloAtivo(`${B}/minhas`), `${B}/minhas`)
html = renderToStaticMarkup(React.createElement(SinoLink, { naoLidas: 3, atual: false }))
assert.match(html, /^<a [^>]*aria-label="Notificações, 3 não lidas"/); assert.match(html, /^<a [^>]*href="\/admin\/licitacao\/notificacoes"/)
assert.match(html, />3<\/span>/); assert.doesNotMatch(html, /aria-current/)
html = renderToStaticMarkup(React.createElement(SinoLink, { naoLidas: null, atual: true }))
assert.match(html, /aria-label="Notificações"/); assert.match(html, /aria-current="page"/); assert.doesNotMatch(html, /<span/)
globalThis.__caminho = `${B}/notificacoes`
html = renderToStaticMarkup(React.createElement(CentralNav, { sino: React.createElement(SinoLink, { naoLidas: 2, atual: true }) }))
assert.equal([...html.matchAll(/aria-current="page"/g)].length, 1, 'só o sino marcado')
assert.match(html, /<\/nav><a [^>]*href="\/admin\/licitacao\/notificacoes"/, 'o sino fica fora da lista de módulos, à direita')
assert.match(readFileSync(`${repo}/src/app/admin/licitacao/layout.tsx`, 'utf8'), /<CentralNav sino=\{<SinoNotificacoes \/>\} \/>/)
const sino = readFileSync(`${repo}/src/components/licitacoes/SinoNotificacoes.tsx`, 'utf8')
assert.match(sino, /\[caminho, recontar\]/, 'reconta a cada troca de tela e depois de cada ação')
assert.match(sino, /EVENTO_NOTIFICACOES/)
console.log('sino: à direita da barra, com quantas não lidas no nome acessível, marcado só na própria central; reconta ao trocar de tela')

console.log('OK — todos os testes passaram')
