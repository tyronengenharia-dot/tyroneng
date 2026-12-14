// Teste do mapa (1.058, 2.074–2.078): malha do IBGE, funções de src/lib/licitacaoMapa.ts e o componente
// desenhado com dados de exemplo. Uso: node teste-mapa.mjs C:/Projetos/TyronGestão
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react')
globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const falsos = fileURLToPath(new URL('./falsos-mapa/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'navigation.mjs', 'export const useRouter = () => ({ refresh() {}, push() {} }); export const usePathname = () => "/"')
writeFileSync(falsos + 'supabase.mjs', 'export const supabase = {}')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: {
  'next/navigation': falsos + 'navigation.mjs', '@/lib/supabaseClient': falsos + 'supabase.mjs', '@': `${repo}/src` } })
const M = await jiti.import(`${repo}/src/lib/licitacaoMapa.ts`)
const { MapaCliente } = await jiti.import(`${repo}/src/components/licitacoes/MapaCliente.tsx`)
const { SedeEmpresa, lerCoordenadas } = await jiti.import(`${repo}/src/components/licitacoes/SedeEmpresa.tsx`)

// Malha: os 92 municípios do cadastro da 0022, com os mesmos nomes, contornos válidos e centro dentro da área.
const malha = JSON.parse(readFileSync(`${repo}/src/lib/malhaRj.json`, 'utf8'))
const nomes = JSON.parse(readFileSync(`${repo}/src/lib/municipiosRj.json`, 'utf8'))
const cadastro = Object.fromEntries([...readFileSync(`${repo}/supabase/migrations/0022_licitacao_municipios_ibge.sql`, 'utf8')
  .matchAll(/\((33\d{5}), '([^']+)', 33, 'RJ'\)/g)].map(m => [m[1], m[2]]))
assert.equal(Object.keys(cadastro).length, 92)
assert.equal(malha.municipios.length, 92)
assert.deepEqual(Object.fromEntries(malha.municipios.map(m => [String(m.codigo), m.nome])), cadastro)
assert.deepEqual(nomes, cadastro)
for (const m of malha.municipios) {
  assert.match(m.d, /^(M[\d. L]+Z)+$/, m.nome)
  assert.ok(m.centro[0] > 0 && m.centro[0] < malha.largura && m.centro[1] > 0 && m.centro[1] < malha.altura, m.nome)
  assert.ok(['ibge', 'interno'].includes(m.origem))
}
assert.equal(malha.largura, 1000)
// Niterói fica a leste do Rio de Janeiro e ao sul de Petrópolis; Campos dos Goytacazes, mais a leste que todos.
const c = n => malha.municipios.find(m => m.nome === n).centro
assert.ok(c('Niterói')[0] > c('Rio de Janeiro')[0] && c('Niterói')[1] > c('Petrópolis')[1] && c('Campos dos Goytacazes')[0] > c('Macaé')[0])
console.log(`malha: 92 municípios iguais ao cadastro da 0022, contornos válidos, ${(JSON.stringify(malha).length / 1024).toFixed(0)} KB, posições coerentes`)

assert.deepEqual(M.lerMapa({}), { vista: 'calor', medida: 'quantidade', selecionado: null })
assert.deepEqual(M.lerMapa(new URLSearchParams('vista=bolhas&medida=valor&sel=3303302')), { vista: 'bolhas', medida: 'valor', selecionado: 3303302 })
assert.deepEqual(M.lerMapa({ vista: 'x', medida: ['abertas'], sel: '3550308' }), { vista: 'calor', medida: 'abertas', selecionado: null })
assert.equal(M.linkMapa({}), '/admin/licitacao/monitoramento/mapa?todas=1')
assert.equal(M.linkMapa({}, { vista: 'bolhas' }), '/admin/licitacao/monitoramento/mapa?vista=bolhas&todas=1')
assert.equal(M.linkMapa({ abertas: true }, { vista: 'calor', medida: 'quantidade', selecionado: 3303302 }), '/admin/licitacao/monitoramento/mapa?abertas=1&sel=3303302')
console.log('URL: vista, medida e município lidos e validados; padrão fora da URL; "todas=1" quando não há filtro')

assert.equal(M.faixa(0, 100), null); assert.equal(M.faixa(5, 0), null)
assert.equal(M.faixa(100, 100), 5); assert.equal(M.faixa(1, 100), 0)
const fx = [1, 2, 5, 10, 30, 100, 858].map(v => M.faixa(v, 858))
assert.deepEqual(fx, [...fx].sort((a, b) => a - b))
const lim = M.limitesFaixas(858)
assert.equal(lim[0], 1); assert.deepEqual(lim, [...lim].sort((a, b) => a - b))
for (let i = 1; i < lim.length; i++) { assert.equal(M.faixa(lim[i], 858), i, `limite ${i}`); assert.equal(M.faixa(lim[i] - 1, 858), i - 1, `abaixo do limite ${i}`) }
assert.deepEqual(M.limitesFaixas(0), [0, 0, 0, 0, 0, 0])
assert.equal(M.raio(0, 10), 0); assert.equal(M.raio(10, 10), 30); assert.equal(M.raio(0.001, 10), 3)
assert.ok(Math.abs(M.raio(25, 100) / M.raio(100, 100) - 0.5) < 1e-9)   // área proporcional
console.log('cor: faixas logarítmicas crescentes com limites exatos na legenda; bolha com área proporcional e tamanho mínimo')

assert.equal(M.reaisMapa(33.1e9), 'R$ 33,1 bi'); assert.equal(M.reaisMapa(1.31e6), 'R$ 1,3 mi'); assert.equal(M.reaisMapa(80000), 'R$ 80 mil'); assert.equal(M.reaisMapa(12), 'R$ 12')
assert.equal(M.formatarMedida('quantidade', 1234), '1.234')
const niteroi = { codigo: 3303302, quantidade: 223, abertas: 34, valor: 1.3e9, valorAbertas: 31.6e6, semValor: 10, execucao: 2, unidade: 48, ente: 173,
  orgaos: [{ orgao: 'EMPRESA INFRA E OBRAS DE NITEROI', quantidade: 63 }] }
assert.deepEqual(M.descreverOrigens(niteroi), ['2 · execução confirmada no edital', '48 · município da unidade compradora', '173 · ente informante (TCE-RJ)'])
assert.equal(M.noMeio('Ente informante (TCE-RJ)'), 'ente informante (TCE-RJ)')
console.log('textos: reais curtos, contagens em pt-BR, origem da posição em ordem de precisão sem estragar a sigla')

const dados = { total: 300, valor: 2e9, abertas: 50, noRj: 280, semLocal: 15, foraRj: [{ uf: 'SP', quantidade: 5 }],
  municipios: [niteroi, { ...niteroi, codigo: 3304557, quantidade: 57, abertas: 16, valor: 4e8, execucao: 0, unidade: 57, ente: 0, semValor: 0, orgaos: [] }] }
const html = renderToStaticMarkup(React.createElement(MapaCliente, { dados, filtro: { abertas: true }, vistaInicial: 'calor', medidaInicial: 'quantidade', selecionadoInicial: null }))
const texto = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.equal([...html.matchAll(/<path data-codigo=/g)].length, 92)
assert.equal([...html.matchAll(new RegExp(`fill="${M.COR_SEM_REGISTRO}"`, 'g'))].length, 90)
assert.match(html, /<path data-codigo="3303302" d="[^"]+" fill="#9dc8f7"/)   // o maior no tom mais claro
assert.match(texto, /300 oportunidades 50 com prazo aberto · R\$ 2 bi estimados/)
assert.match(texto, /280 em municípios do RJ, no mapa 15 sem município identificável .* 5 com unidade fora do RJ \(SP 5\)/)
assert.match(texto, /Municípios por oportunidades · 2 com registros/)
assert.ok(texto.indexOf('Niterói 223 34') < texto.indexOf('Rio de Janeiro 57 16'), 'maior primeiro')
assert.match(texto, /execução 2 · unidade 48 · ente 173/)
assert.match(html, /href="\/admin\/licitacao\/monitoramento\?abertas=1&amp;local=3303302"/)
assert.match(html, /aria-pressed="true"[^>]*>Mapa de calor/)
assert.equal([...html.matchAll(/<text /g)].length, 2)   // rótulo direto só nos municípios com registros (até 5)
assert.doesNotMatch(html, /<circle data-codigo/)
console.log('componente (calor): 92 contornos, sem registro em cinza, maior no tom mais claro, resumo do estado, tabela do maior para o menor com origem e link da lista')

const bolhas = renderToStaticMarkup(React.createElement(MapaCliente, { dados, filtro: {}, vistaInicial: 'bolhas', medidaInicial: 'valor', selecionadoInicial: 3303302 }))
const tb = bolhas.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.equal([...bolhas.matchAll(/<circle data-codigo=/g)].length, 2)
assert.equal([...bolhas.matchAll(new RegExp(`<path data-codigo="\\d+" d="[^"]+" fill="${M.COR_SEM_REGISTRO}"`, 'g'))].length, 92)
assert.match(bolhas, /stroke="#FF5A1F"/)
assert.match(tb, /Niterói .* Oportunidades 223 Com prazo aberto 34 Valor estimado R\$ 1,3 bi Valor com prazo aberto R\$ 31,6 mi/)
assert.match(tb, /10 sem valor informado não entram na soma/)
assert.match(tb, /Ver as 223 oportunidades Prazos deste município no calendário/)
assert.match(bolhas, /href="\/admin\/licitacao\/monitoramento\/calendario\?local=3303302"/)
assert.match(tb, /Área da bolha proporcional a valor estimado · maior: Niterói, R\$ 1,3 bi/)
assert.match(tb, /Municípios por valor estimado/)
const vazio = renderToStaticMarkup(React.createElement(MapaCliente, { dados: { ...dados, municipios: [] }, filtro: {}, vistaInicial: 'calor', medidaInicial: 'abertas', selecionadoInicial: 3300100 }))
assert.match(vazio.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /Angra dos Reis .* Nenhuma oportunidade neste município com estes filtros\. .* Nenhum município com oportunidades nestes filtros\./)
console.log('componente (bolhas): bolha só onde há registro, contorno do escolhido, detalhe com links da lista e do calendário; vazio explicado')

// 2.073, 2.077 · Sede, distância e raio.
const P = malha.projecao
const geo = c => malha.municipios.find(m => m.codigo === c).geo
for (const m of malha.municipios) {
  const [x, y] = M.projetar(m.geo, P)
  assert.ok(x >= 0 && x <= malha.largura && y >= 0 && y <= malha.altura, m.nome)
  if (m.origem === 'ibge') assert.ok(Math.hypot(x - m.centro[0], y - m.centro[1]) < 0.2, m.nome)   // mesmo ponto do centro desenhado
}
// 100 km na malha ≈ distância de 100 km medida no chão (norte–sul e leste–oeste).
const km100 = M.kmNaMalha(100, P)
const [a, b] = [M.projetar([-43, -22.5], P), M.projetar([-43, -22.5 - 100 / 111.195], P)]
assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - km100) < 0.5)
const lon = 100 / (111.195 * Math.cos(-22.06 * Math.PI / 180))
assert.ok(Math.abs(M.distanciaKm([-43, -22.06], [-43 + lon, -22.06]) - 100) < 0.2)
assert.equal(M.distanciaKm(geo(3304557), geo(3303302)), 41.3)
assert.equal(M.formatarKm(41.3), '41 km'); assert.equal(M.formatarKm(8.44), '8,4 km'); assert.equal(M.formatarKm(0), '0 km'); assert.equal(M.formatarKm(248.5), '249 km')
assert.deepEqual(lerCoordenadas('-22.9744, -43.3925'), [-22.9744, -43.3925])
assert.deepEqual(lerCoordenadas(' -22,97441 ; -43,39251 '), [-22.97441, -43.39251])
assert.deepEqual(lerCoordenadas('-22.9744 -43.3925'), [-22.9744, -43.3925])
for (const ruim of ['-43.39, -22.97', '-23.9, -43.3', '22.97, 43.39', 'Barra', '', '-22.97']) assert.equal(lerCoordenadas(ruim), null, ruim)
console.log('sede: projeção igual à da malha, raio do círculo na escala certa, distância de haversine, km curtos, coordenadas coladas do Google Maps lidas e as trocadas recusadas')

const sede = { endereco: 'Avenida Ator José Wilker, 600 · Barra Olímpica · Rio de Janeiro/RJ', codigoIbge: 3304557, latitude: geo(3304557)[1], longitude: geo(3304557)[0],
  origem: 'municipio', fonte: null, alteradaEm: '2026-12-14T20:00:00Z' }
const comSede = renderToStaticMarkup(React.createElement(MapaCliente, { dados, filtro: { abertas: true, raioKm: 50 }, vistaInicial: 'calor', medidaInicial: 'quantidade', selecionadoInicial: 3303302, sede }))
const ts = comSede.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.match(ts, /Distância da sede: qualquer até 25 km até 50 km até 100 km até 200 km em linha reta até o centro do município/)
assert.match(comSede, /aria-current="true"[^>]*>até 50 km/)
assert.match(comSede, /href="\/admin\/licitacao\/monitoramento\/mapa\?abertas=1&amp;sel=3303302"[^>]*>qualquer/)
assert.match(comSede, /href="\/admin\/licitacao\/monitoramento\/mapa\?abertas=1&amp;raio=100&amp;sel=3303302"/)
const [sx, sy] = M.projetar(geo(3304557), P)
assert.ok(comSede.includes(`r="${M.kmNaMalha(50, P)}" fill="none"`), 'círculo de 50 km')
assert.ok(comSede.includes(`cx="${sx}" cy="${sy}" r="8"`), 'marcador da sede')
assert.match(ts, /Sede · tracejado: 50 km/)
assert.match(ts, /Niterói 41 km da sede, em linha reta até o centro do município/)
assert.match(ts, /Da sede/); assert.match(ts, /Niterói 223 34 R\$ 1,3 bi 10 sem valor 41 km/); assert.match(ts, /Rio de Janeiro 57 16 R\$ 400 mi 0 km/)
assert.match(comSede, /href="\/admin\/licitacao\/monitoramento\?abertas=1&amp;(local=3303302&amp;raio=50|raio=50&amp;local=3303302)"/)   // a lista leva o raio junto
const semSede = renderToStaticMarkup(React.createElement(MapaCliente, { dados, filtro: {}, vistaInicial: 'calor', medidaInicial: 'quantidade', selecionadoInicial: null, sede: null }))
assert.doesNotMatch(semSede, /Distância da sede|Da sede|r="8"/)
const est = renderToStaticMarkup(React.createElement(MapaCliente, { dados, filtro: { raioKm: 50 }, vistaInicial: 'calor', medidaInicial: 'quantidade', selecionadoInicial: null, sede }))
assert.match(est.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /280 em municípios do RJ, no mapa, com centro até 50 km da sede/)
console.log('mapa com sede: botões de distância com o atual marcado e os demais filtros mantidos, marcador, círculo tracejado, distância no detalhe e na tabela, lista com o raio; sem sede, nada disso')

const card = renderToStaticMarkup(React.createElement(SedeEmpresa, { sede })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.match(card, /Sede da empresa Avenida Ator José Wilker, 600 · Barra Olímpica · Rio de Janeiro\/RJ Posição no mapa: centro do município \(IBGE\) de Rio de Janeiro · -22,9255, -43,458 · alterada em 14\/12\/2026/)
assert.match(card, /Distância em linha reta da sede até o centro do município da oportunidade \(centroide do IBGE\), não pela estrada\. Alterar/)
const informada = renderToStaticMarkup(React.createElement(SedeEmpresa, { sede: { ...sede, origem: 'informada', fonte: 'Google Maps', latitude: -22.9744, longitude: -43.3925 } }))
assert.match(informada.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /coordenadas informadas pela Tyron \(fonte: Google Maps\) · -22,9744, -43,3925/)
console.log('cartão da sede: endereço, origem e coordenadas da posição, data e como a distância é medida')
console.log('OK — todos os testes passaram')
