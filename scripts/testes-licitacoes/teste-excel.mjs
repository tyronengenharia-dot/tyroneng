// Teste do 2.099 (Excel da lista de Oportunidades): gerador .xlsx e planilha da Central, lidos de volta
// por um leitor independente (openpyxl, Python) para conferir tipos, formatos, links, filtro e congelamento.
// Uso: node teste-excel.mjs C:/Projetos/TyronGestão [arquivo.xlsx para só conferir com o openpyxl]
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { carregarTs } from './apoio.mjs'

const repo = process.argv[2]
const ts = carregarTs(repo)
const X = await ts('src/lib/xlsx.ts')
const E = await ts('src/lib/licitacaoExcel.ts')
const { unzipSync, strFromU8 } = createRequire(`${repo}/package.json`)('fflate')
const pasta = mkdtempSync(join(tmpdir(), 'excel-'))

const LER = `
import json, sys, datetime, openpyxl
wb = openpyxl.load_workbook(sys.argv[1])
def v(c):
    x = c.value
    if isinstance(x, datetime.datetime): return {'data': x.isoformat()}
    return x
out = {}
for ws in wb.worksheets:
    out[ws.title] = {
        'linhas': [[v(c) for c in r] for r in ws.iter_rows()],
        'tipos': [[c.data_type for c in r] for r in ws.iter_rows()],
        'formatos': [[c.number_format for c in r] for r in ws.iter_rows(min_row=2, max_row=2)],
        'links': {c.coordinate: c.hyperlink.target for r in ws.iter_rows() for c in r if c.hyperlink},
        'negrito': [c.font.b for c in ws[1]],
        'congelado': ws.freeze_panes, 'filtro': ws.auto_filter.ref,
        'larguras': [ws.column_dimensions[openpyxl.utils.get_column_letter(i + 1)].width for i in range(ws.max_column)],
    }
print(json.dumps(out, ensure_ascii=False))
`
writeFileSync(join(pasta, 'ler.py'), LER)
const ler = arquivo => JSON.parse(execFileSync('python', ['-X', 'utf8', join(pasta, 'ler.py'), arquivo], { encoding: 'utf8', maxBuffer: 1e8 }))

// Só conferir um arquivo baixado da Central (conferência com dados reais).
if (process.argv[3]) {
  const lido = ler(process.argv[3])
  const op = lido.Oportunidades
  console.log(JSON.stringify({ abas: Object.keys(lido), cabecalho: op.linhas[0], linhas: op.linhas.length - 1,
    tiposDaSegunda: op.tipos[1], formatosDaSegunda: op.formatos[0], segunda: op.linhas[1], links: Object.keys(op.links).length,
    formulas: op.tipos.flat().filter(t => t === 'f').length, congelado: op.congelado, filtro: op.filtro, filtros: lido.Filtros.linhas }, null, 1))
  process.exit(0)
}

// ── Gerador ─────────────────────────────────────────────────────────────────
assert.deepEqual([0, 25, 26, 51, 701, 702].map(X.letraColuna), ['A', 'Z', 'AA', 'AZ', 'ZZ', 'AAA'])
assert.equal(X.xmlSeguro('a\u0001b <c> & "d"\u000B'), 'ab &lt;c&gt; &amp; &quot;d&quot;')
assert.equal(X.xmlSeguro('x\uD800y'), 'xy', 'meio par substituto removido')
assert.equal(X.serialExcel(new Date('1970-01-01T03:00:00Z')), 25569, '01/01/1970 00:00 de Brasília')
assert.equal(X.serialExcel(new Date('2026-12-15T12:00:00Z')), 46371.375, '15/12/2026 09:00 de Brasília')
assert.equal(X.serialExcel(new Date('x')), null)
console.log('gerador: colunas A…AAA, XML sem controles e escapado, data de Brasília como série do Excel')

// ── Planilha da Central ─────────────────────────────────────────────────────
const linha = (chave, extra = {}) => ({ chave, fontes: ['PNCP', 'TCE-RJ'], objeto: 'Reforma da escola ' + chave, orgao: 'Prefeitura de Maricá',
  orgao_cnpj: '29.131.075/0001-93', municipio_unidade: null, ente_informante: 'Maricá', modalidade: 'Concorrência', situacao: 'Divulgada no PNCP',
  valor_estimado: '1234567.8', publicada_em: '2026-12-10T13:00:00+00:00', abertura_em: '2026-12-11T11:00:00+00:00',
  encerramento_em: '2027-01-04T13:00:00+00:00', processo: '123/2026', numero_compra: '45', plataforma: 'BLL', link: 'https://pncp.gov.br/app/editais/1', ...extra })
const linhas = [
  linha('A-1'),
  linha('A-2', { objeto: '=HYPERLINK("http://mal.example","clique")', valor_estimado: null, encerramento_em: null, link: 'javascript:alert(1)', orgao: '@SOMA(1)\u0007' }),
  linha('A-3', { objeto: 'x'.repeat(40000), valor_estimado: 0, fontes: null, orgao_cnpj: '-1+2' }),
]
const contexto = { filtro: { abertas: true, termos: ['obras', 'reforma'], ufs: ['RJ'] }, ordem: 'prazo', colunas: ['prazo', 'valor', 'orgao'],
  origem: 'https://tyronengenharia.com', enderecoPesquisa: '/admin/licitacao/monitoramento?busca=obras%2Creforma&abertas=1', total: 12000,
  agora: new Date('2026-12-16T13:05:00Z') }
const arquivo = E.gerarExcelOportunidades(linhas, contexto)
assert.deepEqual([...arquivo.slice(0, 2)], [0x50, 0x4b], 'é um zip')
const partes = unzipSync(arquivo)
assert.deepEqual(Object.keys(partes).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml',
  'xl/worksheets/_rels/sheet1.xml.rels', 'xl/worksheets/_rels/sheet2.xml.rels', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml'])
const folha = strFromU8(partes['xl/worksheets/sheet1.xml'])
assert.ok(!/<f>|<f /.test(folha), 'nenhuma fórmula')
assert.ok(!folha.includes('\u0007'))
assert.ok(!strFromU8(partes['xl/worksheets/_rels/sheet1.xml.rels']).includes('javascript:'), 'endereço que não é http não vira link')
writeFileSync(join(pasta, 'teste.xlsx'), arquivo)
const lido = ler(join(pasta, 'teste.xlsx'))
assert.deepEqual(Object.keys(lido), ['Oportunidades', 'Filtros'])
const op = lido.Oportunidades
assert.deepEqual(op.linhas[0], ['Objeto', 'Órgão', 'CNPJ do órgão', 'Valor estimado (R$)', 'Fim do prazo de propostas', 'Edital na fonte', 'Página na Central', 'Chave'],
  'colunas escolhidas na ordem da tabela, objeto e links sempre')
assert.deepEqual(op.linhas[1], ['Reforma da escola A-1', 'Prefeitura de Maricá', '29.131.075/0001-93', 1234567.8, { data: '2027-01-04T10:00:00' },
  'Abrir na fonte', 'Abrir na Central', 'A-1'])
assert.deepEqual(op.tipos[1], ['s', 's', 's', 'n', 'd', 's', 's', 's'], 'texto, número e data de verdade')
assert.deepEqual(op.formatos[0].slice(3, 5), ['"R$" #,##0.00', 'dd/mm/yyyy hh:mm'])
assert.deepEqual(op.links, { F2: 'https://pncp.gov.br/app/editais/1', G2: 'https://tyronengenharia.com/admin/licitacao/monitoramento/oportunidade?chave=A-1',
  F4: 'https://pncp.gov.br/app/editais/1', G3: 'https://tyronengenharia.com/admin/licitacao/monitoramento/oportunidade?chave=A-2',
  G4: 'https://tyronengenharia.com/admin/licitacao/monitoramento/oportunidade?chave=A-3' })
assert.equal(op.linhas[2][0], '=HYPERLINK("http://mal.example","clique")'); assert.equal(op.tipos[2][0], 's', 'texto que parece fórmula continua texto')
assert.equal(op.linhas[2][1], '@SOMA(1)', 'controle removido, texto mantido')
assert.deepEqual([op.linhas[2][3], op.linhas[2][4], op.linhas[2][5]], [null, null, 'javascript:alert(1)'], 'sem valor e sem prazo: vazios; endereço inválido como texto, sem link')
assert.equal(op.linhas[3][0].length, 32767); assert.ok(op.linhas[3][0].endsWith('…'), 'texto acima do limite do Excel cortado')
assert.equal(op.linhas[3][3], 0); assert.equal(op.linhas[3][2], '-1+2')
assert.ok(op.negrito.every(Boolean)); assert.equal(op.congelado, 'A2'); assert.equal(op.filtro, 'A1:H4')
assert.equal(op.larguras[0], 60)
const fi = lido.Filtros
assert.equal(fi.congelado, null); assert.equal(fi.filtro, null)
assert.deepEqual(fi.linhas.slice(1, 6), [['Exportado em', '16/12/2026 10:05'], ['Ordem', 'Prazo mais próximo'], ['Linhas exportadas', '3'],
  ['Total na pesquisa', '12000'], ['Observação', 'Só as primeiras 3, na ordem da tela.']])
assert.ok(fi.linhas.some(l => l[0] === 'Filtros'), JSON.stringify(fi.linhas))
assert.equal(fi.links[`B${fi.linhas.length}`], 'https://tyronengenharia.com/admin/licitacao/monitoramento?busca=obras%2Creforma&abertas=1')
console.log('planilha: colunas escolhidas na ordem da tabela; valor em reais e prazo como data de Brasília; links só http(s); texto que parece fórmula fica texto; aba Filtros com pesquisa, ordem e corte')

// Padrão (sem escolha) e nenhuma linha.
const vazio = ler((writeFileSync(join(pasta, 'v.xlsx'), E.gerarExcelOportunidades([], { ...contexto, colunas: ['orgao', 'municipio', 'valor', 'prazo', 'fontes'], total: 0, filtro: {} })), join(pasta, 'v.xlsx')))
assert.deepEqual(vazio.Oportunidades.linhas, [['Objeto', 'Órgão', 'CNPJ do órgão', 'Município da unidade', 'Valor estimado (R$)', 'Fim do prazo de propostas', 'Fontes',
  'Edital na fonte', 'Página na Central', 'Chave']])
assert.ok(vazio.Filtros.linhas.some(l => l[1] === 'Nenhum: todas as oportunidades'))
console.log('colunas padrão da tabela e lista vazia abrem normalmente')

// A rota e o botão.
const rota = readFileSync(`${repo}/src/app/api/licitacoes/exportar/route.ts`, 'utf8')
assert.match(rota, /formato === 'xlsx'/); assert.match(rota, /spreadsheetml\.sheet/)
assert.match(rota, /\['admin', 'gestor'\]\.includes\(perfil\.role\)/, 'só a gestão, como o CSV')
assert.match(readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/page.tsx`, 'utf8'), /href=\{`\/api\/licitacoes\/exportar\?formato=xlsx&\$\{semPagina\}`\}/)
console.log('rota: mesma consulta e acesso do CSV; botão Excel com a pesquisa da tela')
console.log('OK — todos os testes passaram')
