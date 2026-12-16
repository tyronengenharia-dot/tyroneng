// Teste das contas do Painel da Central (src/lib/licitacaoPainel.ts).
// Uso: node teste-painel.mjs C:/Projetos/TyronGestão
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const jiti = createRequire(`${repo}/package.json`)('jiti').createJiti(`${repo}/package.json`, { alias: { '@': `${repo}/src` } })
const P = await jiti.import(`${repo}/src/lib/licitacaoPainel.ts`)
const HOJE = '2026-12-13'
const l = (id, status, extra = {}) => ({ id, titulo: 'Licitação ' + id, orgao: 'Órgão ' + id, valor_estimado: null,
  data_entrega: null, data_disputa: null, hora_disputa: null, status, responsavel: null, ...extra })

const linhas = [
  l('a', 'analise', { valor_estimado: '100000', data_entrega: '2026-12-15', data_disputa: '2026-12-20', hora_disputa: '09:00' }),
  l('b', 'preparacao', { valor_estimado: 250000.5, data_entrega: '2026-12-13T00:00:00' }),
  l('c', 'enviada', { valor_estimado: 50000, valor_proposta: '48000', data_entrega: '2026-12-01', data_disputa: '2026-12-10' }),
  l('d', 'preparacao', { data_entrega: '2026-12-11' }),
  l('e', 'analise'),
  l('f', 'ganhou', { valor_estimado: 1_200_000, data_disputa: '2026-12-01', resultado_em: '2026-12-02' }),
  l('g', 'ganhou', { valor_estimado: '300000', valor_proposta: 290000, valor_contratado: '280000.50' }),
  l('h', 'perdeu', { valor_estimado: 80000, valor_proposta: 75000 }),
  l('i', 'enviada', { data_disputa: '2026-12-21', hora_disputa: '14:00' }),
  l('j', 'analise', { data_entrega: '2026-12-14' }),
]
const checklist = [{ licitacao_id: 'b', status: 'pendente' }, { licitacao_id: 'b', status: 'andamento' }, { licitacao_id: 'b', status: 'concluido' },
  { licitacao_id: 'a', status: 'concluido' }, { licitacao_id: 'j', status: 'pendente' }]
const r = P.resumirLicitacoes(linhas, checklist, HOJE)

assert.equal(r.total, 10)
assert.deepEqual(r.porStatus, { analise: 3, preparacao: 2, enviada: 2, ganhou: 2, perdeu: 1 })
assert.equal(r.emAndamento, 7)
assert.equal(r.valorEmDisputa, 400000.5)
assert.deepEqual([r.ganhas, r.valorContratado, r.ganhasSemContrato, r.estimadoSemContrato, r.perdidas], [2, 280000.5, 1, 1_200_000, 1])
assert.deepEqual([r.propostas, r.valorPropostas, r.propostasSemValor], [5, 413000, 2])   // c, f, g, h, i; sem valor: f e i
assert.equal(r.taxaExito, 2 / 3)
console.log('números: etapas, em andamento, valor em disputa, valor contratado das ganhas e estimado das sem contrato, propostas apresentadas, taxa de êxito')

// Semana: entrega só antes de enviar; disputa até o resultado; ordem por data e hora; 0 a 7 dias.
assert.deepEqual(r.semana.map(c => [c.licitacao.id, c.tipo, c.data, c.dias, c.pendencias]), [
  ['b', 'Entrega da proposta', '2026-12-13', 0, 2],
  ['j', 'Entrega da proposta', '2026-12-14', 1, 1],
  ['a', 'Entrega da proposta', '2026-12-15', 2, 0],
  ['a', 'Disputa', '2026-12-20', 7, 0],
])
assert.ok(!r.semana.some(c => c.licitacao.id === 'i'))   // disputa em 8 dias
console.log('próximos 7 dias: entregas e disputas em ordem, com pendências do checklist; ignora ganhas e perdidas')

assert.deepEqual(r.urgencias.map(u => [u.licitacao.id, u.gravidade, u.motivo]), [
  ['d', 'atraso', 'Entrega da proposta era há 2 dias e a proposta não consta como enviada'],
  ['b', 'atraso', 'Entrega da proposta hoje com 2 itens pendentes no checklist'],
  ['j', 'atraso', 'Entrega da proposta amanhã com 1 item pendente no checklist'],
  ['f', 'atencao', 'Ganha sem valor contratado: informar para o valor ganho do Painel'],
  ['c', 'atencao', 'Disputa foi há 3 dias: registrar o resultado'],
  ['a', 'atencao', 'Entrega da proposta em 2 dias'],
  ['e', 'atencao', 'Sem data de entrega nem de disputa cadastrada'],
])
console.log('urgências: graves primeiro (atraso, prazo no dia ou com pendências), depois por data; resultado a registrar; ganha sem valor contratado; sem datas no fim')

assert.deepEqual(P.resumirLicitacoes([], [], HOJE).taxaExito, null)
assert.equal(P.rotuloDia(HOJE, '2026-12-13'), 'Hoje')
assert.equal(P.rotuloDia(HOJE, '2026-12-14'), 'Amanhã')
assert.match(P.rotuloDia(HOJE, '2026-12-16'), /qua.*16\/12/)
assert.equal(P.hojeBrasilia(new Date('2026-12-14T02:30:00Z')), '2026-12-13')   // 23h30 em Brasília
assert.equal(P.diasEntre('2026-12-31', '2027-01-02'), 2)
assert.equal(P.reaisCurto(1_234_567), 'R$ 1,2 mi')
assert.equal(P.reaisCurto(350_400), 'R$ 350 mil')
assert.match(P.reaisCurto(900), /^R\$\s900$/)
console.log('datas em Brasília, rótulos do dia e valores curtos')
console.log('OK — todos os testes passaram')
