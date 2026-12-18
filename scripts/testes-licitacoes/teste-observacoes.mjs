// Teste do histórico por primeira observação (2.030): contas (src/lib/licitacaoObservacoes.ts) e cartão de Indicadores.
// Uso: node teste-observacoes.mjs C:/Projetos/TyronGestão
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react')
globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: { '@': `${repo}/src` } })
const O = await jiti.import(`${repo}/src/lib/licitacaoObservacoes.ts`)
const { HistoricoObservacoes } = await jiti.import(`${repo}/src/components/licitacoes/HistoricoObservacoes.tsx`)
const { linkOportunidades } = await jiti.import(`${repo}/src/lib/licitacaoOportunidades.ts`)

// Formato da 0058, com os números da produção de 11 a 14/12/2026 (coleta iniciada em 11/12).
const dia = (d, recentes, antigas, semData = 0) => ({ dia: `2026-12-${String(d).padStart(2, '0')}`, recentes, antigas, semData })
const h = { inicio: '2026-12-11', de: '2026-12-11', ate: '2026-12-14', dias: [dia(11, 858, 4036), dia(12, 83, 1203), dia(13, 2, 384), dia(14, 18, 156)] }
const r = O.resumirObservacoes(h)
assert.deepEqual([r.vistas, r.vistasSemana, r.total.recentes, r.total.antigas, r.total.semData], [6740, 6740, 961, 5779, 0])
assert.deepEqual([r.cortado, r.escala, r.comecaNaColeta], [true, 1286, true])
assert.equal(O.dicaDia(h.dias[2], h.inicio), '13/12: 386 vistas pela primeira vez — 2 publicadas na semana, 384 publicadas antes')
assert.equal(O.dicaDia(h.dias[0], h.inicio), '11/12 (início da coleta): 4.894 vistas pela primeira vez — 858 publicadas na semana, 4.036 publicadas antes')
assert.equal(O.dicaDia(dia(15, 0, 0), h.inicio), '15/12: nenhuma vista pela primeira vez')
assert.equal(O.dicaDia(dia(15, 1, 0), null), '15/12: 1 vista pela primeira vez — 1 publicada na semana')
// Sem corte: início fora da janela, ou só o dia do início com dados, ou o início não é o maior.
assert.equal(O.resumirObservacoes({ ...h, inicio: '2026-11-01', de: '2026-11-15' }).cortado, false)
assert.deepEqual(O.resumirObservacoes({ ...h, dias: [dia(11, 5, 5), dia(12, 0, 0)] }).cortado, false)
assert.equal(O.resumirObservacoes({ ...h, dias: [dia(11, 1, 0), dia(12, 9, 0)] }).cortado, false)
// Últimos 7 dias contam só o fim da janela.
const longa = { inicio: null, de: '2026-12-01', ate: '2026-12-10', dias: Array.from({ length: 10 }, (_, i) => dia(i + 1, 1, 2)) }
assert.deepEqual([O.resumirObservacoes(longa).vistas, O.resumirObservacoes(longa).vistasSemana, O.resumirObservacoes(longa).comecaNaColeta], [30, 21, false])
console.log('contas: totais do período e dos últimos 7 dias, dia do início da coleta fora da escala só quando achata os outros, dicas por dia')

const link = linkOportunidades({ termos: ['obra'], novasDias: 7 })
const html = renderToStaticMarkup(React.createElement(HistoricoObservacoes, { historico: h, linkSemana: link }))
const texto = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.match(texto, /Vistas pela primeira vez, por dia Ver as dos últimos 7 dias →/)
assert.match(texto, /Vistas no período 6\.740 Nos últimos 7 dias 6\.740 Publicadas na semana \(7 dias\) 961 Publicadas antes \(7 dias\) 5\.779/)
assert.match(texto, /Publicadas até 7 dias antes de vistas 961 Publicadas antes \(carga inicial ou coleta do passado\) 5\.779/)
assert.doesNotMatch(texto, /Sem data de publicação/)                        // sem dados sem data, sem legenda
assert.ok(html.includes(`href="${link.replace(/&/g, '&amp;')}"`))
assert.match(html, /title="11\/12 \(início da coleta\): 4\.894 vistas/)
assert.equal((html.match(/data-corte="true"/g) ?? []).length, 1)              // corte marcado só no dia do início
assert.match(texto, /4\.894 /)                                               // número do dia cortado escrito
assert.match(html, /style="height:140px"/)                                    // dia cortado na altura máxima
assert.match(html, /style="height:42\.02[0-9]*px"/)                            // 13/12: 386/1286 de 140
assert.match(html, /<div class="sr-only"><table><caption>Oportunidades vistas pela primeira vez por dia<\/caption>/)
assert.match(texto, /A coleta começou em 11\/12: o primeiro dia traz tudo o que já estava publicado\. A coluna de 11\/12 \(início da coleta\) está cortada/)
// Pilha: na coluna, a parte das publicadas na semana fica embaixo (primeira do flex-col-reverse).
assert.match(html, /flex-col-reverse[^>]*>(<span data-corte[^>]*><\/span>)?<span class="block w-full shrink-0" style="height:[0-9.]+%;background:#338ced"/)
const vazio = renderToStaticMarkup(React.createElement(HistoricoObservacoes, { historico: { ...h, dias: h.dias.map(d => dia(Number(d.dia.slice(8)), 0, 0)) }, linkSemana: link }))
assert.match(vazio, /Nenhuma oportunidade vista pela primeira vez de 11\/12 a 14\/12 com estes filtros/)
assert.doesNotMatch(vazio, /<table/)
const comSemData = renderToStaticMarkup(React.createElement(HistoricoObservacoes, { historico: { ...longa, dias: [...longa.dias.slice(0, 9), dia(10, 0, 0, 4)] }, linkSemana: link }))
assert.match(comSemData, /Sem data de publicação/)
assert.match(comSemData, /De 01\/12 a 10\/12\./)
console.log('cartão: números, legenda só com o que existe, atalho com o filtro, corte marcado com o número, pilha de baixo para cima, tabela oculta, vazio, sem data')
console.log('OK — todos os testes passaram')
