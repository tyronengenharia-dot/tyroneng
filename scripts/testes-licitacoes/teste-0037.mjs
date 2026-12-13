// Teste do item 1.027: validação de formato, datas, valores e identificadores.
// Uso: copie esta pasta para um diretório temporário com PGlite e o dados.json do teste-0031:
//   node teste-0037.mjs C:/Projetos/TyronGestão
// Os coletores reais leem respostas reais em cache, com registros inválidos injetados.
// Cria a pasta anterior-1027/ ao lado do teste com o código do commit 5e5bf5a, tirado do git.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, carregarTs, criarBanco, clienteAnterior0040 as cliente, clienteAnterior0037, simularFontes, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const importar = carregarTs(repo)
const { sincronizarFonte } = await importar('src/lib/coletasComplementares.ts')
const { Validacao, cnpjValido, conferirPagina } = await importar('src/lib/licitacaoValidacao.ts')

// ── Regras isoladas ─────────────────────────────────────────────────────────
const v = new Validacao()
for (const ok of ['2026-12-12', '2026-12-12T09:30:00', '2026-12-12T09:30', '2026-12-12T09:30:00.123', '2026-12-12T09:30:00Z',
  '2026-12-12T09:30:00-03:00', '2024-02-29']) assert.equal(v.data(ok, 'x'), ok, ok)
for (const ruim of ['2026-02-30', '2025-02-29', '12/12/2026', '2026-13-01', '1899-01-01', '2026-12-12T25:00:00', 'amanhã', 20261212, {}])
  assert.equal(v.data(ruim, 'x'), null, String(ruim))
assert.equal(v.data(null, 'x'), null); assert.equal(v.data(undefined, 'x'), null); assert.equal(v.data('', 'x'), null)
assert.deepEqual(v.ajustes, { 'data inválida: x': 9 })
const w = new Validacao()
assert.equal(w.valor(0), 0); assert.equal(w.valor(1500.5), 1500.5); assert.equal(w.valor(null), null)
for (const ruim of [-1, NaN, Infinity, 2e12, '100']) assert.equal(w.valor(ruim), null)
assert.deepEqual(w.ajustes, { 'valor inválido: valor': 5 })
assert.ok(cnpjValido('12345678000195')); assert.ok(!cnpjValido('12345678000199')); assert.ok(!cnpjValido('11111111111111'))
assert.ok(D.pncp.every(r => cnpjValido(r.numeroControlePNCP.slice(0, 14))))
assert.doesNotThrow(() => conferirPagina('X', 5, { a: 5 }))            // poucas linhas: não conclui nada
assert.doesNotThrow(() => conferirPagina('X', 10, { a: 10 }))          // metade exata: aceita
assert.throws(() => conferirPagina('X', 9, { a: 6, b: 5 }), /Página recusada em X: 11 de 20 registros inválidos \(a: 6; b: 5\)/)
console.log('regras: 7 datas válidas e 9 inválidas, faixa de valor, dígitos do CNPJ e limite de página recusada')

// ── Dados reais válidos não mudam: mesmas versões do código anterior ────────
// O código publicado antes do 1.027 (commit 5e5bf5a) é extraído do git e coleta sobre a 0036;
// o código atual coleta sobre a 0037. As versões gravadas precisam ser idênticas.
const ANTERIOR = '5e5bf5a'
const pasta = fileURLToPath(new URL('./anterior-1027/src/lib/', import.meta.url))
mkdirSync(pasta, { recursive: true })
for (const f of ['pncp.ts', 'coletasComplementares.ts'])
  writeFileSync(pasta + f, execFileSync('git', ['-C', repo, 'show', `${ANTERIOR}:src/lib/${f}`]))
const { createJiti } = createRequire(`${repo}/package.json`)('jiti')
const anterior = await createJiti(`${repo}/package.json`).import(pasta + 'coletasComplementares.ts')
const base = [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql', '0033_pncp_executor_monitor.sql',
  '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql', '0036_licitacao_coletas_contagens.sql']
const antes = await criarBanco(repo, base)
const db = await criarBanco(repo, [...base, '0037_licitacao_validacao_ajustes.sql'])
simularFontes(D)
for (const fonte of ['PNCP', 'Compras.gov.br', 'TCE-RJ']) {
  assert.equal((await anterior.sincronizarFonte(clienteAnterior0037(antes), fonte, '2026-12-11')).estado, 'concluída')
  assert.equal((await sincronizarFonte(cliente(db), fonte, '2026-12-11')).estado, 'concluída')
}
const versoes = async banco => (await banco.query(`select fonte, identificador, dados from public.licitacao_versoes_fonte order by fonte, identificador`)).rows
assert.deepEqual(await versoes(db), await versoes(antes))
const execucoes = (await db.query(`select fonte, lidos, rejeitados, ajustes from public.licitacao_coletas order by fonte`)).rows
assert.deepEqual(execucoes, [
  { fonte: 'Compras.gov.br', lidos: D.compras.length, rejeitados: 0, ajustes: {} },
  { fonte: 'PNCP', lidos: D.pncp.length, rejeitados: 0, ajustes: {} },
  { fonte: 'TCE-RJ', lidos: D.tce.length, rejeitados: 0, ajustes: {} }])
console.log(`dados reais: ${D.pncp.length + D.compras.length + D.tce.length} registros aceitos, nenhum ajuste, versões idênticas às do código anterior`)

// ── Registros inválidos injetados ───────────────────────────────────────────
const M = JSON.parse(JSON.stringify(D))
M.pncp[0].numeroControlePNCP = '12345678000199-1-000001/2026'   // CNPJ com dígito errado → rejeitado
M.pncp[1].objetoCompra = '   '                                   // objeto em branco → rejeitado
delete M.pncp[2].orgaoEntidade                                   // sem órgão → rejeitado (antes: erro de execução)
M.pncp[3].dataEncerramentoProposta = '2026-02-30T10:00:00'       // data impossível → campo descartado
M.pncp[4].dataAberturaProposta = '30/12/2026'                    // formato errado → campo descartado
M.pncp[5].valorTotalEstimado = -10                               // valor negativo → campo descartado
M.compras[0].idCompra = 'abc'                                    // identificador inválido → rejeitado
M.compras[1].orgaoEntidadeCnpj = '12345678000199'                // CNPJ inválido → campo descartado
M.compras[2].dataPublicacaoPncp = '2026-13-01T00:00:00'          // data impossível → campo descartado
M.compras[3].valorTotalEstimado = 5e12                           // valor fora da faixa → campo descartado
M.tce[0].Ano = 0                                                 // ano inválido → rejeitado
M.tce[1].Objeto = ''                                             // objeto ausente → rejeitado
M.tce[2].DataPublicacaoEdital = '2026-04-31'                     // data impossível → campo descartado
M.tce[3].ValorEstimado = 'muito'                                 // valor não numérico → campo descartado
simularFontes(M)
for (const fonte of ['PNCP', 'Compras.gov.br', 'TCE-RJ']) assert.equal((await sincronizarFonte(cliente(db), fonte, '2026-12-12')).estado, 'concluída')
const e = Object.fromEntries((await db.query(
  `select fonte, lidos, inseridos, alterados, repetidos, rejeitados, rejeicoes, ajustes from public.licitacao_coletas where referencia = '2026-12-12'`)).rows
  .map(r => [r.fonte, r]))
assert.deepEqual(e.PNCP.rejeicoes, { 'CNPJ inválido no identificador': 1, 'objeto ausente': 1, 'órgão ausente': 1 })
assert.deepEqual(e.PNCP.ajustes, { 'data inválida: prazo': 1, 'data inválida: abertura': 1, 'valor inválido: valor': 1 })
assert.deepEqual(e['Compras.gov.br'].rejeicoes, { 'identificador inválido': 1 })
assert.deepEqual(e['Compras.gov.br'].ajustes, { 'CNPJ inválido: cnpj': 1, 'data inválida: publicação': 1, 'valor inválido: valor': 1 })
assert.deepEqual(e['TCE-RJ'].rejeicoes, { 'ano inválido': 1, 'objeto ausente': 1 })
assert.deepEqual(e['TCE-RJ'].ajustes, { 'data inválida: publicação': 1, 'valor inválido: valor': 1 })
for (const [fonte, r] of Object.entries(e)) {
  assert.equal(r.inseridos + r.alterados + r.repetidos, r.lidos, fonte)
  assert.equal(r.lidos + r.rejeitados, { PNCP: D.pncp.length, 'Compras.gov.br': D.compras.length, 'TCE-RJ': D.tce.length }[fonte], fonte)
}
// Os registros com campo descartado foram gravados, com o campo nulo e o resto intacto.
const ultima = async (fonte, id) => (await db.query(`select dados from public.licitacao_versoes_fonte where fonte = $1 and identificador = $2
  order by observada_em desc limit 1`, [fonte, id])).rows[0].dados
const p3 = await ultima('PNCP', D.pncp[3].numeroControlePNCP)
assert.equal(p3.prazo, null); assert.equal(p3.objeto, D.pncp[3].objetoCompra)
assert.equal((await ultima('PNCP', D.pncp[5].numeroControlePNCP)).valor, null)
assert.equal((await ultima('Compras.gov.br', String(D.compras[1].idCompra))).cnpj, null)
const oportunidade = (await db.query(`select encerramento_em from public.licitacao_oportunidades where chave = $1`, [D.pncp[3].numeroControlePNCP])).rows[0]
assert.equal(oportunidade.encerramento_em, null)
console.log('PNCP: 3 rejeitados (CNPJ, objeto em branco, órgão ausente) e 3 campos descartados; Compras.gov.br: 1 rejeitado e 3 campos; TCE-RJ: 2 rejeitados e 2 campos')
console.log('registros com campo descartado gravados com o campo nulo; lidos + rejeitados = recebidos em todas as fontes')

// ── Página recusada: mudança de formato não é aceita em silêncio ────────────
const Q = JSON.parse(JSON.stringify(D))
for (const r of Q.pncp.slice(50, 100)) delete r.numeroControlePNCP   // página 2 inteira sem identificador
simularFontes(Q)
const versoesAntes = await contar(db, `select count(*)::int n from public.licitacao_versoes_fonte where fonte = 'PNCP'`)
await assert.rejects(sincronizarFonte(cliente(db), 'PNCP', '2026-12-13'), /Página recusada em PNCP: 50 de 50 registros inválidos \(identificador inválido: 50\)/)
const parada = (await db.query(`select cursor, paginas, inseridos, alterados, erro, concluida from public.licitacao_coletas
  where fonte = 'PNCP' and referencia = '2026-12-13'`)).rows[0]
assert.equal(parada.cursor.pagina, 2); assert.equal(parada.paginas, 1); assert.match(parada.erro, /Página recusada/); assert.equal(parada.concluida, null)
// Só a página 1, aceita antes da recusa, gravou versões (os campos descartados na véspera voltaram).
assert.equal(await contar(db, `select count(*)::int n from public.licitacao_versoes_fonte where fonte = 'PNCP'`) - versoesAntes,
  parada.inseridos + parada.alterados)
simularFontes(D)
assert.equal((await sincronizarFonte(cliente(db), 'PNCP', '2026-12-13')).estado, 'concluída')
console.log('página com todos os registros inválidos recusada: erro registrado, cursor parado na página 2; retomada conclui quando a fonte normaliza')

// ── Execução pendente atravessando a migração e reversão ────────────────────
const outro = await criarBanco(repo, base)
let falhou = false
simularFontes(D, { falhas: u => u.hostname === 'dados.tcerj.tc.br' && u.searchParams.get('inicio') !== '0' && !falhou ? (falhou = true, 500) : null })
await assert.rejects(sincronizarFonte(clienteAnterior0037(outro), 'TCE-RJ', '2026-12-11'), /HTTP 500/)
await outro.exec(migracao(repo, '0037_licitacao_validacao_ajustes.sql'))
simularFontes(D)
assert.equal((await sincronizarFonte(clienteAnterior0037(outro), 'TCE-RJ', '2026-12-11')).estado, 'concluída')   // código já publicado
assert.equal((await outro.query(`select ajustes from public.licitacao_coletas`)).rows[0].ajustes, null)
assert.equal((await sincronizarFonte(cliente(outro), 'Compras.gov.br', '2026-12-11')).estado, 'concluída')
const ruim = await cliente(outro).rpc('confirmar_pagina_licitacoes', { p_id: 1, p_cursor: {}, p_proximo: null, p_itens: [], p_ajustes: { x: -1 } })
assert.match(ruim.error.message, /Ajustes inválidas: x/)
await outro.exec(migracao(repo, '0037_licitacao_validacao_ajustes.down.sql'))
assert.equal((await sincronizarFonte(clienteAnterior0037(outro), 'TCE-RJ', '2026-12-12')).estado, 'concluída')
await outro.exec(migracao(repo, '0037_licitacao_validacao_ajustes.sql'))
assert.equal((await sincronizarFonte(cliente(outro), 'TCE-RJ', '2026-12-13')).estado, 'concluída')
console.log('execução pendente segue sem ajustes parciais; código publicado (sem p_ajustes) funciona após a 0037; ajustes malformados recusados; reversão e reaplicação')
console.log('OK — todos os testes passaram')
