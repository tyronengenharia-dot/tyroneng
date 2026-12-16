// Teste do funil de participação (2.028, src/lib/licitacaoFunil.ts).
// Uso: node teste-funil.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { carregarTs } from './apoio.mjs'

const carregar = carregarTs(process.argv[2])
const F = await carregar('src/lib/licitacaoFunil.ts')

const l = (id, etapa, status = null) => ({ id, etapa, status })
const m = (licitacao_id, de, para) => ({ licitacao_id, de, para })
const funil = F.montarFunil([
  l('a', 'em_analise'),                     // ainda na análise
  l('b', 'orcamento'),                      // preparando
  l('c', 'em_disputa'),                     // disputando
  l('d', 'vencida'),                        // passou por tudo
  l('e', 'perdida'),                        // sem histórico: perder pressupõe proposta enviada
  l('f', 'descartada'),                     // descartada na preparação
  l('g', 'descartada'),                     // descartada na entrada (nova → descartada)
  l('h', 'em_analise'),                     // voltou da preparação para a análise: chegou à preparação
  l('i', null, 'ganhou'),                   // sem a 0051: vale a situação antiga
  l('j', 'descartada'),                     // descartada sem histórico: conta como parada na análise
], [
  m('a', null, 'em_analise'),
  m('b', null, 'em_analise'), m('b', 'em_analise', 'orcamento'),
  m('c', null, 'em_analise'), m('c', 'em_analise', 'documentacao'), m('c', 'documentacao', 'proposta_enviada'), m('c', 'proposta_enviada', 'em_disputa'),
  m('d', null, 'em_analise'), m('d', 'em_analise', 'proposta_preparada'), m('d', 'proposta_preparada', 'proposta_enviada'), m('d', 'proposta_enviada', 'vencida'),
  m('f', null, 'em_analise'), m('f', 'em_analise', 'documentacao'), m('f', 'documentacao', 'descartada'),
  m('g', null, 'nova'), m('g', 'nova', 'descartada'),
  m('h', null, 'em_analise'), m('h', 'em_analise', 'documentacao'), m('h', 'documentacao', 'em_analise'),
])
assert.deepEqual(funil.passos.map(p => [p.id, p.quantidade]), [['cadastradas', 10], ['preparacao', 7], ['disputa', 4], ['vencida', 2]])
assert.deepEqual(funil.passos.map(p => F.porcento(p.taxa)), ['—', '70%', '57%', '50%'])
assert.deepEqual([funil.emAndamento, funil.perdidas, funil.descartadas, funil.semHistorico], [4, 1, 3, 3])
assert.deepEqual(funil.paradas, { entrada: 1, analise: 1, preparacao: 1, disputa: 0 })
console.log('funil: fase mais adiantada pelo histórico (volta atrás não apaga), perdida conta como enviada, situação antiga sem a 0051, descarte pela etapa de saída')

const vazio = F.montarFunil([], [])
assert.deepEqual(vazio.passos.map(p => [p.quantidade, p.taxa]), [[0, null], [0, null], [0, null], [0, null]])
assert.equal(F.porcento(0), '0%')
// Descartada de volta ao fluxo e descartada de novo: vale o último descarte.
const duas = F.montarFunil([l('x', 'descartada')], [m('x', 'em_analise', 'descartada'), m('x', 'descartada', 'orcamento'), m('x', 'orcamento', 'descartada')])
assert.deepEqual([duas.paradas.preparacao, duas.passos[1].quantidade, duas.passos[2].quantidade], [1, 1, 0])
console.log('casos de borda: sem licitações, taxa sem base, descartada duas vezes')
console.log('OK — todos os testes passaram')
