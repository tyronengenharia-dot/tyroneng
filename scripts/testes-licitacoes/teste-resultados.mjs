// Teste da série de vitórias e perdas (2.029): regras (src/lib/licitacaoResultados.ts) e cartão do Painel.
// Uso: node teste-resultados.mjs C:/Projetos/TyronGestão
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react')
globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: { '@': `${repo}/src` } })
const R = await jiti.import(`${repo}/src/lib/licitacaoResultados.ts`)
const { ResultadosCartao } = await jiti.import(`${repo}/src/components/licitacoes/ResultadosCartao.tsx`)

const HOJE = '2026-12-14'
const l = (id, status, resultado_em, extra = {}) => ({ id, titulo: 'Licitação ' + id, orgao: null, valor_estimado: null,
  data_entrega: null, data_disputa: null, hora_disputa: null, responsavel: null, status, resultado_em, ...extra })
const linhas = [
  l('a', 'ganhou', '2026-12-10', { valor_contratado: '280000.50' }),
  l('b', 'ganhou', '2026-12-02T00:00:00', { valor_contratado: 100000 }),
  l('c', 'perdeu', '2026-11-20'),
  l('d', 'ganhou', '2026-10-05', { valor_contratado: null }),
  l('e', 'ganhou', '2026-10-01'),
  l('f', 'ganhou', '2026-09-30'),
  l('g', 'perdeu', '2026-01-15'),                    // primeiro mês da janela (jan/26 a dez/26)
  l('h', 'perdeu', '2025-12-31'),                    // fora da janela
  l('i', 'ganhou', null),                            // sem data
  l('j', 'perdeu', '2026-12-12', { etapa: 'descartada' }),   // descartada: não entra
  l('k', 'enviada', null),                           // em andamento: não entra
]
const s = R.serieResultados(linhas, HOJE)
assert.deepEqual([s.meses[0].mes, s.meses[11].mes, s.meses.length, s.meses[11].rotulo, s.meses[0].rotulo], ['2026-01', '2026-12', 12, 'dez/26', 'jan/26'])
assert.deepEqual(s.meses.map(m => [m.ganhas, m.perdidas]), [[0, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [1, 0], [2, 0], [0, 1], [2, 0]])
assert.equal(s.meses[11].valorGanho, 380000.5)
assert.deepEqual([s.ganhas, s.perdidas, s.foraDaJanela, s.semData], [6, 3, 2, 1])
assert.deepEqual(s.recentes.map(r => r.id), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'])
assert.deepEqual(s.sequencia, { resultado: 'ganhou', vezes: 2 })
assert.equal(s.maiorSequenciaVitorias, 3)                    // f, e, d
assert.equal(R.textoSequencia(s.sequencia), 'Sequência atual: 2 vitórias seguidas')
assert.equal(R.textoSequencia({ resultado: 'perdeu', vezes: 1 }), 'Último resultado: 1 derrota')
assert.equal(R.textoSequencia(null), 'Nenhum resultado com data ainda.')
// Virada de ano na janela e janela curta.
assert.deepEqual(R.serieResultados([], '2027-02-01', 4).meses.map(m => m.mes), ['2026-11', '2026-12', '2027-01', '2027-02'])
console.log('regras: 12 meses de Brasília com virada de ano, ganhas e perdidas por mês, valor contratado, descartada e em andamento fora, sem data e antigas contadas à parte, sequência atual e maior série')

const html = renderToStaticMarkup(React.createElement(ResultadosCartao, { serie: s, className: 'cartao' }))
const texto = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.match(texto, /Vitórias e perdas .* Ganhas 6 Perdidas 3/)
assert.match(html, /title="dez\/26: 2 ganhas, 0 perdidas · contratado R\$ 380\.001"/)
assert.match(html, /title="nov\/26: 0 ganhas, 1 perdida"/)
assert.match(html, /<div class="sr-only"><table><caption>Licitações ganhas e perdidas por mês do resultado<\/caption>/)
assert.match(texto, /Fora do gráfico: 1 sem data do resultado e 1 com mais de 12 meses\./)
assert.match(texto, /Sequência atual: 2 vitórias seguidas · maior série de vitórias: 3/)
assert.equal((html.match(/href="\/admin\/licitacao\/minhas\?id=/g) ?? []).length, 9)
assert.match(texto, /Licitação a: Ganha, 10\/12\/2026/)
assert.match(texto, /Licitação i: Ganha, sem data/)
// Rótulos dos meses alternados a partir do atual: dez, out, ago...
assert.match(texto, /fev\/26 abr\/26 jun\/26 ago\/26 out\/26 dez\/26/)
assert.doesNotMatch(texto, /jan\/26 mar\/26/)
const vazio = renderToStaticMarkup(React.createElement(ResultadosCartao, { serie: R.serieResultados([l('k', 'enviada', null)], HOJE) }))
assert.match(vazio, /Nenhuma licitação ganha ou perdida ainda/)
assert.doesNotMatch(vazio, /<table/)
const comCustos = renderToStaticMarkup(React.createElement(ResultadosCartao, { serie: s, custos: { gasto: 1850.4, aDevolver: 15000 } })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.match(comCustos, /Custo de participação nos últimos 12 meses: R\$ 1\.850 · garantias a devolver: R\$ 15\.000/)
const semCustos = renderToStaticMarkup(React.createElement(ResultadosCartao, { serie: s, custos: { gasto: 0, aDevolver: 0 } }))
assert.doesNotMatch(semCustos, /Custo de participação/)
assert.match(renderToStaticMarkup(React.createElement(ResultadosCartao, { serie: R.serieResultados([], HOJE), custos: { gasto: 10, aDevolver: 0 } })), /Nenhuma licitação ganha[^]*Custo de participação/)
console.log('custos (2.072): gasto de 12 meses e garantias a devolver no rodapé, também sem resultados; nada quando zero')
console.log('cartão: legenda com totais, dica por mês, tabela para leitor de tela, fora do gráfico explicado, sequência, links dos últimos resultados, vazio sem gráfico')
console.log('OK — todos os testes passaram')
