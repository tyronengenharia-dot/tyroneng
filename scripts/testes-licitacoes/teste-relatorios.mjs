// Teste do 2.101 (relatórios por período, cidade, órgão e categoria): opções da URL, rótulos, link de cada
// linha para Oportunidades, totais, CSV, Excel (lido de volta pelo openpyxl), PDF (desenhado pelo jsPDF e
// lido de volta) e as ligações de tela, rota e menu.
// Uso: node teste-relatorios.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { carregarTs } from './apoio.mjs'

const repo = process.argv[2]
const ts = carregarTs(repo)
const R = await ts('src/lib/licitacaoRelatorios.ts')
const P = await ts('src/lib/licitacaoPdf.ts')
const F = await ts('src/lib/licitacaoFiltros.ts')
const pasta = mkdtempSync(join(tmpdir(), 'relatorios-'))

// ── Opções e links ──────────────────────────────────────────────────────────
assert.deepEqual(R.lerOpcoesRelatorio({}), { agrupar: 'periodo', escala: 'mes' })
assert.deepEqual(R.lerOpcoesRelatorio(new URLSearchParams('agrupar=orgao&escala=ano')), { agrupar: 'orgao', escala: 'ano' })
assert.deepEqual(R.lerOpcoesRelatorio({ agrupar: ['cidade', 'x'], escala: 'hora' }), { agrupar: 'cidade', escala: 'mes' })
assert.deepEqual(R.lerOpcoesRelatorio({ agrupar: 'constructor' }), { agrupar: 'periodo', escala: 'mes' }, 'nome herdado de objeto não vale')
assert.equal(R.linkRelatorio({}, { agrupar: 'periodo', escala: 'mes' }), '/admin/licitacao/monitoramento/relatorios')
assert.equal(R.linkRelatorio({ abertas: true }, { agrupar: 'cidade', escala: 'ano' }), '/admin/licitacao/monitoramento/relatorios?abertas=1&agrupar=cidade')
assert.equal(R.linkRelatorio({}, { agrupar: 'periodo', escala: 'semana' }), '/admin/licitacao/monitoramento/relatorios?escala=semana')
const ida = R.paramsRelatorio({ termos: ['reforma'], abertas: true }, { agrupar: 'categoria', escala: 'mes' })
assert.deepEqual(F.lerFiltro(ida), { termos: ['reforma'], abertas: true }, 'agrupar e escala não viram filtro')
assert.deepEqual(R.termosDoRelatorio({}), F.TERMOS_ENGENHARIA)
assert.deepEqual(R.termosDoRelatorio({ termos: ['ponte'] }), ['ponte'])
console.log('opções: padrão mês por publicação, valores inválidos ignorados, ida e volta pela URL sem misturar com o filtro')

assert.equal(R.nomePeriodo('mes', '2026-12-01', '2026-12-31', 'x'), 'dezembro de 2026')
assert.equal(R.nomePeriodo('ano', '2026-01-01', '2026-12-31', 'x'), '2026')
assert.equal(R.nomePeriodo('dia', '2026-12-16', '2026-12-16', 'x'), '16/12/2026')
assert.equal(R.nomePeriodo('semana', '2026-11-30', '2026-12-06', 'x'), '30/11 a 06/12/2026')
assert.equal(R.nomePeriodo('semana', '2026-12-28', '2027-01-03', 'x'), '28/12/2026 a 03/01/2027')
assert.equal(R.nomePeriodo('mes', null, null, 'Sem data de publicação'), 'Sem data de publicação')

const de = { grupo: '2026-12-01', rotulo: '', de: '2026-12-01', ate: '2026-12-31' }
assert.deepEqual(R.recorteDaLinha({ abertas: true }, 'periodo', de), { abertas: true, publicadaDe: '2026-12-01', publicadaAte: '2026-12-31' })
assert.deepEqual(R.recorteDaLinha({ publicadaDe: '2026-12-10' }, 'periodo', de), { publicadaDe: '2026-12-10', publicadaAte: '2026-12-31' }, 'intersecção com o filtro')
assert.deepEqual(R.recorteDaLinha({ publicadaAte: '2026-12-05' }, 'periodo', de), { publicadaDe: '2026-12-01', publicadaAte: '2026-12-05' })
assert.equal(R.recorteDaLinha({}, 'periodo', { grupo: '', rotulo: 'Sem data', de: null, ate: null }), null)
assert.deepEqual(R.recorteDaLinha({}, 'cidade', { grupo: 'NITERÓI', rotulo: 'NITERÓI', de: null, ate: null }), { localidade: 'NITERÓI' })
assert.equal(R.recorteDaLinha({}, 'cidade', { grupo: '', rotulo: 'Cidade não informada', de: null, ate: null }), null)
assert.deepEqual(R.recorteDaLinha({}, 'orgao', { grupo: '11111111000111', rotulo: 'PREFEITURA A', de: null, ate: null }), { orgaos: ['11111111000111'] })
assert.deepEqual(R.recorteDaLinha({}, 'orgao', { grupo: 'FUNDO C', rotulo: 'Fundo C', de: null, ate: null }), { orgaos: ['Fundo C'] })
assert.deepEqual(R.recorteDaLinha({ termos: ['obras', 'ponte'] }, 'categoria', { grupo: 'termo:ponte', rotulo: 'ponte', de: null, ate: null }), { termos: ['ponte'] })
assert.equal(R.recorteDaLinha({}, 'categoria', { grupo: 'nenhum', rotulo: 'Nenhum dos termos', de: null, ate: null }), null)
console.log('rótulos de período e recorte de cada linha (intersecção de datas, CNPJ ou nome, termo); sem recorte possível fica sem link')

// ── Montagem ────────────────────────────────────────────────────────────────
const banco = [
  { grupo: 'total', rotulo: 'Total', quantidade: '4', abertas: '3', sem_valor: '1', valor: '1350.50', de: '2025-06-10', ate: '2026-12-08' },
  { grupo: 'MARICÁ', rotulo: 'MARICÁ', quantidade: '2', abertas: '1', sem_valor: '1', valor: '1000.50', de: null, ate: null },
  { grupo: 'NITERÓI', rotulo: 'NITERÓI', quantidade: 1, abertas: 1, sem_valor: 0, valor: 300, de: null, ate: null },
  { grupo: '', rotulo: 'Cidade não informada', quantidade: 1, abertas: 1, sem_valor: 0, valor: 50, de: null, ate: null },
]
const o = { agrupar: 'cidade', escala: 'mes' }
const r = R.montarRelatorio(banco, { abertas: true }, o)
assert.deepEqual(r.total, { grupo: 'total', rotulo: 'Total', quantidade: 4, abertas: 3, semValor: 1, valor: 1350.5, media: 450.1666666666667, parte: 1,
  link: '/admin/licitacao/monitoramento?abertas=1' })
assert.deepEqual(r.linhas.map(l => [l.rotulo, l.quantidade, l.media, l.parte, l.link]), [
  ['MARICÁ', 2, 1000.5, 0.5, '/admin/licitacao/monitoramento?localidade=MARIC%C3%81&abertas=1'],
  ['NITERÓI', 1, 300, 0.25, '/admin/licitacao/monitoramento?localidade=NITER%C3%93I&abertas=1'],
  ['Cidade não informada', 1, 50, 0.25, null],
])
const so = R.montarRelatorio([{ grupo: 'total', rotulo: 'Total', quantidade: 1, abertas: 0, sem_valor: 1, valor: 0, de: null, ate: null },
  { grupo: 'X', rotulo: 'X', quantidade: 1, abertas: 0, sem_valor: 1, valor: 0, de: null, ate: null }], {}, o)
assert.equal(so.linhas[0].media, null, 'sem nenhum valor, sem média')
const vazio = R.montarRelatorio([], {}, o)
assert.deepEqual([vazio.total.quantidade, vazio.total.parte, vazio.linhas.length], [0, 0, 0])
const per = R.montarRelatorio([{ grupo: 'total', rotulo: 'Total', quantidade: 1, abertas: 1, sem_valor: 0, valor: 10, de: '2026-12-02', ate: '2026-12-02' },
  { grupo: '2026-12-01', rotulo: '2026-12-01', quantidade: 1, abertas: 1, sem_valor: 0, valor: 10, de: '2026-12-01', ate: '2026-12-31' }], {}, { agrupar: 'periodo', escala: 'mes' })
assert.equal(per.linhas[0].rotulo, 'dezembro de 2026')
assert.equal(per.linhas[0].link, '/admin/licitacao/monitoramento?publicadaDe=2026-12-01&publicadaAte=2026-12-31')
console.log('montagem: números do banco (texto ou número), média só com valor, parte do total, links, rótulo do período')

assert.equal(R.tituloRelatorio({ agrupar: 'periodo', escala: 'semana' }), 'Oportunidades por semana de publicação')
assert.equal(R.tituloRelatorio({ agrupar: 'orgao', escala: 'mes' }), 'Oportunidades por órgão')
assert.match(R.notasRelatorio({ agrupar: 'categoria', escala: 'mes' }, {}).join(' '), /termos de engenharia.*conta em cada um/)
assert.match(R.notasRelatorio({ agrupar: 'categoria', escala: 'mes' }, { termos: ['x'] }).join(' '), /os termos da pesquisa/)
assert.equal(R.nomeArquivoRelatorio({ agrupar: 'periodo', escala: 'semana' }, '2026-12-16', 'csv'), 'relatorio-oportunidades-por-semana-2026-12-16.csv')
assert.equal(R.nomeArquivoRelatorio({ agrupar: 'orgao', escala: 'mes' }, '2026-12-16', 'xlsx'), 'relatorio-oportunidades-por-orgao-2026-12-16.xlsx')

// ── CSV ─────────────────────────────────────────────────────────────────────
const comFormula = R.montarRelatorio([...banco, { grupo: '=HYPERLINK("x")', rotulo: '=HYPERLINK("x");a', quantidade: 1, abertas: 0, sem_valor: 0, valor: 1, de: null, ate: null }], {}, o)
const csv = R.gerarCsvRelatorio(comFormula, o, 'https://exemplo.test')
const linhasCsv = csv.slice(1).trimEnd().split('\r\n')
assert.ok(csv.startsWith('\uFEFF'))
assert.equal(linhasCsv[0], 'Cidade;Oportunidades;Abertas;Valor estimado (R$);Valor médio (R$);Sem valor;Parte do total;Página na Central')
assert.equal(linhasCsv[1], 'MARICÁ;2;1;1000,50;1000,50;1;50,0%;https://exemplo.test/admin/licitacao/monitoramento?localidade=MARIC%C3%81')
assert.equal(linhasCsv[4], `"'=HYPERLINK(""x"");a";1;0;1,00;1,00;0;25,0%;https://exemplo.test/admin/licitacao/monitoramento?localidade=%3DHYPERLINK%28%22x%22%29`)
assert.equal(linhasCsv.at(-1), 'Total;4;3;1350,50;450,17;1;100,0%;https://exemplo.test/admin/licitacao/monitoramento?todas=1', 'sem filtro, Oportunidades sem a pesquisa padrão')
console.log('CSV: ";" e vírgula decimal, BOM, total no fim, link de cada linha, fórmula neutralizada')

// ── Excel ───────────────────────────────────────────────────────────────────
const xlsx = R.gerarExcelRelatorio(r, { filtro: { abertas: true }, opcoes: o, origem: 'https://exemplo.test', agora: new Date('2026-12-16T13:05:00Z') })
writeFileSync(join(pasta, 'r.xlsx'), xlsx)
writeFileSync(join(pasta, 'ler.py'), `
import json, sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1])
print(json.dumps({ws.title: {'linhas': [[c.value for c in r] for r in ws.iter_rows()], 'tipos': [[c.data_type for c in r] for r in ws.iter_rows()],
  'formatos': [c.number_format for c in ws[2]], 'links': {c.coordinate: c.hyperlink.target for r in ws.iter_rows() for c in r if c.hyperlink},
  'congelado': ws.freeze_panes, 'filtro': ws.auto_filter.ref} for ws in wb.worksheets}, ensure_ascii=False))`)
const lido = JSON.parse(execFileSync('python', ['-X', 'utf8', join(pasta, 'ler.py'), join(pasta, 'r.xlsx')], { encoding: 'utf8' }))
const rel = lido['Relatório']
assert.deepEqual(rel.linhas[0], ['Cidade', 'Oportunidades', 'Abertas', 'Valor estimado (R$)', 'Valor médio (R$)', 'Sem valor', 'Parte do total (%)', 'Página na Central'])
assert.deepEqual(rel.linhas[1], ['MARICÁ', 2, 1, 1000.5, 1000.5, 1, 50, 'Abrir na Central'])
assert.deepEqual(rel.linhas[3], ['Cidade não informada', 1, 1, 50, 50, 1 - 1, 25, null])
assert.deepEqual(rel.linhas[4].slice(0, 7), ['Total', 4, 3, 1350.5, 450.1666666666667, 1, 100])
assert.deepEqual(rel.tipos[1].slice(1, 7), ['n', 'n', 'n', 'n', 'n', 'n'])
assert.equal(rel.formatos[3], '"R$" #,##0.00')
assert.equal(rel.links.H2, 'https://exemplo.test/admin/licitacao/monitoramento?localidade=MARIC%C3%81&abertas=1')
assert.equal(rel.links.H4, undefined)
assert.equal(rel.congelado, 'A2')
assert.equal(rel.filtro, 'A1:H5')
const fil = lido.Filtros.linhas
assert.deepEqual(fil.slice(0, 4), [['Item', 'Valor'], ['Relatório', 'Oportunidades por cidade'], ['Exportado em', '16/12/2026 10:05'], ['Filtros', 'Prazo aberto']])
assert.deepEqual(fil.at(-1), ['Relatório na Central', 'Abrir o mesmo relatório'])
assert.equal(lido.Filtros.links[`B${fil.length}`], 'https://exemplo.test/admin/licitacao/monitoramento/relatorios?abertas=1&agrupar=cidade')
console.log('Excel: números e moeda tipados, total no fim, links, cabeçalho fixo com filtro, aba Filtros com o mesmo relatório')

// ── PDF ─────────────────────────────────────────────────────────────────────
function lerPdf(bytes) {
  const bruto = Buffer.from(bytes).toString('latin1')
  const s = bruto.replace(/\/Filter \/FlateDecode([^]*?)stream\r?\n([^]*?)\r?\nendstream/g, (t, dic, dados) => {
    try { return `${dic}stream\n${inflateSync(Buffer.from(dados, 'latin1')).toString('latin1')}\nendstream` } catch { return t }
  })
  return {
    paginas: Number(s.match(/\/Type \/Pages[\s\S]*?\/Count (\d+)/)?.[1] ?? 0),
    textos: [...s.matchAll(/\(((?:[^()\\]|\\.)*)\) Tj/g)].map(m => m[1].replace(/\\(\d{3})/g, (_, c) => String.fromCharCode(parseInt(c, 8))).replace(/\\(.)/g, '$1')),
    links: [...s.matchAll(/\/URI \(((?:[^()\\]|\\.)*)\)/g)].map(m => m[1].replace(/\\(.)/g, '$1')),
  }
}
const muitos = R.montarRelatorio([{ grupo: 'total', rotulo: 'Total', quantidade: 200, abertas: 100, sem_valor: 20, valor: 9e6, de: null, ate: null },
  ...Array.from({ length: 200 }, (_, i) => ({ grupo: String(i).padStart(14, '0'), rotulo: `ÓRGÃO “${i}” – SECRETARIA`, quantidade: 1, abertas: i % 2, sem_valor: 0, valor: 45000, de: null, ate: null }))],
  {}, { agrupar: 'orgao', escala: 'mes' })
const dadosPdf = { titulo: 'Oportunidades por órgão', filtros: [], notas: R.notasRelatorio({ agrupar: 'orgao', escala: 'mes' }, {}), coluna: 'Órgão',
  relatorio: muitos, geradoEm: '2026-12-16T13:05:00Z', origem: 'https://exemplo.test', endereco: '/admin/licitacao/monitoramento/relatorios?agrupar=orgao' }
const corpo = P.corpoRelatorioPdf(dadosPdf)
assert.deepEqual(corpo[0], ['ÓRGÃO "0" - SECRETARIA', '1', '0', 'R$ 45.000,00', 'R$ 45.000,00', '0', '0,5%'])
assert.deepEqual(corpo.at(-1), ['Total', '200', '100', 'R$ 9.000.000,00', 'R$ 50.000,00', '20', '100%'])
const doc = await P.gerarPdfRelatorio(dadosPdf, null)
const pdf = lerPdf(new Uint8Array(doc.output('arraybuffer')))
assert.ok(pdf.paginas >= 4, `várias páginas (${pdf.paginas})`)
assert.deepEqual(pdf.textos.filter(t => t.startsWith('Página ')), Array.from({ length: pdf.paginas }, (_, i) => `Página ${i + 1} de ${pdf.paginas}`))
assert.equal(pdf.textos.filter(t => t === 'Relatório de oportunidades').length, pdf.paginas)
for (const t of ['Oportunidades por órgão', 'FILTROS', 'Nenhum: todas as oportunidades', 'OBSERVAÇÕES', 'Abrir o mesmo relatório na Central', 'ÓRGÃO "199" - SECRETARIA', 'Total', 'R$ 9.000.000,00']) {
  assert.ok(pdf.textos.includes(t), `texto "${t}" no PDF`)
}
assert.equal(pdf.links.length, 202, '200 órgãos, o total e o relatório')
console.log(`PDF: ${pdf.paginas} páginas para 200 linhas, cabeçalho e "Página X de Y" em todas, total no fim, 202 links, texto seguro para a fonte`)

// ── Tela, rota e menu ───────────────────────────────────────────────────────
const tela = readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/relatorios/page.tsx`, 'utf8')
assert.match(tela, /db\.rpc\('licitacao_relatorio'/)
assert.match(tela, /falta a migração 0074 no banco/)
assert.match(tela, /<ExportarPdf tipo="relatorio"/)
assert.match(tela, /<tfoot>/)
const rota = readFileSync(`${repo}/src/app/api/licitacoes/relatorio/route.ts`, 'utf8')
assert.match(rota, /\['admin', 'gestor'\]\.includes\(perfil\.role\)/)
assert.match(rota, /p_termos: opcoes\.agrupar === 'categoria' \? termosDoRelatorio\(filtro\) : null/)
assert.match(readFileSync(`${repo}/src/components/licitacoes/ExportarPdf.tsx`, 'utf8'), /tipo === 'relatorio' \? '\/api\/licitacoes\/relatorio'/)
assert.match(readFileSync(`${repo}/src/components/licitacoes/CentralNav.tsx`, 'utf8'), /nome: 'Relatórios', href: `\$\{BASE\}\/monitoramento\/relatorios`/)
assert.match(readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/page.tsx`, 'utf8'), /linkComFiltro\('\/admin\/licitacao\/monitoramento\/relatorios', filtro\)/)
assert.match(readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/dashboard/page.tsx`, 'utf8'), /linkComFiltro\('\/admin\/licitacao\/monitoramento\/relatorios', filtro\)/)
console.log('tela (aviso sem a 0074, total no rodapé, PDF), rota só da gestão, menu e links de Oportunidades e Indicadores')

console.log('OK — todos os testes passaram')
