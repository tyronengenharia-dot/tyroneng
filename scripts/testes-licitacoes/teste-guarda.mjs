// Teste das regras da guarda de documentos (1.041) e da tela Armazenamento.
// Uso: node teste-guarda.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { carregarTs } from './apoio.mjs'

const ts = carregarTs(process.argv[2])
const G = await ts('src/lib/licitacaoGuarda.ts')
const A = await ts('src/lib/licitacaoArmazenamento.ts')
const D = await ts('src/lib/licitacaoDocumentos.ts')

const sha = 'ab'.repeat(32)
assert.equal(G.caminhoGuardado('33787094000140-1-000627/2026', 2, sha, 'PREGAO N 92-2026 Edital + Anexos.pdf'), `pncp/33787094000140-2026-627/2-${sha.slice(0, 12)}.pdf`)
assert.equal(G.caminhoGuardado('33787094000140-1-000627/2026', 2, sha, '13530505900022025001'), `pncp/33787094000140-2026-627/2-${sha.slice(0, 12)}`)
assert.deepEqual([G.caminhoGuardado('TCE-RJ:1', 1, sha, 'a.pdf'), G.caminhoGuardado('33787094000140-1-000627/2026', 0, sha, 'a.pdf'),
  G.caminhoGuardado('33787094000140-1-000627/2026', 1, 'xyz', 'a.pdf')], [null, null, null])
const migracao = (await import('node:fs')).readFileSync(`${process.argv[2]}/supabase/migrations/0047_licitacao_documentos_guardados.sql`, 'utf8')
const regra = new RegExp(/caminho ~ '([^']+)'/.exec(migracao)[1].replaceAll('\\d', '[0-9]'))
assert.ok(regra.test(G.caminhoGuardado('33787094000140-1-000627/2026', 99999, sha, 'x.docx')))
assert.ok(regra.test(G.caminhoGuardado('33787094000140-1-000627/2026', 1, sha, 'sem extensao')))
assert.equal(await G.sha256Hex(new TextEncoder().encode('abc').buffer), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
assert.deepEqual([G.instantePncp('2026-12-07T04:01:14'), G.instantePncp(null)], ['2026-12-07T04:01:14-03:00', null])
console.log('caminho no bucket só ASCII e aceito pela regra da 0047; SHA-256 correto; datas do PNCP em Brasília')

// Plano: amostra real do Pregão 92/2026 antes e depois da troca do edital.
const h = (data, tipo, seq, titulo) => ({ logManutencaoDataInclusao: data, categoriaLogManutencao: 6, tipoLogManutencao: tipo, documentoSequencial: seq, documentoTipo: 'Edital', documentoTitulo: titulo })
const antes = D.montarDocumentos([{ sequencialDocumento: 1, titulo: 'Edital v2.pdf', tipoDocumentoNome: 'Edital', dataPublicacaoPncp: '2026-11-18T04:00:20' }],
  [h('2026-11-18T04:00:20', 0, 1, 'Edital v2.pdf')])
const depois = D.montarDocumentos([{ sequencialDocumento: 2, titulo: 'Edital.pdf', tipoDocumentoNome: 'Edital', dataPublicacaoPncp: '2026-12-07T04:01:14' }],
  [h('2026-11-18T04:00:20', 0, 1, 'Edital v2.pdf'), h('2026-12-07T04:01:14', 2, 1, 'Edital v2.pdf'), h('2026-12-07T04:01:14', 0, 2, 'Edital.pdf')])
const agora = '2026-12-14T12:00:00.000Z'
let p = G.planejarGuarda(antes, [], agora)
assert.deepEqual([p.baixar.map(d => d.sequencial), p.retirar], [[1], []])   // pedido em 20/11: guarda o edital 1
const copia1 = { id: 10, sequencial: 1, retirado_em: null, guardado_em: '2026-11-20T10:00:00Z' }
p = G.planejarGuarda(antes, [copia1], agora)
assert.deepEqual([p.baixar, p.retirar], [[], []])   // nada mudou
p = G.planejarGuarda(depois, [copia1], agora)
assert.deepEqual([p.baixar.map(d => d.sequencial), p.retirar], [[2], [{ id: 10, quando: '2026-12-07T04:01:14-03:00' }]])   // a coleta guarda o 2 e marca o 1
p = G.planejarGuarda(depois, [{ ...copia1, retirado_em: '2026-12-07T07:01:14Z' }, { id: 11, sequencial: 2, retirado_em: null, guardado_em: '2026-12-08T10:00:00Z' }], agora)
assert.deepEqual([p.baixar, p.retirar], [[], []])   // estável
// Retirado sem data no histórico: usa o momento da verificação. Documento corrigido depois da cópia: baixa de novo.
p = G.planejarGuarda({ emVigor: [], retirados: [] }, [{ id: 12, sequencial: 3, retirado_em: null, guardado_em: '2026-12-01T00:00:00Z' }], agora)
assert.deepEqual(p.retirar, [{ id: 12, quando: agora }])
const corrigido = { emVigor: [{ sequencial: 4, titulo: 'TR.pdf', tipo: null, incluidoEm: '2026-12-01T10:00:00', retificadoEm: '2026-12-10T09:00:00', excluidoEm: null, emVigor: true }], retirados: [] }
assert.equal(G.planejarGuarda(corrigido, [{ id: 13, sequencial: 4, retirado_em: null, guardado_em: '2026-12-05T00:00:00Z' }], agora).baixar.length, 1)
assert.equal(G.planejarGuarda(corrigido, [{ id: 13, sequencial: 4, retirado_em: null, guardado_em: '2026-12-11T00:00:00Z' }], agora).baixar.length, 0)
// Cópia antiga já substituída não conta como cópia atual do documento.
assert.equal(G.planejarGuarda(corrigido, [{ id: 14, sequencial: 4, retirado_em: '2026-12-11T00:00:00Z', guardado_em: '2026-12-11T00:00:00Z' }], agora).baixar.length, 1)
console.log('plano: guarda ao pedir, nada a fazer sem mudança, guarda o edital novo e marca o trocado com a data do PNCP, baixa de novo documento corrigido')

// Armazenamento.
assert.deepEqual([0, 512, 1536, 10 * 1024 * 1024 + 1, 1361830, 1.5 * A.GB, 120 * A.GB].map(A.formatarBytes), ['0 B', '512 B', '1,5 KB', '10 MB', '1,3 MB', '1,5 GB', '120 GB'])
assert.deepEqual([A.nomeBucket('licitacoes'), A.nomeBucket('acervo'), A.nomeBucket('novo')], ['Documentos de licitações', 'Acervo técnico', 'novo'])
const uso = { limite: A.GB, buckets: [{ bucket: 'acervo', bytes: 600 * 1024 ** 2, arquivos: 9 }, { bucket: 'licitacoes', bytes: 300 * 1024 ** 2, arquivos: 40 }], orfaos: { bytes: 0, arquivos: 0, caminhos: [] } }
let r = A.resumirUso(uso)
assert.deepEqual([r.total, r.central, r.outros, r.livre, r.nivel], [900 * 1024 ** 2, 300 * 1024 ** 2, 600 * 1024 ** 2, 124 * 1024 ** 2, 'alerta'])
assert.equal(A.resumirUso({ ...uso, limite: 10 * A.GB }).nivel, 'normal')
r = A.resumirUso({ ...uso, limite: 800 * 1024 ** 2 })
assert.deepEqual([r.livre, r.nivel], [0, 'cheio'])
assert.equal(A.resumirUso({ limite: A.GB, buckets: [], orfaos: uso.orfaos }).total, 0)
console.log('espaço: tamanhos em pt-BR (base 1024), Central e outros módulos, livre, alerta a partir de 80% e cheio no limite')

const agoraMs = Date.parse(agora), dia = 86_400_000
const linha = (chave, extra) => ({ chave, objeto: chave, orgao: null, encerramento_em: null, guardando: true, pedida_em: null, verificada_em: null, erro: null,
  status: null, arquivos: 2, bytes: 1000, substituidos: 0, bytes_substituidos: 0, ultimo_guardado: null, ...extra })
const linhas = [
  linha('perdida', { status: 'perdeu', substituidos: 1, bytes_substituidos: 400 }),
  linha('ganha-antiga', { status: 'ganhou', encerramento_em: new Date(agoraMs - 200 * dia).toISOString(), substituidos: 1, bytes_substituidos: 300 }),
  linha('andamento', { status: 'enviada', encerramento_em: new Date(agoraMs - 60 * dia).toISOString() }),
  linha('esquecida', { encerramento_em: new Date(agoraMs - 31 * dia).toISOString(), bytes: 5000 }),
  linha('recente', { encerramento_em: new Date(agoraMs - 29 * dia).toISOString(), substituidos: 2, bytes_substituidos: 700 }),
  linha('sem-arquivos', { status: 'perdeu', arquivos: 0, bytes: 0 }),
]
assert.deepEqual(A.sugestoesLimpeza(linhas, agoraMs).map(s => [s.id, s.chaves, s.bytes]), [
  ['perdidas', ['perdida'], 1000], ['encerradas', ['esquecida'], 5000], ['substituidas', ['recente'], 700]])
assert.deepEqual(A.sugestoesLimpeza([linha('x', { status: 'analise' })], agoraMs), [])
console.log('sugestões: perdidas, encerradas há 30 dias fora de Minhas licitações e versões substituídas, sem repetir; ganhas e em andamento nunca sugeridas')
console.log('OK — todos os testes passaram')
