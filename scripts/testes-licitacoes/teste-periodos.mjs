// Teste do 2.021 (Indicadores: publicações por dia, semana, mês ou ano): leitura da escala, link de cada
// escala com o filtro, limite de períodos, ordem, sem data, legenda, link de cada linha para Oportunidades
// com as datas de publicação, link para Relatórios e a ligação na tela (com a volta ao mês sem a 0074).
// Uso: node teste-periodos.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { carregarTs } from './apoio.mjs'

const repo = process.argv[2]
const ts = carregarTs(repo)
const P = await ts('src/lib/licitacaoPeriodos.ts')
const F = await ts('src/lib/licitacaoFiltros.ts')

// ── Escala ──────────────────────────────────────────────────────────────────
assert.equal(P.lerEscala(undefined), 'mes')
assert.equal(P.lerEscala('dia'), 'dia')
assert.equal(P.lerEscala(['ano', 'dia']), 'ano')
assert.equal(P.lerEscala('constructor'), 'mes', 'nome herdado do objeto não vale')
assert.equal(P.lerEscala('hora'), 'mes')
assert.equal(P.linkEscala({}, 'mes'), '/admin/licitacao/monitoramento/dashboard')
assert.equal(P.linkEscala({}, 'dia'), '/admin/licitacao/monitoramento/dashboard?escala=dia')
const filtro = { termos: ['obras'], abertas: true }
const comFiltro = P.linkEscala(filtro, 'semana')
assert.match(comFiltro, /^\/admin\/licitacao\/monitoramento\/dashboard\?.*busca=obras.*&escala=semana$/)
assert.deepEqual(F.lerFiltro(Object.fromEntries(new URL('http://x' + comFiltro).searchParams)), filtro, 'a escala não muda o filtro')
console.log('escala: mês por padrão, dia/semana/ano pela URL, valor estranho volta ao mês; link mantém o filtro')

// ── Períodos ────────────────────────────────────────────────────────────────
const linha = (grupo, quantidade, de, ate) => ({ grupo, rotulo: grupo || 'Sem data de publicação', quantidade, abertas: 0, sem_valor: 0, valor: 0, de, ate })
const dias = Array.from({ length: 20 }, (_, i) => { const d = `2026-12-${String(20 - i).padStart(2, '0')}`; return linha(d, i + 1, d, d) })
const banco = [linha('total', 999, null, null), linha('', 3, null, null), ...dias.slice().reverse()]   // fora de ordem
const d = P.montarPeriodos(banco, filtro, 'dia')
assert.equal(d.titulo, 'Publicações por dia')
assert.equal(d.linhas.length, 14)
assert.deepEqual(d.linhas.slice(0, 2).map(l => l.rotulo), ['20/12/2026', '19/12/2026'], 'mais recente primeiro')
assert.equal(d.maisAntigos, 6)
assert.equal(d.semData, 3)
assert.equal(d.maior, 14)
assert.equal(d.legenda, 'Os 14 dias mais recentes com publicação')
const link = new URL('http://x' + d.linhas[0].link)
assert.equal(link.pathname, '/admin/licitacao/monitoramento')
assert.deepEqual(F.lerFiltro(Object.fromEntries(link.searchParams)), { ...filtro, publicadaDe: '2026-12-20', publicadaAte: '2026-12-20' })
assert.equal(d.linkTodos, '/admin/licitacao/monitoramento/relatorios?busca=obras&abertas=1&escala=dia')
console.log('dia: 14 mais recentes, em ordem, sem data à parte, cada linha abre Oportunidades com a data de publicação, "ver todos" em Relatórios')

const s = P.montarPeriodos([linha('total', 9, null, null), linha('2026-12-14', 5, '2026-12-14', '2026-12-20'), linha('2026-11-30', 4, '2026-11-30', '2026-12-06')], {}, 'semana')
assert.deepEqual(s.linhas.map(l => l.rotulo), ['14/12 a 20/12/2026', '30/11 a 06/12/2026'])
assert.equal(s.legenda, 'Todas as 2 semanas com publicação')
assert.equal(s.maisAntigos, 0)
assert.deepEqual(F.lerFiltro(Object.fromEntries(new URL('http://x' + s.linhas[1].link).searchParams)), { publicadaDe: '2026-11-30', publicadaAte: '2026-12-06' })
assert.equal(s.linkTodos, '/admin/licitacao/monitoramento/relatorios?escala=semana')
// O filtro de publicação já existente recorta a semana nas pontas.
const r = P.montarPeriodos([linha('total', 4, null, null), linha('2026-11-30', 4, '2026-11-30', '2026-12-06')], { publicadaDe: '2026-12-02' }, 'semana')
assert.deepEqual(F.lerFiltro(Object.fromEntries(new URL('http://x' + r.linhas[0].link).searchParams)), { publicadaDe: '2026-12-02', publicadaAte: '2026-12-06' })
const m = P.montarPeriodos([linha('total', 7, null, null), linha('2026-12-01', 7, '2026-12-01', '2026-12-31')], {}, 'mes')
assert.deepEqual([m.titulo, m.linhas[0].rotulo, m.legenda], ['Publicações por mês', 'dezembro de 2026', 'O único mês com publicação'])
const a = P.montarPeriodos([linha('total', 7, null, null), linha('2026-01-01', 5, '2026-01-01', '2026-12-31'), linha('2025-01-01', 2, '2025-01-01', '2025-12-31')], {}, 'ano')
assert.deepEqual(a.linhas.map(l => l.rotulo), ['2026', '2025'])
assert.equal(a.legenda, 'Todos os 2 anos com publicação')
const v = P.montarPeriodos([linha('total', 0, null, null)], {}, 'ano')
assert.deepEqual([v.linhas.length, v.legenda, v.maior, v.semData], [0, '', 1, 0])
const so = P.montarPeriodos([linha('total', 2, null, null), linha('', 2, null, null)], {}, 'dia')
assert.deepEqual([so.linhas.length, so.semData], [0, 2])
console.log('semana, mês e ano com nomes e legendas certos; recorte respeita o filtro de publicação; vazio e só sem data sem erro')

// ── Tela ────────────────────────────────────────────────────────────────────
const tela = readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/dashboard/page.tsx`, 'utf8')
assert.match(tela, /db\.rpc\('licitacao_relatorio', \{ p_filtro: filtroParaBanco\(filtro\), p_agrupar: 'periodo', p_escala: escala \}\)/)
assert.match(tela, /const escala = lerEscala\(sp\.escala\)/)
assert.match(tela, /if \(dimensao === 'mes' && periodos\) return <CartaoPeriodos/)
assert.match(tela, /depois da migração 0074 no banco/)
assert.match(tela, /aria-label="Escala do período"/)
console.log('tela: lê a escala, usa a função do relatório, troca o cartão do mês e volta ao mês de antes sem a 0074')

console.log('OK — todos os testes passaram')
