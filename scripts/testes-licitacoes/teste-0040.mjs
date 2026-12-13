// Teste do item 1.038: alterações do PNCP por data de atualização, com escopo e contagem de ignorados.
// Uso: copie esta pasta para um diretório temporário com PGlite, o dados.json do teste-0031 e o
// atualizacoes.json (resposta real de /contratacoes/atualizacao, pregão eletrônico no RJ, 05–12/12/2026):
//   node teste-0040.mjs C:/Projetos/TyronGestão
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, carregarTs, criarBanco, cliente, clienteAnterior0040, simularFontes, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const REAIS = JSON.parse(readFileSync('atualizacoes.json', 'utf8')).data
const { sincronizarFonte, inicioAlteracoes, MODALIDADES_PNCP } = await carregarTs(repo)('src/lib/coletasComplementares.ts')
const ANTERIORES = [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql']
const db = await criarBanco(repo, [...ANTERIORES, '0040_licitacao_coletas_ignorados.sql'])
const execucao = async referencia => (await db.query(`select * from public.licitacao_coletas where fonte = 'PNCP' and referencia = $1`, [referencia])).rows[0]
const aberta = r => Date.parse(r.dataEncerramentoProposta + '-03:00') > Date.now()
const invariantes = e => {
  assert.equal(e.inseridos + e.alterados + e.repetidos, e.lidos, 'inseridos + alterados + repetidos = lidos')
}

// ── Janela de alterações ────────────────────────────────────────────────────
assert.equal(inicioAlteracoes('2026-12-12', null), '2026-12-09')
assert.equal(inicioAlteracoes('2026-12-12', '2026-12-11'), '2026-12-10')
assert.equal(inicioAlteracoes('2026-12-12', '2026-12-12'), '2026-12-11')
assert.equal(inicioAlteracoes('2026-12-12', '2026-10-01'), '2026-11-12')
assert.equal(inicioAlteracoes('2027-01-02', '2026-12-30'), '2026-12-29')
assert.ok(!MODALIDADES_PNCP.includes(9) && MODALIDADES_PNCP.length === 12)
console.log('janela: 3 dias sem histórico; 1 dia antes da última conclusão; no mínimo 30 e no máximo 1 dia antes de hoje; virada de ano')

// ── Primeira execução: propostas e alterações reais ─────────────────────────
// Pregão (6): página real de alterações. Dispensa (8): 60 registros reais com o prazo já vencido e
// identificadores novos, em duas páginas. As demais modalidades respondem 204.
const encerrados = Array.from({ length: 60 }, (_, i) => ({ ...REAIS[i % REAIS.length],
  numeroControlePNCP: `00394544000185-1-${String(900000 + i).padStart(6, '0')}/2026`, sequencialCompra: 900000 + i,
  modalidadeId: 8, modalidadeNome: 'Dispensa', dataEncerramentoProposta: '2026-11-30T10:00:00' }))
let chamadas = simularFontes(D, { atualizacoes: { 6: REAIS, 8: encerrados } })
assert.equal((await sincronizarFonte(cliente(db), 'PNCP', '2026-12-12')).estado, 'concluída')
const proposta = chamadas.filter(u => u.pathname.endsWith('/proposta')), atualizacao = chamadas.filter(u => u.pathname.endsWith('/atualizacao'))
assert.equal(proposta.length, 4)
assert.deepEqual(atualizacao.map(u => `${u.searchParams.get('codigoModalidadeContratacao')}:${u.searchParams.get('pagina')}`),
  ['6:1', '8:1', '8:2', ...MODALIDADES_PNCP.slice(2).map(m => `${m}:1`)])
for (const u of atualizacao) {
  assert.equal(u.searchParams.get('dataInicial'), '20261209'); assert.equal(u.searchParams.get('dataFinal'), '20261212')
  assert.equal(u.searchParams.get('uf'), 'RJ'); assert.equal(u.searchParams.get('tamanhoPagina'), '50')
}
let e = await execucao('2026-12-12')
const conhecidosReais = REAIS.filter(r => D.pncp.some(p => p.numeroControlePNCP === r.numeroControlePNCP))
const novosAbertos = REAIS.filter(r => aberta(r) && !conhecidosReais.includes(r)).length
const foraReais = REAIS.length - novosAbertos - conhecidosReais.length
// 4 páginas de propostas + 1 do pregão + 2 da dispensa; a última modalidade (204) fecha a execução numa página vazia.
assert.equal(e.paginas, 4 + 1 + 2 + 1)
assert.deepEqual(e.ignorados, { 'encerrada e fora do catálogo': foraReais + 60 })
assert.equal(e.lidos, 200 + novosAbertos + conhecidosReais.length)
assert.equal(e.rejeitados, 0); invariantes(e)
assert.ok(e.concluida)
const noCatalogo = await contar(db, `select count(*)::int n from public.licitacao_fonte_atual where fonte = 'PNCP'`)
assert.equal(noCatalogo, 200 + novosAbertos)
assert.equal(await contar(db, `select count(*)::int n from public.licitacao_fonte_atual where identificador like '%-9000%'`), 0)
console.log(`primeira execução: ${proposta.length} páginas de propostas e ${atualizacao.length} consultas de alterações desde 09/12; ` +
  `${novosAbertos} certames abertos novos entraram, ${foraReais + 60} encerrados fora do catálogo foram contados e ignorados; páginas vazias não gravadas`)

// ── Segunda execução: retificação e revogação de certames que o catálogo acompanha ──
// Um certame da coleta anterior, já encerrado, é revogado; outro aberto é suspenso; um terceiro chega igual.
const [revogado, suspenso, igual] = [D.pncp[0], D.pncp[1], D.pncp[2]]
const alteracoes = [
  { ...revogado, situacaoCompraId: 2, situacaoCompraNome: 'Revogada', dataEncerramentoProposta: '2026-12-01T10:00:00', dataAtualizacaoGlobal: '2026-12-13T09:00:00' },
  { ...suspenso, situacaoCompraId: 4, situacaoCompraNome: 'Suspensa', dataAtualizacaoGlobal: '2026-12-13T09:30:00' },
  igual,
  { ...REAIS[0], numeroControlePNCP: 'sem-formato', sequencialCompra: 1 },
]
chamadas = simularFontes(D, { atualizacoes: { 6: alteracoes } })
assert.equal((await sincronizarFonte(cliente(db), 'PNCP', '2026-12-13')).estado, 'concluída')
assert.ok(chamadas.filter(u => u.pathname.endsWith('/atualizacao')).every(u => u.searchParams.get('dataInicial') === '20261211'))
e = await execucao('2026-12-13')
assert.equal(e.alterados, 2); assert.equal(e.rejeitados, 1); assert.deepEqual(e.rejeicoes, { 'identificador inválido': 1 })
assert.deepEqual(e.ignorados, {}); invariantes(e)
const situacoes = (await db.query(`select o.situacao_id, o.situacao from public.licitacao_oportunidades o
  join public.licitacao_fonte_atual a using (chave) where a.fonte = 'PNCP' and a.identificador = any($1) order by a.identificador = $2 desc`,
  [[revogado.numeroControlePNCP, suspenso.numeroControlePNCP], revogado.numeroControlePNCP])).rows
assert.deepEqual(situacoes, [{ situacao_id: 2, situacao: 'Revogada' }, { situacao_id: 4, situacao: 'Suspensa' }])
const versoes = await contar(db, `select count(*)::int n from public.licitacao_versoes_fonte where fonte = 'PNCP' and identificador = $1`, [revogado.numeroControlePNCP])
assert.equal(versoes, 2)
console.log('segunda execução (janela desde 11/12): revogação de certame já encerrado e suspensão chegam ao catálogo com nova versão; inválido rejeitado; repetido não grava')

// ── Página recusada não conta os ignorados como inválidos ───────────────────
// 30 encerrados fora do catálogo + 12 inválidos: sem os ignorados, 12 de 12 seriam inválidos.
const misto = [...encerrados.slice(0, 30), ...Array.from({ length: 12 }, (_, i) => ({ ...REAIS[0], numeroControlePNCP: `ruim-${i}` }))]
simularFontes(D, { atualizacoes: { 6: misto } })
assert.equal((await sincronizarFonte(cliente(db), 'PNCP', '2026-12-14')).estado, 'concluída')
e = await execucao('2026-12-14')
assert.deepEqual(e.ignorados, { 'encerrada e fora do catálogo': 30 }); assert.equal(e.rejeitados, 12)
// Maioria inválida de verdade continua recusada.
simularFontes(D, { atualizacoes: { 6: misto.slice(25) } })
await assert.rejects(sincronizarFonte(cliente(db), 'PNCP', '2026-12-15'), /Página recusada em PNCP: 12 de 17 registros inválidos/)
e = await execucao('2026-12-15')
assert.equal(e.cursor.fase, 'atualizacao'); assert.equal(e.cursor.modalidade, 0); assert.equal(e.concluida, null)
simularFontes(D)
assert.equal((await sincronizarFonte(cliente(db), 'PNCP', '2026-12-16')).estado, 'concluída')
assert.ok((await execucao('2026-12-15')).concluida)
console.log('página com 30 ignorados e 12 inválidos aceita; 5 ignorados e 12 inválidos recusada; retomada conclui')

// ── Retomada: janela fixa e falha no meio das alterações ───────────────────
let falhou = false
simularFontes(D, { atualizacoes: { 8: encerrados }, falhas: u => u.pathname.endsWith('/atualizacao') &&
  u.searchParams.get('codigoModalidadeContratacao') === '8' && u.searchParams.get('pagina') === '2' && !falhou ? (falhou = true, 500) : null })
await assert.rejects(sincronizarFonte(cliente(db), 'PNCP', '2026-12-20'), /HTTP 500/)
e = await execucao('2026-12-20')
assert.deepEqual(e.cursor, { fase: 'atualizacao', desde: '2026-12-14', modalidade: 1, pagina: 2 })
assert.deepEqual(e.ignorados, { 'encerrada e fora do catálogo': 50 })
chamadas = simularFontes(D, { atualizacoes: { 8: encerrados } })
assert.equal((await sincronizarFonte(cliente(db), 'PNCP', '2026-12-21')).estado, 'concluída')
const retomadas = chamadas.filter(u => u.pathname.endsWith('/atualizacao'))
assert.equal(chamadas.filter(u => u.pathname.endsWith('/proposta')).length, 0)
assert.deepEqual(retomadas.slice(0, 2).map(u => `${u.searchParams.get('codigoModalidadeContratacao')}:${u.searchParams.get('pagina')}`), ['8:2', '4:1'])
assert.ok(retomadas.every(u => u.searchParams.get('dataInicial') === '20261214' && u.searchParams.get('dataFinal') === '20261220'))
e = await execucao('2026-12-20')
assert.deepEqual(e.ignorados, { 'encerrada e fora do catálogo': 60 }); assert.ok(e.concluida)
console.log('falha na página 2 da dispensa: cursor parado ali; retomada no dia seguinte continua da mesma página com a janela original (14–20/12; a última conclusão foi a de 15/12)')

// Execução pendente aberta antes do 1.038 (cursor sem `desde`) segue com a janela padrão.
await db.exec(`insert into public.licitacao_coletas(fonte, referencia, cursor, paginas, lidos, inseridos, alterados, repetidos, rejeitados)
  values ('PNCP', '2026-12-25', '{"pagina": 3}', 2, 100, 0, 0, 100, 0)`)
chamadas = simularFontes(D)
assert.equal((await sincronizarFonte(cliente(db), 'PNCP', '2026-12-25')).estado, 'concluída')
assert.deepEqual(chamadas.filter(u => u.pathname.endsWith('/proposta')).map(u => u.searchParams.get('pagina')), ['3', '4'])
assert.ok(chamadas.filter(u => u.pathname.endsWith('/atualizacao')).every(u => u.searchParams.get('dataInicial') === '20261222'))
console.log('execução pendente anterior ao 1.038 retomada: termina as propostas e consulta alterações desde 22/12')

// ── Banco: 0040 ─────────────────────────────────────────────────────────────
const { rows: [nova] } = await db.query(`insert into public.licitacao_coletas(fonte, referencia) values ('TCE-RJ', '2026-12-30') returning id, ignorados`)
assert.deepEqual(nova.ignorados, {})
const confirmar = (args) => cliente(db).rpc('confirmar_pagina_licitacoes', { p_id: nova.id, p_cursor: {}, p_proximo: { inicio: 1 }, p_itens: [], ...args })
assert.match((await confirmar({ p_ignorados: { x: -1 } })).error.message, /Ignorados/)
assert.match((await confirmar({ p_ignorados: [] })).error.message, /Ignorados/)
assert.equal((await confirmar({ p_ignorados: { 'encerrada e fora do catálogo': 3 } })).error, null)
assert.equal((await confirmar({ p_cursor: { inicio: 1 }, p_proximo: null, p_ignorados: { 'encerrada e fora do catálogo': 2 } })).error, null)
assert.deepEqual((await db.query('select ignorados from public.licitacao_coletas where id = $1', [nova.id])).rows[0].ignorados, { 'encerrada e fora do catálogo': 5 })
// Código publicado antes do 1.038 (sem p_ignorados) funciona depois da 0040.
const legado = await criarBanco(repo, [...ANTERIORES, '0040_licitacao_coletas_ignorados.sql'])
simularFontes(D)
assert.equal((await sincronizarFonte(clienteAnterior0040(legado), 'TCE-RJ', '2026-12-12')).estado, 'concluída')
// Execuções anteriores à 0040 ficam com ignorados nulo ("—" no histórico).
const antes = await criarBanco(repo, ANTERIORES)
assert.equal((await sincronizarFonte(clienteAnterior0040(antes), 'TCE-RJ', '2026-12-12')).estado, 'concluída')
await antes.exec(migracao(repo, '0040_licitacao_coletas_ignorados.sql'))
assert.equal((await antes.query(`select ignorados from public.licitacao_coletas`)).rows[0].ignorados, null)
// Ordem de publicação: o código novo antes da 0040 falha na primeira página, sem gravar registros.
const semMigracao = await criarBanco(repo, ANTERIORES)
simularFontes(D)
await assert.rejects(sincronizarFonte(cliente(semMigracao), 'TCE-RJ', '2026-12-12'), e => e.code === '42883' && /p_ignorados/.test(e.message))
assert.equal(await contar(semMigracao, 'select count(*)::int n from public.licitacao_versoes_fonte'), 0)
console.log('banco: ignorados somados por motivo e validados; código anterior funciona após a 0040; execuções antigas ficam nulas; código novo exige a 0040')

// ── Reversão e reaplicação ──────────────────────────────────────────────────
await db.exec(migracao(repo, '0040_licitacao_coletas_ignorados.down.sql'))
assert.equal(await contar(db, `select count(*)::int n from information_schema.columns where table_name = 'licitacao_coletas' and column_name = 'ignorados'`), 0)
assert.equal(await contar(db, `select count(*)::int n from pg_proc where proname = 'confirmar_pagina_licitacoes'`), 1)
simularFontes(D)
assert.equal((await sincronizarFonte(clienteAnterior0040(db), 'Compras.gov.br', '2026-12-31')).estado, 'concluída')
await db.exec(migracao(repo, '0040_licitacao_coletas_ignorados.sql'))
assert.equal((await sincronizarFonte(cliente(db), 'TCE-RJ', '2026-12-31')).estado, 'concluída')
console.log('reversão e reaplicação conferidas')
console.log('OK — todos os testes passaram')
