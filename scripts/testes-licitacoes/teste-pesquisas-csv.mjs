// Teste das pesquisas salvas (2.051) e da exportação CSV (2.098).
// Uso: node teste-pesquisas-csv.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { carregarTs } from './apoio.mjs'

const repo = process.argv[2]
const ts = carregarTs(repo)
const O = await ts('src/lib/licitacaoOportunidades.ts')
const C = await ts('src/lib/licitacaoCsv.ts')
const agora = new Date('2026-12-13T20:00:00Z')

// ── Pesquisas salvas ────────────────────────────────────────────────────────
assert.equal(O.canonizarConsulta('busca=obra&abertas=1&pagina=4&ordem=prazo'), 'busca=obra&abertas=1')   // sem página e sem ordem padrão
assert.equal(O.canonizarConsulta('situacao=1&situacao=4&esfera=M&lixo=1'), 'situacao=1%2C4&esfera=M')
assert.equal(O.canonizarConsulta(''), 'todas=1')
let r = O.guardarPesquisa([], '  Pavimentação   Serrana ', 'busca=pavimentação&regiao=3303&pagina=2', agora)
assert.deepEqual(r.lista, [{ nome: 'Pavimentação Serrana', consulta: 'busca=pavimenta%C3%A7%C3%A3o&regiao=3303', criada: agora.toISOString() }])
let lista = r.lista
lista = O.guardarPesquisa(lista, 'Escolas', 'busca=escola', agora).lista
assert.deepEqual(lista.map(p => p.nome), ['Escolas', 'Pavimentação Serrana'])   // a mais nova no topo
lista = O.guardarPesquisa(lista, 'pavimentação serrana', 'busca=asfalto', agora).lista
assert.deepEqual(lista.map(p => [p.nome, p.consulta]), [['pavimentação serrana', 'busca=asfalto'], ['Escolas', 'busca=escola']])   // mesmo nome (sem caixa/acento) substitui
lista = O.guardarPesquisa(lista, 'Escolas do RJ', 'busca=escola', agora).lista
assert.deepEqual(lista.map(p => p.nome), ['Escolas do RJ', 'pavimentação serrana'])   // mesma consulta é renomeada
assert.deepEqual(O.guardarPesquisa(lista, '   ', 'busca=x', agora), { erro: 'Dê um nome à pesquisa.' })
assert.equal(O.guardarPesquisa([], 'x'.repeat(80), 'busca=x', agora).lista[0].nome.length, 60)
assert.deepEqual(O.removerPesquisa(lista, 'ESCOLAS DO RJ').map(p => p.nome), ['pavimentação serrana'])
console.log('guardar: nome limpo, no topo, mesmo nome substitui, mesma consulta renomeia, apagar sem diferença de caixa')

let cheia = []
for (let i = 0; i < O.MAX_PESQUISAS; i++) cheia = O.guardarPesquisa(cheia, `P${i}`, `busca=t${i}`, agora).lista
assert.equal(cheia.length, 20)
assert.match(O.guardarPesquisa(cheia, 'Nova', 'busca=nova', agora).erro, /Limite de 20/)
assert.equal(O.guardarPesquisa(cheia, 'P3', 'busca=outra', agora).lista.length, 20)   // substituir no limite pode
const longa = 'busca=' + Array.from({ length: 50 }, (_, i) => 'termo comprido número ' + i).join(',')
let grande = [], erro = null
for (let i = 0; i < 20 && !erro; i++) { const g = O.guardarPesquisa(grande, `G${i}`, longa + i, agora); if (g.erro) erro = g.erro; else grande = g.lista }
assert.match(erro, /limite de espaço/)
assert.ok(new TextEncoder().encode(JSON.stringify({ lista: grande })).length <= 15000)
console.log('limites: 20 pesquisas e espaço da preferência (16 KB) com folga')

assert.deepEqual(O.lerPesquisas(null), [])
assert.deepEqual(O.lerPesquisas({ lista: 'x' }), [])
assert.deepEqual(O.lerPesquisas({ lista: [{ nome: 'A', consulta: 'busca=a&pagina=3' }, { nome: 'a', consulta: 'busca=b' }, { nome: '', consulta: 'x' }, { nome: 5 }, null,
  { nome: 'B', consulta: 'fonte=Inexistente', criada: '2026-12-01' }] }),
  [{ nome: 'A', consulta: 'busca=a', criada: '' }, { nome: 'B', consulta: 'todas=1', criada: '2026-12-01' }])
console.log('leitura: itens malformados e nomes repetidos ignorados, consultas revalidadas')

// ── CSV ─────────────────────────────────────────────────────────────────────
assert.deepEqual(['=1+1', '+55 21', '-10', '@soma', '\tx', 'normal', ''].map(C.celulaCsv), ["'=1+1", "'+55 21", "'-10", "'@soma", "'\tx", 'normal', ''])
assert.equal(C.celulaCsv('a;b'), '"a;b"')
assert.equal(C.celulaCsv('diz "olá"'), '"diz ""olá"""')
assert.equal(C.celulaCsv('linha 1\r\nlinha 2'), '"linha 1\nlinha 2"')
assert.equal(C.celulaCsv('=HYPERLINK("x";"y")'), `"'=HYPERLINK(""x"";""y"")"`)
assert.deepEqual([C.valorCsv('1234567.5'), C.valorCsv(0), C.valorCsv(null), C.valorCsv('abc')], ['1234567,50', '0,00', '', ''])
assert.deepEqual([C.dataCsv('2026-12-14T02:30:00Z'), C.dataCsv('2026-12-14T11:00:00+00:00'), C.dataCsv(null), C.dataCsv('lixo')], ['13/12/2026 23:30', '14/12/2026 08:00', '', ''])
console.log('células: fórmula neutralizada, aspas e separador, quebra de linha, vírgula decimal, datas de Brasília')

const csv = C.gerarCsv([
  { chave: '123-1-000004/2026', fontes: ['PNCP', 'Compras.gov.br'], objeto: 'Reforma; pintura', orgao: '=Prefeitura', orgao_cnpj: '00394494011170', municipio_unidade: null,
    ente_informante: 'NITERÓI', modalidade: 'Pregão - Eletrônico', situacao: 'Divulgada no PNCP', valor_estimado: 150000, publicada_em: '2026-12-01T13:00:00Z',
    abertura_em: null, encerramento_em: '2026-12-16T11:00:00Z', processo: null, numero_compra: '90012/2026', plataforma: null, link: 'https://pncp.gov.br/x' },
], 'https://tyron.example')
assert.ok(csv.startsWith('\uFEFFObjeto;Órgão;'))
const linhas = csv.slice(1).split('\r\n')
assert.deepEqual([linhas.length, linhas.at(-1)], [3, ''])
assert.equal(linhas[1], `"Reforma; pintura";'=Prefeitura;00394494011170;NITERÓI;Pregão - Eletrônico;Divulgada no PNCP;150000,00;01/12/2026 10:00;;16/12/2026 08:00;PNCP, Compras.gov.br;;90012/2026;;https://pncp.gov.br/x;https://tyron.example/admin/licitacao/monitoramento/oportunidade?chave=123-1-000004%2F2026;123-1-000004/2026`)
assert.equal(linhas[0].split(';').length, linhas[1].replace('"Reforma; pintura"', 'x').split(';').length)
assert.equal(C.nomeArquivoCsv('2026-12-13'), 'oportunidades-2026-12-13.csv')
console.log('arquivo: BOM, cabeçalho em português, ponto e vírgula, CRLF, página da Central com endereço completo')

// A rota pede ao banco exatamente as colunas que a ordem usa (o PostgREST só ordena por coluna lida).
for (const o of Object.values(O.ORDENS)) assert.ok(C.COLUNAS_CSV.split(',').includes(o.coluna), o.coluna)
console.log('a exportação lê toda coluna usada na ordem da tela')
console.log('OK — todos os testes passaram')
