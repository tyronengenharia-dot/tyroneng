// Teste do 2.100 (relatório PDF de Oportunidades): montagem do relatório (período, filtros, fontes, linhas,
// corte), texto seguro para a fonte do PDF e o PDF desenhado pelo jsPDF (páginas, cabeçalho, rodapé "Página X
// de Y", links), mais a rota (formato=pdf devolve os dados) e o botão na tela.
// Uso: node teste-pdf.mjs C:/Projetos/TyronGestão [arquivo.pdf para só conferir]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { inflateSync } from 'node:zlib'
import { join } from 'node:path'
import { carregarTs } from './apoio.mjs'

const repo = process.argv[2]
const ts = carregarTs(repo)

/** Resumo de um PDF do jsPDF: páginas, textos visíveis (streams compactados são abertos) e links. */
function lerPdf(bytes) {
  const bruto = Buffer.from(bytes).toString('latin1')
  const s = bruto.replace(/\/Filter \/FlateDecode([^]*?)stream\r?\n([^]*?)\r?\nendstream/g, (_, dic, dados) => {
    try { return `${dic}stream\n${inflateSync(Buffer.from(dados, 'latin1')).toString('latin1')}\nendstream` } catch { return _ }
  })
  const textos = [...s.matchAll(/\(((?:[^()\\]|\\.)*)\) Tj/g)].map(m => m[1].replace(/\\(\d{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8))).replace(/\\(.)/g, '$1'))
  return {
    cabecalho: s.slice(0, 8),
    paginas: Number(s.match(/\/Type \/Pages[\s\S]*?\/Count (\d+)/)?.[1] ?? 0),
    textos,
    links: [...s.matchAll(/\/URI \(((?:[^()\\]|\\.)*)\)/g)].map(m => m[1].replace(/\\(.)/g, '$1')),
  }
}

if (process.argv[3]) {
  const p = lerPdf(readFileSync(process.argv[3]))
  console.log(JSON.stringify({ cabecalho: p.cabecalho, paginas: p.paginas, links: p.links.length, rodapes: p.textos.filter(t => t.startsWith('Página')),
    primeirosTextos: p.textos.slice(0, 40) }, null, 1))
  process.exit(0)
}

const P = await ts('src/lib/licitacaoPdf.ts')

// ── Texto seguro para a Helvetica (Latin-1) ─────────────────────────────────
assert.equal(P.latin1('“Obra” – reforma… ação • R$\u00A01,00 😀 漢字'), '"Obra" - reforma... ação · R$ 1,00')
assert.equal(P.latin1(null), '')
assert.equal(P.latin1('  a \t\t b  '), 'a b')
console.log('texto: aspas, travessões e reticências trocados; acentos mantidos; emoji e outros alfabetos removidos')

// ── Montagem ────────────────────────────────────────────────────────────────
const linha = (n, extra = {}) => ({
  chave: `00000000000000-1-${String(n).padStart(6, '0')}/2026`, fontes: ['PNCP'], objeto: `Reforma da escola ${n}`, orgao: 'PREFEITURA DE TESTE',
  orgao_cnpj: '00000000000000', municipio_unidade: 'Niterói', ente_informante: null, modalidade: 'Concorrência', situacao: 'aberta',
  valor_estimado: 1000 * n, publicada_em: '2026-12-01T13:00:00Z', abertura_em: null, encerramento_em: '2026-12-20T13:00:00Z',
  processo: null, numero_compra: null, plataforma: null, link: null, ...extra,
})
const base = {
  total: 3, filtros: ['Objeto: obras, reforma', 'Prazo aberto'], ordem: 'Prazo mais próximo', geradoEm: '2026-12-16T13:05:00Z',
  origem: 'https://exemplo.test', enderecoPesquisa: '/admin/licitacao/monitoramento?busca=obras&abertas=1',
  fontes: [
    { fonte: 'PNCP', estado: 'em_dia', ultima_conclusao: '2026-12-16T10:30:00Z', pendente_erro: null },
    { fonte: 'TCE-RJ', estado: 'erro', ultima_conclusao: '2026-12-15T11:40:00Z', pendente_erro: 'Falha ao confirmar página no banco.' },
  ],
}
const linhas = [
  linha(1),
  linha(2, { fontes: ['PNCP', 'TCE-RJ'], publicada_em: '2026-11-20T15:00:00Z', encerramento_em: '2027-01-10T14:00:00Z', valor_estimado: '35028909.19', municipio_unidade: null, ente_informante: 'Estado do RJ' }),
  linha(3, { objeto: null, valor_estimado: null, publicada_em: null, encerramento_em: null, orgao: null, fontes: null }),
]
const r = P.montarRelatorio({ ...base, linhas })
assert.equal(r.geradoEm, 'Gerado em 16/12/2026 10:05 (horário de Brasília)')
assert.deepEqual(r.resumo, ['3 oportunidades neste relatório', 'Ordem: Prazo mais próximo'])
assert.deepEqual(r.periodo, ['Publicação: de 20/11/2026 a 01/12/2026', 'Prazo de propostas: de 20/12/2026 a 10/01/2027'])
assert.deepEqual(r.filtros, ['Objeto: obras, reforma', 'Prazo aberto'])
assert.deepEqual(r.fontes, [
  'PNCP: 2 linhas · coleta em dia · última concluída em 16/12/2026 07:30',
  'TCE-RJ: 1 linha · coleta com erro · última concluída em 15/12/2026 08:40 · erro: Falha ao confirmar página no banco.',
])
assert.equal(r.corpo.length, 3)
assert.deepEqual(r.corpo[0], ['Reforma da escola 1', 'PREFEITURA DE TESTE\nNiterói', 'Concorrência', 'R$ 1.000,00', '01/12/2026', '20/12/2026 10:00', 'PNCP'])
assert.deepEqual(r.corpo[1].slice(1, 4), ['PREFEITURA DE TESTE\nEstado do RJ', 'Concorrência', 'R$ 35.028.909,19'])
assert.deepEqual(r.corpo[2], ['(sem objeto)', 'Niterói', 'Concorrência', '-', '-', '-', ''])
assert.equal(r.links[1], 'https://exemplo.test/admin/licitacao/monitoramento/oportunidade?chave=00000000000000-1-000002%2F2026')
assert.equal(r.pesquisa, 'https://exemplo.test/admin/licitacao/monitoramento?busca=obras&abertas=1')
assert.equal(r.aviso, null)
console.log('montagem: período pela publicação e pelo prazo, filtros, fontes com contagem e situação, linhas e links')

const um = P.montarRelatorio({ ...base, total: 1, linhas: [linha(1)], filtros: [], fontes: [] })
assert.deepEqual(um.resumo[0], '1 oportunidade neste relatório')
assert.deepEqual(um.periodo, ['Publicação: 01/12/2026', 'Prazo de propostas: 20/12/2026'])
assert.deepEqual(um.filtros, ['Nenhum: todas as oportunidades'])
assert.deepEqual(um.fontes, ['PNCP: 1 linha'], 'fonte sem situação conhecida ainda aparece pela contagem')
const vazio = P.montarRelatorio({ ...base, total: 0, linhas: [] })
assert.deepEqual(vazio.periodo, ['Publicação: sem data nas linhas', 'Prazo de propostas: sem data nas linhas'])
assert.deepEqual(vazio.fontes, ['PNCP: 0 linhas · coleta em dia · última concluída em 16/12/2026 07:30', 'TCE-RJ: 0 linhas · coleta com erro · última concluída em 15/12/2026 08:40 · erro: Falha ao confirmar página no banco.'])
const cortado = P.montarRelatorio({ ...base, total: 4321, linhas })
assert.equal(cortado.resumo[0], '3 oportunidades neste relatório de 4321 na pesquisa')
assert.match(cortado.aviso, /^Só as primeiras 3 de 4321, na ordem da tela\. Para a lista inteira, use o CSV ou o Excel/)
const longo = P.montarRelatorio({ ...base, linhas: [linha(1, { objeto: 'x'.repeat(900) })] })
assert.equal(longo.corpo[0][0].length, 400)
assert.ok(longo.corpo[0][0].endsWith('...'))
assert.equal(P.nomeArquivoPdf('2026-12-17T02:30:00Z'), 'oportunidades-2026-12-16.pdf', 'data de Brasília, não UTC')
assert.equal(P.MAX_LINHAS_PDF, 1000)
console.log('casos: singular, sem filtro, lista vazia, corte com aviso, objeto longo cortado, nome do arquivo em Brasília')

// ── PDF desenhado ───────────────────────────────────────────────────────────
const pasta = mkdtempSync(join(tmpdir(), 'pdf-'))
const muitas = Array.from({ length: 120 }, (_, i) => linha(i + 1, { objeto: `Reforma e ampliação da unidade ${i + 1} com serviços de engenharia, instalações elétricas e hidráulicas` }))
const doc = await P.gerarPdfOportunidades({ ...base, total: 120, linhas: muitas }, null)
const bytes = new Uint8Array(doc.output('arraybuffer'))
writeFileSync(join(pasta, 'teste.pdf'), bytes)
const pdf = lerPdf(bytes)
assert.equal(pdf.cabecalho.slice(0, 5), '%PDF-')
assert.ok(/\/FlateDecode/.test(Buffer.from(bytes).toString('latin1')), 'PDF compactado')
assert.ok(pdf.paginas >= 4, `várias páginas (${pdf.paginas})`)
const rodapes = pdf.textos.filter(t => t.startsWith('Página '))
assert.deepEqual(rodapes, Array.from({ length: pdf.paginas }, (_, i) => `Página ${i + 1} de ${pdf.paginas}`))
assert.equal(pdf.textos.filter(t => t === 'Oportunidades de licitação').length, pdf.paginas, 'cabeçalho em todas as páginas')
for (const t of ['120 oportunidades neste relatório', 'Ordem: Prazo mais próximo', 'PERÍODO', 'FILTROS', 'FONTES', 'Prazo aberto', 'Objeto', 'Prazo de propostas', 'Abrir a mesma pesquisa na Central']) {
  assert.ok(pdf.textos.some(x => x.includes(t)), `texto "${t}" no PDF`)
}
assert.ok(pdf.textos.some(x => x.startsWith('Reforma e ampliação da unidade 120')), 'última linha desenhada')
assert.equal(pdf.links.length, 121, 'um link por oportunidade e o da pesquisa')
assert.ok(pdf.links.includes('https://exemplo.test/admin/licitacao/monitoramento?busca=obras&abertas=1'))
const semLinhas = await P.gerarPdfOportunidades({ ...base, total: 0, linhas: [] }, null)
const pv = lerPdf(new Uint8Array(semLinhas.output('arraybuffer')))
assert.equal(pv.paginas, 1)
assert.ok(pv.textos.includes('Nenhuma oportunidade nesta pesquisa.'))
console.log(`PDF: ${pdf.paginas} páginas para 120 linhas, cabeçalho e "Página X de Y" em todas, 121 links; lista vazia em 1 página (${join(pasta, 'teste.pdf')})`)

// ── Rota e botão ────────────────────────────────────────────────────────────
const rota = readFileSync(`${repo}/src/app/api/licitacoes/exportar/route.ts`, 'utf8')
assert.match(rota, /formato === 'pdf' \? MAX_LINHAS_PDF : MAX_LINHAS_CSV/)
assert.match(rota, /from\('licitacao_coletas_situacao'\)\.select\('fonte,estado,ultima_conclusao,pendente_erro'\)/)
assert.match(rota, /filtros: descreverFiltro\(filtro\), ordem: ordem\.rotulo/)
assert.ok(!/^import (?!type )[^\n]*from 'jspdf/m.test(readFileSync(`${repo}/src/lib/licitacaoPdf.ts`, 'utf8')), 'o jsPDF só é carregado ao desenhar')
const tela = readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/page.tsx`, 'utf8')
assert.match(tela, /<ExportarPdf consulta=\{semPagina\}/)
const botao = readFileSync(`${repo}/src/components/licitacoes/ExportarPdf.tsx`, 'utf8')
assert.match(botao, /tipo === 'relatorio' \? '\/api\/licitacoes\/relatorio' : tipo === 'desempenho' \? '\/api\/licitacoes\/desempenho' : '\/api\/licitacoes\/exportar'/)
assert.match(botao, /fetch\(`\$\{rota\}\?formato=pdf&\$\{consulta\}`/)
console.log('rota: formato=pdf com limite de 1.000, filtros, ordem e situação das fontes; botão na tela')

console.log('OK — todos os testes passaram')
