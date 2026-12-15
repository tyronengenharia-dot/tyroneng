// Teste do calendário de prazos (2.079–2.080): períodos em Brasília, navegação, endereços e montagem dos eventos.
// Uso: node teste-calendario.mjs C:/Projetos/TyronGestão
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const jiti = createRequire(`${repo}/package.json`)('jiti').createJiti(`${repo}/package.json`, { alias: { '@': `${repo}/src` } })
const C = await jiti.import(`${repo}/src/lib/licitacaoCalendario.ts`)
const { lerFiltro } = await jiti.import(`${repo}/src/lib/licitacaoFiltros.ts`)

// Grade do mês: semanas inteiras de domingo a sábado.
const dez = C.intervalo('mes', '2026-12-13')
assert.deepEqual([dez.dias.length, dez.dias[0], dez.dias.at(-1), dez.inicio, dez.fim], [35, '2026-11-29', '2027-01-02', '2026-11-29', '2027-01-03'])
const fev = C.intervalo('mes', '2026-02-20')   // 1º de fevereiro de 2026 é domingo e o mês tem 28 dias
assert.deepEqual([fev.dias.length, fev.dias[0], fev.dias.at(-1)], [28, '2026-02-01', '2026-02-28'])
assert.equal(C.intervalo('mes', '2026-08-01').dias.length, 42)   // agosto de 2026 ocupa 6 semanas
const sem = C.intervalo('semana', '2026-12-31')
assert.deepEqual([sem.dias[0], sem.dias.at(-1), sem.fim], ['2026-12-27', '2027-01-02', '2027-01-03'])
assert.deepEqual(C.intervalo('dia', '2026-12-16'), { dias: ['2026-12-16'], inicio: '2026-12-16', fim: '2026-12-17' })
console.log('períodos: mês em semanas inteiras (4, 5 ou 6), semana de domingo a sábado atravessando o ano, dia')

assert.deepEqual([C.navegar('mes', '2026-01-31', 1), C.navegar('mes', '2026-12-13', 1), C.navegar('mes', '2026-01-10', -1)], ['2026-02-01', '2027-01-01', '2025-12-01'])
assert.deepEqual([C.navegar('semana', '2026-12-30', 1), C.navegar('dia', '2026-12-31', 1), C.navegar('dia', '2026-03-01', -1)], ['2027-01-06', '2027-01-01', '2026-02-28'])
assert.deepEqual([C.tituloPeriodo('mes', '2026-12-01'), C.tituloPeriodo('dia', '2026-12-16'), C.tituloPeriodo('semana', '2026-12-16'), C.tituloPeriodo('semana', '2026-12-31'), C.tituloPeriodo('semana', '2026-11-30')],
  ['dezembro de 2026', 'quarta-feira, 16 de dezembro de 2026', '13 a 19 de dezembro de 2026', '27 de dezembro de 2026 a 2 de janeiro de 2027', '29 de novembro a 5 de dezembro de 2026'])
console.log('navegação: mês vai ao dia 1 (31/01 → 01/02), virada de ano e bissexto; títulos em português')

const hoje = '2026-12-13'
assert.deepEqual(C.lerCalendario({}, hoje), { vista: 'mes', data: hoje })
assert.deepEqual(C.lerCalendario({ vista: 'semana', data: '2026-02-30' }, hoje), { vista: 'semana', data: hoje })
assert.deepEqual(C.lerCalendario({ vista: 'ano', data: ['2027-01-05', 'x'] }, hoje), { vista: 'mes', data: '2027-01-05' })
const l1 = C.linkCalendario({ termos: ['obra'], abertas: true }, { vista: 'dia', data: '2026-12-16' })
const q1 = new URLSearchParams(l1.split('?')[1])
assert.ok(l1.startsWith(C.ROTA_CALENDARIO + '?'))
assert.deepEqual([lerFiltro(q1), C.lerCalendario(Object.fromEntries(q1), hoje)], [{ termos: ['obra'], abertas: true }, { vista: 'dia', data: '2026-12-16' }])
assert.equal(C.linkCalendario({}), `${C.ROTA_CALENDARIO}?todas=1`)
assert.equal(C.linkCalendario({}, { vista: 'mes', data: '2026-12-01' }), `${C.ROTA_CALENDARIO}?data=2026-12-01&todas=1`)
console.log('endereço: filtro comum + vista + data, lidos de volta iguais; data inválida volta a hoje; sem filtro, todas=1')

// Brasília: 02h30 UTC do dia 14 ainda é 23h30 do dia 13.
assert.deepEqual(C.emBrasilia('2026-12-14T02:30:00Z'), { dia: '2026-12-13', hora: '23:30' })
assert.deepEqual(C.emBrasilia('2026-12-14T03:00:00+00:00'), { dia: '2026-12-14', hora: '00:00' })
assert.equal(C.inicioEmBrasilia('2026-12-14'), '2026-12-14T00:00:00-03:00')
const op = { chave: '1-1/2026', objeto: ' Reforma da escola ', orgao: 'Prefeitura', municipio_unidade: 'Resende', modalidade: 'Pregão', valor_estimado: '150000.50', situacao: 'Divulgada no PNCP' }
const porDia = C.montarEventos([
  { ...op, abertura_em: '2026-12-01T12:00:00Z', encerramento_em: '2026-12-14T02:30:00Z' },
  { ...op, chave: '2', objeto: null, valor_estimado: null, abertura_em: null, encerramento_em: '2026-12-13T12:00:00Z' },
  { ...op, chave: '3', abertura_em: '2026-11-20T12:00:00Z', encerramento_em: '2027-01-10T12:00:00Z' },   // fora do intervalo
], [
  { id: '7', titulo: 'Escola', orgao: 'Prefeitura', status: 'preparacao', data_disputa: '2026-12-13', hora_disputa: '9:00', data_entrega: '2026-12-13' },
  { id: '8', titulo: 'Ponte', orgao: null, status: 'analise', data_disputa: '2026-12-20', hora_disputa: 'manhã', data_entrega: '2026-12-18T00:00:00' },
  { id: '9', titulo: 'Fora', orgao: null, status: 'analise', data_disputa: '2027-02-01', hora_disputa: null, data_entrega: null },
], '2026-12-01', '2027-01-01')
assert.deepEqual([...porDia.keys()], ['2026-12-01', '2026-12-13', '2026-12-18', '2026-12-20'])
const d13 = porDia.get('2026-12-13')
assert.deepEqual(d13.map(e => [e.tipo, e.hora, e.titulo]), [['sessao', '09:00', 'Escola'], ['prazo', '09:00', 'Objeto não informado'], ['prazo', '23:30', 'Reforma da escola']])
assert.deepEqual([d13[2].valor, d13[2].detalhe, d13[2].href, d13[0].href], [150000.5, 'Pregão · Resende', '/admin/licitacao/monitoramento/oportunidade?chave=1-1%2F2026&aba=prazos', '/admin/licitacao/minhas?id=7'])
assert.deepEqual(porDia.get('2026-12-01').map(e => e.tipo), ['abertura'])
assert.deepEqual([porDia.get('2026-12-18')[0].tipo, porDia.get('2026-12-18')[0].hora, porDia.get('2026-12-20')[0].hora], ['entrega', null, null])
assert.deepEqual(C.contarTipos([...porDia.values()].flat()), [{ tipo: 'sessao', quantidade: 2 }, { tipo: 'entrega', quantidade: 1 }, { tipo: 'prazo', quantidade: 2 }, { tipo: 'abertura', quantidade: 1 }])
console.log('eventos: dia e hora de Brasília, início e fim do prazo, sessão e entrega (no mesmo dia, um só), hora irregular sem hora, fora do intervalo ignorado, ordem por tipo e hora')

assert.equal(new Set(Object.values(C.TIPOS_EVENTO).map(t => t.cor)).size, 3)
// 2.067 · Tarefas abertas com vencimento (0054): laranja de Minhas licitações, depois da entrega e antes do prazo.
const comTarefas = C.montarEventos([{ ...op, abertura_em: null, encerramento_em: '2026-12-13T12:00:00Z' }],
  [{ id: '7', titulo: 'Escola', orgao: null, status: 'preparacao', data_disputa: null, hora_disputa: null, data_entrega: '2026-12-13' }], '2026-12-01', '2027-01-01',
  [{ id: 1, titulo: ' Pedir CND ', vence_em: '2026-12-13', licitacao_id: 'a b', licitacao: 'Escola', responsavel: 'Você' },
   { id: 2, titulo: 'Sem dono', vence_em: '2026-12-13', licitacao_id: '7', licitacao: '', responsavel: null },
   { id: 3, titulo: 'Fora', vence_em: '2027-01-02', licitacao_id: '7', licitacao: 'Escola', responsavel: null }])
assert.deepEqual(comTarefas.get('2026-12-13').map(e => [e.tipo, e.titulo]), [['entrega', 'Escola'], ['tarefa', 'Pedir CND'], ['tarefa', 'Sem dono'], ['prazo', 'Reforma da escola']])
const tarefa = comTarefas.get('2026-12-13')[1]
assert.deepEqual([tarefa.hora, tarefa.orgao, tarefa.detalhe, tarefa.href, comTarefas.get('2026-12-13')[2].detalhe, comTarefas.get('2026-12-13')[2].orgao],
  [null, 'Escola', 'Responsável: Você', '/admin/licitacao/minhas?id=a%20b', 'Sem responsável', null])
assert.equal(comTarefas.has('2027-01-02'), false)
assert.deepEqual(C.contarTipos([...comTarefas.values()].flat()).map(t => t.tipo), ['entrega', 'tarefa', 'prazo'])
console.log('tarefas: vencimento como evento de Minhas licitações, com licitação e responsável, entre entrega e prazo; fora do intervalo ignorada')
console.log('no máximo três cores (sessão, entrega e tarefa dividem a mesma, com rótulos diferentes)')
console.log('OK — todos os testes passaram')
