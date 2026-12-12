// Teste do item 1.026: inseridos, alterados, repetidos e rejeitados por execução e fonte.
// Uso: copie esta pasta para um diretório temporário com PGlite e o dados.json do teste-0031:
//   node teste-0036.mjs C:/Projetos/TyronGestão
// Os coletores reais do projeto leem respostas reais em cache, com registros alterados e
// malformados injetados.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, carregarTs, criarBanco, clienteAnterior0037 as cliente, clienteAnterior0036, simularFontes, comoUsuario, contar, migracao, ADMIN } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const { sincronizarFonte } = await carregarTs(repo)('src/lib/coletasComplementares.ts')
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql'])
const FONTES = ['PNCP', 'Compras.gov.br', 'TCE-RJ']
const execucao = async (fonte, referencia) => (await db.query(
  `select paginas, lidos, inseridos, alterados, repetidos, rejeitados, rejeicoes, concluida
   from public.licitacao_coletas where fonte = $1 and referencia = $2`, [fonte, referencia])).rows[0]
const versoes = fonte => contar(db, `select count(*)::int n from public.licitacao_versoes_fonte where fonte = $1`, [fonte])
const copia = () => JSON.parse(JSON.stringify(D))
// Identificador de versão como o coletor grava: PNCP pelo controle; Compras pelo idCompra; TCE pelo hash.
const distintos = { PNCP: new Set(D.pncp.map(r => r.numeroControlePNCP)).size, 'Compras.gov.br': new Set(D.compras.map(r => r.idCompra)).size }

// ── Antes da 0036: uma execução concluída e uma pendente com páginas ─────────
// O código publicado antes da 0036 não envia p_rejeicoes.
const legado = clienteAnterior0036(db)
simularFontes(D)
assert.equal((await sincronizarFonte(legado, 'Compras.gov.br', '2026-12-10')).estado, 'concluída')
let falhou = false
simularFontes(D, { falhas: u => u.hostname === 'pncp.gov.br' && u.searchParams.get('pagina') === '3' && !falhou ? (falhou = true, 500) : null })
await assert.rejects(sincronizarFonte(legado, 'PNCP', '2026-12-10'), /HTTP 500/)

await db.exec(migracao(repo, '0036_licitacao_coletas_contagens.sql'))
const antiga = await execucao('Compras.gov.br', '2026-12-10')
assert.equal(antiga.inseridos, null); assert.equal(antiga.rejeicoes, null)
console.log('execuções anteriores à 0036 ficam como não medidas')

// A execução pendente retoma e conclui, mas segue não medida: só parte das páginas teria contagem.
simularFontes(D)
assert.equal((await sincronizarFonte(legado, 'PNCP', '2026-12-10')).estado, 'concluída')
const retomada = await execucao('PNCP', '2026-12-10')
assert.ok(retomada.concluida); assert.equal(retomada.lidos, 200); assert.equal(retomada.inseridos, null)
console.log('execução retomada após a migração: conclui pelo código anterior (4 argumentos) e não mostra contagem parcial')

// ── Primeira execução medida: tudo é novo, exceto o que já existia ──────────
simularFontes(D)
for (const fonte of FONTES) assert.equal((await sincronizarFonte(cliente(db), fonte, '2026-12-11')).estado, 'concluída')
const tce1 = await execucao('TCE-RJ', '2026-12-11')
assert.deepEqual({ ...tce1, concluida: undefined }, { paginas: 2, lidos: D.tce.length, inseridos: await versoes('TCE-RJ'), alterados: 0,
  repetidos: D.tce.length - await versoes('TCE-RJ'), rejeitados: 0, rejeicoes: {}, concluida: undefined })
for (const fonte of ['PNCP', 'Compras.gov.br']) {
  const e = await execucao(fonte, '2026-12-11')
  // PNCP e Compras já tinham sido coletados antes da 0036 com os mesmos dados: tudo é repetido.
  assert.equal(e.inseridos, 0, fonte); assert.equal(e.alterados, 0, fonte)
  assert.equal(e.repetidos, e.lidos, fonte); assert.equal(e.lidos, distintos[fonte] + (e.lidos - distintos[fonte]), fonte)
}
console.log(`primeira execução medida: TCE-RJ ${tce1.inseridos} novos e ${tce1.repetidos} repetidos na mesma coleta; PNCP e Compras.gov.br só repetidos`)

// ── Alterações, novos, duplicados na página e malformados ───────────────────
const M = copia()
M.pncp[0].objetoCompra += ' (retificado)'
M.pncp[60].valorTotalEstimado = 123456.78
M.pncp[120].numeroControlePNCP = '12345678000195-1-000999/2026'   // identificador novo (CNPJ válido)
M.pncp[10].numeroControlePNCP = 'controle-quebrado'               // rejeitado
M.pncp[70].objetoCompra = ''                                      // rejeitado
M.pncp[71].situacaoCompraId = null                                // rejeitado
M.pncp[149] = JSON.parse(JSON.stringify(M.pncp[100]))             // duplicado na mesma página (100–149)
M.compras[0].objetoCompra = 'Objeto alterado'
M.compras[1].idCompra = null                                      // rejeitado
M.compras[2].objetoCompra = null                                  // rejeitado
M.tce[0].Objeto = 'Objeto alterado no TCE'
M.tce[1].Ente = null                                              // rejeitado; antes derrubava a página inteira
const versoesAntes = Object.fromEntries(await Promise.all(FONTES.map(async f => [f, await versoes(f)])))
simularFontes(M)
for (const fonte of FONTES) assert.equal((await sincronizarFonte(cliente(db), fonte, '2026-12-12')).estado, 'concluída')

const pncp = await execucao('PNCP', '2026-12-12')
// pncp[149] substituído por cópia de [100]: o controle original de [149] some da coleta.
assert.deepEqual({ inseridos: pncp.inseridos, alterados: pncp.alterados, rejeitados: pncp.rejeitados, rejeicoes: pncp.rejeicoes },
  { inseridos: 1, alterados: 2, rejeitados: 3, rejeicoes: { 'identificador inválido': 1, 'objeto ausente': 1, 'situação ausente': 1 } })
assert.equal(pncp.lidos, 197); assert.equal(pncp.repetidos, 197 - 3)
const compras = await execucao('Compras.gov.br', '2026-12-12')
assert.deepEqual({ inseridos: compras.inseridos, alterados: compras.alterados, rejeitados: compras.rejeitados, rejeicoes: compras.rejeicoes },
  { inseridos: 0, alterados: 1, rejeitados: 2, rejeicoes: { 'identificador inválido': 1, 'objeto ausente': 1 } })
const tce = await execucao('TCE-RJ', '2026-12-12')
assert.equal(tce.rejeitados, 1); assert.deepEqual(tce.rejeicoes, { 'identificação insuficiente': 1 })
assert.equal(tce.alterados + tce.inseridos, 1); assert.equal(tce.lidos, D.tce.length - 1)
for (const [fonte, e] of [['PNCP', pncp], ['Compras.gov.br', compras], ['TCE-RJ', tce]]) {
  assert.equal(e.inseridos + e.alterados + e.repetidos, e.lidos, 'lidos = soma em ' + fonte)
  assert.equal(await versoes(fonte) - versoesAntes[fonte], e.inseridos + e.alterados, 'versões gravadas em ' + fonte)
}
console.log(`PNCP: ${pncp.inseridos} novo, ${pncp.alterados} alterados, ${pncp.repetidos} repetidos (1 duplicado na página), ${pncp.rejeitados} rejeitados por 3 motivos`)
console.log(`Compras.gov.br: ${compras.alterados} alterado, ${compras.rejeitados} rejeitados; TCE-RJ: registro sem identificação rejeitado sem derrubar a página`)
console.log('em todas as fontes: lidos = novos + alterados + repetidos, e novos + alterados = versões gravadas')

// ── Contagem acumulada entre páginas e ao retomar ───────────────────────────
falhou = false
simularFontes(D, { falhas: u => u.hostname === 'pncp.gov.br' && u.searchParams.get('pagina') === '2' && !falhou ? (falhou = true, 500) : null })
await assert.rejects(sincronizarFonte(cliente(db), 'PNCP', '2026-12-13'), /HTTP 500/)
const parcial = await execucao('PNCP', '2026-12-13')
assert.equal(parcial.paginas, 1); assert.equal(parcial.inseridos + parcial.alterados + parcial.repetidos, parcial.lidos)
simularFontes(D)
assert.equal((await sincronizarFonte(cliente(db), 'PNCP', '2026-12-13')).estado, 'concluída')
const final = await execucao('PNCP', '2026-12-13')
// Voltando aos dados originais: só os 2 alterados na véspera geram versão nova. Os rejeitados
// e o substituído pelo duplicado nunca foram gravados, então a última versão deles é a original.
assert.equal(final.lidos, 200); assert.equal(final.inseridos + final.alterados + final.repetidos, 200)
assert.equal(final.alterados, 2); assert.equal(final.inseridos, 0)
console.log(`retomada: contagens somam as páginas antes e depois da falha (${final.alterados} alterados ao voltar aos dados originais)`)

// ── Validação, permissão e leitura pela tela ────────────────────────────────
const { rows: [{ id }] } = await db.query(`insert into public.licitacao_coletas(fonte, referencia) values ('TCE-RJ', '2026-12-20') returning id`)
for (const r of [[], { motivo: -1 }, { motivo: 1.5 }, { motivo: '2' }, { '': 1 }, null]) {
  const resposta = await cliente(db).rpc('confirmar_pagina_licitacoes', { p_id: id, p_cursor: {}, p_proximo: null, p_itens: [], p_rejeicoes: r })
  assert.ok(resposta.error, JSON.stringify(r))
}
assert.equal((await execucao('TCE-RJ', '2026-12-20')).paginas, 0)
await assert.rejects(comoUsuario(db, ADMIN, 'authenticated', () =>
  db.query(`select public.confirmar_pagina_licitacoes($1, '{}', null, '[]')`, [id])), /permission denied/)
const tela = await comoUsuario(db, ADMIN, 'authenticated', () => db.query(
  `select id,fonte,referencia,lidos,paginas,erro,concluida,inseridos,alterados,repetidos,rejeitados,rejeicoes
   from public.licitacao_coletas order by id desc limit 15`))
assert.ok(tela.rows.length >= 7)
console.log('rejeições malformadas recusadas sem avançar a execução; usuário autenticado não confirma página; a tela lê as colunas novas')

// ── Reversão e reaplicação ──────────────────────────────────────────────────
await db.exec(`delete from public.licitacao_coletas where id = ${id}`)
await db.exec(migracao(repo, '0036_licitacao_coletas_contagens.down.sql'))
simularFontes(D)
assert.equal((await sincronizarFonte(legado, 'TCE-RJ', '2026-12-14')).estado, 'concluída')
await db.exec(migracao(repo, '0036_licitacao_coletas_contagens.sql'))
assert.equal((await sincronizarFonte(cliente(db), 'TCE-RJ', '2026-12-15')).estado, 'concluída')
assert.equal((await execucao('TCE-RJ', '2026-12-15')).repetidos, D.tce.length)
console.log('reversão e reaplicação conferidas')
console.log('OK — todos os testes passaram')
