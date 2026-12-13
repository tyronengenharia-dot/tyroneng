// Confere que scripts/testes-licitacoes/aceite-m1.sql roda e dá o resultado esperado num banco
// com todas as migrações e as três coletas feitas pelo código atual (dados reais em cache).
// Uso: node teste-aceite-m1.mjs C:/Projetos/TyronGestão   (pasta com PGlite, dados.json,
// atualizacoes.json e historicos.json, como o teste-0041).
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, carregarTs, criarBanco, cliente, simularFontes } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const REAIS = JSON.parse(readFileSync('atualizacoes.json', 'utf8')).data
const HISTORICOS = JSON.parse(readFileSync('historicos.json', 'utf8'))
const { sincronizarFonte } = await carregarTs(repo)('src/lib/coletasComplementares.ts')
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql', '0041_licitacao_eventos.sql'])
const aceite = readFileSync(`${repo}/scripts/testes-licitacoes/aceite-m1.sql`, 'utf8')
const rodar = async () => (await db.query(aceite)).rows

// Sem nenhuma coleta: roda sem erro e reprova o que depende do cron.
let linhas = await rodar()
assert.equal(linhas.length, 18)
assert.deepEqual(linhas.filter(l => l.ok === false).map(l => l.item), ['1.025', '1.026', '1.034', '1.033'])
assert.ok(linhas.filter(l => ['1.056', '1.038'].includes(l.item)).every(l => l.ok === null))   // sem execução do PNCP

// Coletas de ontem (sem alterações) e de hoje (com alterações reais e atos), mais uma sincronização manual.
const real = c => REAIS.find(r => r.numeroControlePNCP === c)
const SUSP = '42498600000171-1-005025/2026'
const ontem = { ...D, pncp: [{ ...real(SUSP), situacaoCompraId: 1, situacaoCompraNome: 'Divulgada no PNCP',
  dataAtualizacao: '2026-11-23T15:38:43', dataAtualizacaoGlobal: '2026-11-23T15:38:43' }, ...D.pncp.slice(1)] }
simularFontes(ontem)
for (const fonte of ['PNCP', 'Compras.gov.br', 'TCE-RJ']) assert.equal((await sincronizarFonte(cliente(db), fonte, '2026-12-12')).estado, 'concluída')
simularFontes({ ...D, pncp: [real(SUSP), ...D.pncp.slice(1)] }, { atualizacoes: { 6: REAIS }, historicos: HISTORICOS })
for (const fonte of ['PNCP', 'Compras.gov.br', 'TCE-RJ']) assert.equal((await sincronizarFonte(cliente(db), fonte, '2026-12-13')).estado, 'concluída')
const { rows: [{ id }] } = await db.query(`select public.licitacao_abrir_sincronizacao('PNCP', $1) id`, [ADMIN])
await db.query(`select public.licitacao_fechar_sincronizacao($1, 'já concluída hoje')`, [id])
await db.query(`insert into public.licitacao_favoritos(usuario_id, chave) values ($1, $2)`, [ADMIN, SUSP])

linhas = await rodar()
for (const l of linhas) console.log(`${l.ok === null ? '·' : l.ok ? '✓' : '✗'} ${l.item} ${l.verificacao}: ${l.valor}`)
assert.deepEqual(linhas.filter(l => l.ok === false), [])
assert.equal(linhas.filter(l => l.ok === true).length, 12)
assert.match(linhas.find(l => l.verificacao.startsWith('Eventos por tipo')).valor, /suspensão: 1/)
assert.match(linhas.find(l => l.verificacao.startsWith('Eventos do PNCP (14 dias): consultados')).valor, /^1 \/ 1 \/ 0$/)
assert.match(linhas.find(l => l.item === '1.038').valor, /^atualizacao · ignorados: \{"encerrada e fora do catálogo": \d+\}$/)

// Uma reprovação de verdade: execução medida com soma divergente.
await db.exec(`update public.licitacao_coletas set repetidos = repetidos + 1 where fonte = 'TCE-RJ' and referencia = '2026-12-13'`)
assert.deepEqual((await rodar()).filter(l => l.ok === false).map(l => l.item), ['1.026'])
console.log('OK — conferência do aceite do M1 validada')
