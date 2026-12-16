// Teste dos gráficos de Indicadores (GraficosIndicadores): números visíveis e ligações para Oportunidades
// com o filtro atual mais o recorte de cada barra ou célula.
// Uso: node teste-graficos.mjs C:/Projetos/TyronGestão
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react')
globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: { '@': `${repo}/src` } })
const { GraficosIndicadores, reaisCurtos } = await jiti.import(`${repo}/src/components/licitacoes/GraficosIndicadores.tsx`)
const { lerFiltro } = await jiti.import(`${repo}/src/lib/licitacaoFiltros.ts`)

const g = {
  resumo: { total: 10, valor: 2.5e6, semValor: 2, abertas: 6, valorAbertas: 1.2e6, abertasSemValor: 1 },
  faixasPrazo: [{ ordem: 1, rotulo: 'Até 2 dias', de: 0, ate: 2 }, { ordem: 5, rotulo: 'Mais de 30 dias', de: 31, ate: null }],
  situacaoPrazo: [{ situacaoId: 2, situacao: 'Suspensa', faixa: 1, quantidade: 3 }, { situacaoId: null, situacao: 'Sem situação oficial', faixa: 5, quantidade: 3 }],
  orgaos: [{ orgao: 'PREFEITURA A', cnpj: '11111111000111', quantidade: 4, valor: 2e6 }, { orgao: 'Fundo C', cnpj: null, quantidade: 2, valor: 0 }],
  faixasValor: [{ ordem: 2, rotulo: 'R$ 80 mil a 500 mil', minimo: 80000.01, maximo: 500000, quantidade: 5 }, { ordem: 1, rotulo: 'Até R$ 80 mil', minimo: null, maximo: 80000, quantidade: 0 }],
  esferas: [{ esfera: 'M', quantidade: 6, valor: 1e6 }, { esfera: null, quantidade: 4, valor: 0 }],
}
const html = renderToStaticMarkup(React.createElement(GraficosIndicadores, { g, filtro: { termos: ['obra'] }, hoje: '2026-12-30' }))
const links = [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'))
const filtroDe = trecho => { const l = links.find(h => trecho(lerFiltro(new URLSearchParams(h.split('?')[1])), h)); assert.ok(l, 'ligação ausente'); return lerFiltro(new URLSearchParams(l.split('?')[1])) }

assert.deepEqual(filtroDe(f => f.situacoes?.[0] === 2), { termos: ['obra'], abertas: true, situacoes: [2], prazoDe: '2026-12-30', prazoAte: '2027-01-01' })
assert.deepEqual(filtroDe(f => f.prazoDe === '2027-01-30' && !f.situacoes), { termos: ['obra'], abertas: true, prazoDe: '2027-01-30' })   // total da coluna sem fim
assert.equal(links.filter(h => /situacao=/.test(h)).length, 1)   // sem situação oficial não vira filtro
assert.deepEqual(filtroDe(f => f.orgaos?.[0] === '11111111000111'), { termos: ['obra'], orgaos: ['11111111000111'] })
assert.deepEqual(filtroDe(f => f.orgaos?.[0] === 'Fundo C'), { termos: ['obra'], orgaos: ['Fundo C'] })
assert.deepEqual(filtroDe(f => f.valorMin === 80000.01), { termos: ['obra'], valorMin: 80000.01, valorMax: 500000 })
assert.deepEqual(filtroDe(f => f.esferas?.[0] === 'M'), { termos: ['obra'], esferas: ['M'] })
assert.ok(links.some(h => /abertas=1/.test(h) && !/situacao|prazo/.test(h)))   // cartão "com prazo aberto"
console.log('ligações: célula (situação + prazo), total da coluna, órgão por CNPJ ou nome, faixa de valor e esfera, sempre com o filtro atual')

for (const texto of ['>3<', 'Suspensa', 'Sem situação oficial', 'R$ 2,5 mi em valor estimado · 2 sem valor informado', '>Não informada<', '2 registros sem valor informado']) assert.ok(html.includes(texto), texto)
assert.deepEqual([reaisCurtos(950), reaisCurtos(80000), reaisCurtos(2.5e6), reaisCurtos(1.25e9)], ['R$ 950', 'R$ 80 mil', 'R$ 2,5 mi', 'R$ 1,3 bi'])
assert.ok(!html.includes('NaN'))
console.log('números visíveis em cada célula e barra; faixas sem registro mostram zero; valores curtos')
const vazio = renderToStaticMarkup(React.createElement(GraficosIndicadores, { g: { ...g, situacaoPrazo: [], orgaos: [], esferas: [] }, filtro: {}, hoje: '2026-12-30' }))
assert.ok(vazio.includes('Nenhuma oportunidade com prazo aberto') && vazio.includes('Sem dados.'))
console.log('sem dados: avisos no lugar dos gráficos')
console.log('OK — todos os testes passaram')
