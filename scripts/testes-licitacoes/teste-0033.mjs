// Teste do item 1.056: PNCP pelo executor com cursor e monitor lido da tabela única.
// Uso: copie esta pasta para um diretório temporário com PGlite e o dados.json do teste-0031:
//   node teste-0033.mjs C:/Projetos/TyronGestão
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, clienteAnterior0036, simularFontes, contar,
  comoUsuario, criarReferencia, compararComReferencia, migracao } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const importar = carregarTs(repo)
const { sincronizarFonte } = await importar('src/lib/coletasComplementares.ts')

// Estado de produção antes do 1.056: 0031 e 0032 aplicadas, PNCP gravado pelo JSON único.
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql'])
await criarReferencia(db, repo)
function antigoPncp(r) {
  const p = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(r.numeroControlePNCP)
  if (!p || r.situacaoCompraId !== 1 || !r.objetoCompra) return null
  return { id: r.numeroControlePNCP, objeto: r.objetoCompra, orgao: r.orgaoEntidade.razaoSocial, cnpj: p[1],
    municipio: r.unidadeOrgao.municipioNome, modalidade: r.modalidadeNome, valor: (r.valorTotalEstimado ?? 0) > 0 ? r.valorTotalEstimado : null,
    publicada: r.dataPublicacaoPncp, abertura: r.dataAberturaProposta, prazo: r.dataEncerramentoProposta,
    link: `https://pncp.gov.br/app/editais/${p[1]}/${p[3]}/${Number(p[2])}` }
}
const blob = D.pncp.map(antigoPncp).filter(Boolean)
await db.query('select public.salvar_coleta_pncp($1,$2)', ['2026-12-11T10:00:00Z', JSON.stringify(blob)])
simularFontes(D)
for (const fonte of ['Compras.gov.br', 'TCE-RJ']) assert.equal((await sincronizarFonte(clienteAnterior0036(db), fonte, '2026-12-11')).estado, 'concluída')

const aberto = prazo => Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(prazo) ? prazo : prazo + '-03:00') > Date.now()
const monitor = sub => comoUsuario(db, sub, 'authenticated', async () =>
  (await db.query('select public.licitacao_monitor_pncp() m')).rows[0].m)

// ── Aplica 0033 ─────────────────────────────────────────────────────────────
await db.exec(migracao(repo, '0033_pncp_executor_monitor.sql'))
await compararComReferencia(db, 'após 0033')

// Paridade da leitura: o monitor novo devolve o mesmo conjunto do JSON único.
const antes = await monitor(ADMIN)
const idsBlob = blob.filter(o => aberto(o.prazo)).map(o => o.id).sort()
assert.deepEqual(antes.oportunidades.map(o => o.id).sort(), idsBlob)
assert.equal(antes.atualizada, '2026-12-11T10:00:00+00:00')
const amostra = antes.oportunidades.find(o => o.id === idsBlob[0])
const original = blob.find(o => o.id === idsBlob[0])
assert.equal(amostra.objeto, original.objeto); assert.equal(amostra.link, original.link); assert.equal(amostra.cnpj, original.cnpj)
assert.equal(Date.parse(amostra.prazo), Date.parse(original.prazo + '-03:00'))
console.log(`paridade de leitura: ${idsBlob.length} oportunidades abertas iguais às do JSON único`)

// ── Executor com falha induzida na página 3 e retomada ──────────────────────
const versoesAntes = await contar(db, `select count(*)::int n from public.licitacao_versoes_fonte where fonte='PNCP'`)
let falhou = false
simularFontes(D, { falhas: u => u.hostname === 'pncp.gov.br' && u.searchParams.get('pagina') === '3' && !falhou ? (falhou = true, 500) : null })
await assert.rejects(sincronizarFonte(clienteAnterior0036(db), 'PNCP', '2026-12-12'), /HTTP 500/)
const parada = (await db.query(`select cursor, paginas, lidos, erro, concluida from public.licitacao_coletas where fonte='PNCP'`)).rows[0]
assert.equal(parada.cursor.pagina, 3); assert.equal(parada.paginas, 2); assert.equal(parada.lidos, 100)
assert.match(parada.erro, /HTTP 500/); assert.equal(parada.concluida, null)
console.log(`falha na página 3: cursor preservado em ${JSON.stringify(parada.cursor)}, ${parada.lidos} registros confirmados, erro registrado`)

const chamadas = simularFontes(D)
assert.equal((await sincronizarFonte(clienteAnterior0036(db), 'PNCP', '2026-12-13')).estado, 'concluída')
assert.deepEqual(chamadas.filter(u => u.pathname.endsWith('/proposta')).map(u => u.searchParams.get('pagina')), ['3', '4'])
assert.equal(chamadas[0].searchParams.get('dataFinal'), '20270312') // referência da execução original + 90 dias
const fim = (await db.query(`select referencia, paginas, lidos, erro, concluida from public.licitacao_coletas where fonte='PNCP'`)).rows[0]
assert.equal(fim.referencia, '2026-12-12'); assert.equal(fim.paginas, 5); assert.equal(fim.lidos, 200)
assert.equal(fim.erro, null); assert.ok(fim.concluida)
assert.equal(await contar(db, `select count(*)::int n from public.licitacao_versoes_fonte where fonte='PNCP'`) - versoesAntes, 200)
console.log('retomada pela página 3 com a referência original; 200 versões novas, sem duplicação')

// Mesma referência no mesmo dia não abre segunda execução.
const repeticao = simularFontes(D)
assert.equal((await sincronizarFonte(clienteAnterior0036(db), 'PNCP', '2026-12-12')).estado, 'já iniciada')
assert.equal(repeticao.length, 0)

// ── Monitor depois da coleta pelo executor ──────────────────────────────────
const depois = await monitor(ADMIN)
const { rows: [{ c }] } = await db.query('select max(concluida) c from public.licitacao_coletas where fonte=$1', ['PNCP'])
assert.equal(Date.parse(depois.atualizada), Date.parse(c))
const esperados = D.pncp.filter(r => /^(\d{14})-1-(\d+)\/(\d{4})$/.test(r.numeroControlePNCP) && r.objetoCompra && aberto(r.dataEncerramentoProposta))
assert.deepEqual(depois.oportunidades.map(o => o.id).sort(), esperados.map(r => r.numeroControlePNCP).sort())
const naoDivulgadas = depois.oportunidades.filter(o => o.situacaoId !== 1)
assert.equal(naoDivulgadas.length, esperados.filter(r => r.situacaoCompraId !== 1).length)
assert.ok(depois.oportunidades.every(o => o.uf === 'RJ' && o.situacaoId && o.esfera && o.codigoIbge))
const ordenado = depois.oportunidades.map(o => Date.parse(o.prazo))
assert.deepEqual(ordenado, [...ordenado].sort((a, b) => a - b))
console.log(`monitor após executor: ${depois.oportunidades.length} abertas (${naoDivulgadas.length} com situação diferente de divulgada), ordenadas por prazo`)
await compararComReferencia(db, 'após coleta PNCP pelo executor')

// ── Permissões ──────────────────────────────────────────────────────────────
assert.deepEqual((await monitor(SEM_PERFIL)).oportunidades, [])
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query('select public.licitacao_monitor_pncp()')))
console.log('permissões: sem perfil vê lista vazia; anônimo é negado')

// ── Reversão e reaplicação ──────────────────────────────────────────────────
await db.exec(migracao(repo, '0033_pncp_executor_monitor.down.sql'))
await assert.rejects(db.query(`insert into public.licitacao_coletas(fonte,referencia) values('PNCP','2026-12-20')`))
await db.exec(migracao(repo, '0033_pncp_executor_monitor.sql'))
assert.equal((await monitor(ADMIN)).oportunidades.length, depois.oportunidades.length)
console.log('reversão e reaplicação da 0033 conferidas')
console.log('OK — todos os testes passaram')
