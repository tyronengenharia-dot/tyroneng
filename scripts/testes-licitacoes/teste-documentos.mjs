// Teste dos documentos oficiais (2.059): junção da lista do PNCP com o histórico, tipos para ver ou
// baixar, nome do arquivo e endereços. Amostra real: Pregão 92/2026 (33787094000140-1-000627/2026),
// edital substituído em 07/12/2026. Uso: node teste-documentos.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { carregarTs } from './apoio.mjs'

const D = await carregarTs(process.argv[2])('src/lib/licitacaoDocumentos.ts')

const arquivos = [{ uri: 'https://pncp.gov.br/pncp-api/v1/orgaos/33787094000140/compras/2026/627/arquivos/2', anoCompra: 2026, cnpj: '33787094000140',
  dataPublicacaoPncp: '2026-12-07T04:01:14', sequencialCompra: 627, sequencialDocumento: 2, statusAtivo: true, tipoDocumentoDescricao: 'Edital',
  tipoDocumentoId: 2, tipoDocumentoNome: 'Edital', titulo: 'PREGAO N 92-2026 Edital + Anexos.pdf',
  url: 'https://pncp.gov.br/pncp-api/v1/orgaos/33787094000140/compras/2026/627/arquivos/2' }]
const h = (data, cat, tipo, nomeTipo, seq, titulo) => ({ logManutencaoDataInclusao: data, categoriaLogManutencao: cat, tipoLogManutencao: tipo,
  tipoLogManutencaoNome: nomeTipo, ...(seq ? { documentoSequencial: seq, documentoTipo: 'Edital', documentoTitulo: titulo } : {}) })
const historico = [   // na ordem em que o PNCP devolve (não cronológica no fim)
  h('2026-11-18T04:00:19', 1, 0, 'Inclusão'), h('2026-11-18T04:00:20', 6, 0, 'Inclusão', 1, 'PREGAO N 92-2026 Edital + Anexos.v2.pdf'),
  h('2026-11-18T04:01:03', 4, 0, 'Inclusão'), h('2026-11-26T08:38:56', 1, 1, 'Retificação'), h('2026-12-07T04:01:10', 4, 1, 'Retificação'),
  h('2026-12-07T04:01:14', 6, 2, 'Exclusão', 1, 'PREGAO N 92-2026 Edital + Anexos.v2.pdf'),
  h('2026-12-07T04:01:14', 6, 0, 'Inclusão', 2, 'PREGAO N 92-2026 Edital + Anexos.pdf'), h('2026-12-07T04:04:10', 1, 1, 'Retificação'),
]
const r = D.montarDocumentos(arquivos, historico)
assert.deepEqual(r, {
  emVigor: [{ sequencial: 2, titulo: 'PREGAO N 92-2026 Edital + Anexos.pdf', tipo: 'Edital', incluidoEm: '2026-12-07T04:01:14', retificadoEm: null, excluidoEm: null, emVigor: true }],
  retirados: [{ sequencial: 1, titulo: 'PREGAO N 92-2026 Edital + Anexos.v2.pdf', tipo: 'Edital', incluidoEm: '2026-11-18T04:00:20', retificadoEm: null, excluidoEm: '2026-12-07T04:01:14', emVigor: false }],
})
console.log('amostra real: edital em vigor (seq. 2) e o substituído (seq. 1) com entrada em 18/11 e saída em 07/12')

// Sem histórico (falhou ou contratação antiga): só a lista, publicação pela data do PNCP.
assert.deepEqual(D.montarDocumentos(arquivos, null).retirados, [])
assert.equal(D.montarDocumentos(arquivos, 'lixo').emVigor[0].incluidoEm, '2026-12-07T04:01:14')
// Retificação dos dados de um documento; inativo na lista sem exclusão no histórico; reinclusão do mesmo número.
const r2 = D.montarDocumentos([
  { sequencialDocumento: 1, titulo: 'TR.pdf', tipoDocumentoNome: 'Termo de Referência', dataPublicacaoPncp: '2026-12-01T10:00:00', statusAtivo: true },
  { sequencialDocumento: 3, titulo: 'Velho.zip', tipoDocumentoNome: 'Outros Documentos', dataPublicacaoPncp: '2026-12-01T10:00:00', statusAtivo: false },
  { sequencialDocumento: 4, titulo: 'Volta.pdf', tipoDocumentoNome: 'Edital', dataPublicacaoPncp: '2026-12-02T10:00:00' },
  { sequencialDocumento: 'x', titulo: 'inválido' }, null, { sequencialDocumento: 0 },
], [h('2026-12-01T10:00:00', 6, 0, 'Inclusão', 1, 'tr.pdf'), h('2026-12-03 09:15:00', 6, 1, 'Retificação', 1, 'TR corrigido.pdf'),
  h('2026-12-02T10:00:00', 6, 0, 'Inclusão', 4, 'Volta.pdf'), h('2026-12-02T11:00:00', 6, 2, 'Exclusão', 4, 'Volta.pdf'),
  h('2026-12-02T12:00:00', 6, 0, 'Inclusão', 4, 'Volta.pdf'), h('2026-12-04T08:00:00', 6, 2, 'Exclusão', 9, 'Só no histórico.docx'),
  h('lixo', 6, 0, 'Inclusão', 5, 'sem data'), h('2026-12-05T08:00:00', 1, 1, 'Retificação')])
assert.deepEqual(r2.emVigor.map(d => [d.sequencial, d.titulo, d.incluidoEm, d.retificadoEm, d.excluidoEm]),
  [[1, 'TR.pdf', '2026-12-01T10:00:00', '2026-12-03T09:15:00', null], [4, 'Volta.pdf', '2026-12-02T10:00:00', null, null]])
assert.deepEqual(r2.retirados.map(d => [d.sequencial, d.titulo, d.excluidoEm]),
  [[9, 'Só no histórico.docx', '2026-12-04T08:00:00'], [3, 'Velho.zip', null]])
console.log('casos-limite: retificação, reinclusão, inativo sem data, só no histórico, itens inválidos ignorados')

// Extensões e botão Visualizar (8 de 73 títulos da amostra não têm extensão; a rota decide pelo nome real).
assert.deepEqual(['Edital.PDF', 'anexos.zip', 'Processo 198.2026', '13530505900022025001', 'a.docx', 'x.html', 'y.svg'].map(D.extensao),
  ['pdf', 'zip', null, null, 'docx', 'html', 'svg'])
assert.deepEqual(['Edital.pdf', 'foto.JPG', 'EDITAL CREDENCIAMENTO', 'anexos.zip', 'pagina.html', 'mapa.svg'].map(D.mostrarVisualizar), [true, true, true, false, false, false])
assert.deepEqual([D.rotuloExtensao('a.pdf'), D.rotuloExtensao('EDITAL')], ['PDF', null])
console.log('extensões: PDF e imagens abrem, ZIP, HTML e SVG nunca abrem, título sem extensão deixa a rota decidir')

// Nome vindo do PNCP e cabeçalhos da rota.
assert.equal(D.nomeDoCabecalho('attachment; filename="PREGAO+N+92-2026+Edital+%2B+Anexos.pdf"'), 'PREGAO N 92-2026 Edital + Anexos.pdf')
assert.equal(D.nomeDoCabecalho("attachment; filename*=UTF-8''Edital%20Licita%C3%A7%C3%A3o.pdf"), 'Edital Licitação.pdf')
assert.equal(D.nomeDoCabecalho('attachment; filename=TR.pdf'), 'TR.pdf')
assert.equal(D.nomeDoCabecalho('attachment; filename="100%.pdf"'), '100%.pdf')
assert.equal(D.nomeDoCabecalho(null), null)
assert.equal(D.nomeSeguro('../../etc/passwd', 3), '.. .. etc passwd')
assert.equal(D.nomeSeguro('a"b\r\nc:d.pdf', 3), 'a b c d.pdf')
assert.equal(D.nomeSeguro('', 7), 'documento-7')
assert.equal(D.nomeSeguro('..', 7), 'documento-7')
const ver = D.cabecalhosArquivo('Edital Licitação.pdf', false, '1361830')
assert.deepEqual(Object.fromEntries(ver), { 'cache-control': 'private, max-age=600', 'content-disposition': `inline; filename="Edital Licitacao.pdf"; filename*=UTF-8''Edital%20Licita%C3%A7%C3%A3o.pdf`,
  'content-length': '1361830', 'content-type': 'application/pdf', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' })
assert.match(D.cabecalhosArquivo('Edital.pdf', true, null).get('content-disposition'), /^attachment;/)
assert.equal(D.cabecalhosArquivo('Edital.pdf', true, null).get('content-length'), null)
assert.deepEqual(['x.zip', 'x.html', 'x.svg', 'x.exe', 'sem'].map(n => [D.cabecalhosArquivo(n, false, 'abc').get('content-type'), D.cabecalhosArquivo(n, false, null).get('content-disposition').split(';')[0]]),
  [['application/zip', 'attachment'], ['application/octet-stream', 'attachment'], ['application/octet-stream', 'attachment'], ['application/octet-stream', 'attachment'], ['application/octet-stream', 'attachment']])
assert.equal(D.cabecalhosArquivo('x.html', false, 'abc').get('content-length'), null)
assert.match(D.cabecalhosArquivo('a;b%c.pdf', false, null).get('content-disposition'), /filename="a_b_c\.pdf"; filename\*=UTF-8''a%3Bb%25c\.pdf$/)
console.log('arquivo: nome do PNCP decodificado, nome seguro, PDF em linha com tipo certo, o resto como download, sem injeção no cabeçalho')

// Endereços: o do PNCP só sai de um identificador válido.
assert.equal(D.enderecoArquivoPncp('33787094000140-1-000627/2026', 2), 'https://pncp.gov.br/pncp-api/v1/orgaos/33787094000140/compras/2026/627/arquivos/2')
assert.deepEqual(['TCE-RJ/123', 'https://evil.example/x', '33787094000140-1-000627/2026/../x'].map(i => D.enderecoArquivoPncp(i, 1)), [null, null, null])
assert.equal(D.enderecoDocumento('33787094000140-1-000627/2026', 2), '/api/licitacoes/documento?chave=33787094000140-1-000627%2F2026&seq=2')
assert.equal(D.enderecoDocumento('c', 2, true), '/api/licitacoes/documento?chave=c&seq=2&baixar=1')
assert.deepEqual([D.dataPncpLegivel('2026-12-07T04:01:14'), D.dataPncpLegivel(null), D.dataPncpLegivel('x')], ['07/12/2026 04:01', null, null])
console.log('endereços: só identificador do PNCP válido; datas do PNCP mostradas em Brasília sem conversão')
console.log('OK — todos os testes passaram')
