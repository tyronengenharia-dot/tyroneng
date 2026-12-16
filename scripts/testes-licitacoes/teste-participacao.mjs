// Teste do 2.102 (relatório de participação, vitórias, perdas e desempenho de Minhas licitações): período,
// turma pelo cadastro em Brasília, alcance no funil igual ao Painel, taxa de sucesso, valores, custos,
// desconto, tempo até o resultado, tabelas por mês, órgão e modalidade, perdas com motivo, Excel (lido pelo
// openpyxl), PDF (jsPDF, lido de volta) e as ligações de tela, rota, abas e botão.
// Uso: node teste-participacao.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { carregarTs } from './apoio.mjs'

const repo = process.argv[2]
const ts = carregarTs(repo)
const D = await ts('src/lib/licitacaoDesempenho.ts')
const Fu = await ts('src/lib/licitacaoFunil.ts')
const P = await ts('src/lib/licitacaoPdf.ts')
const pasta = mkdtempSync(join(tmpdir(), 'desempenho-'))
const HOJE = '2026-12-16'

// ── Período ─────────────────────────────────────────────────────────────────
assert.deepEqual(D.lerPeriodo(undefined, HOJE), { periodo: '12m', de: '2025-12-17', ate: HOJE, rotulo: 'Últimos 12 meses' })
assert.deepEqual(D.lerPeriodo('2025', HOJE), { periodo: '2025', de: '2025-01-01', ate: '2025-12-31', rotulo: 'Ano de 2025' })
assert.deepEqual(D.lerPeriodo(['2026'], HOJE), { periodo: '2026', de: '2026-01-01', ate: HOJE, rotulo: 'Ano de 2026' })
assert.equal(D.lerPeriodo('2027', HOJE).periodo, '12m', 'ano futuro não vale')
assert.equal(D.lerPeriodo('1999', HOJE).periodo, '12m')
assert.equal(D.lerPeriodo('x', HOJE).periodo, '12m')
assert.deepEqual(D.lerPeriodo('tudo', HOJE), { periodo: 'tudo', de: null, ate: HOJE, rotulo: 'Desde o início' })
assert.equal(D.descreverPeriodo(D.lerPeriodo(undefined, HOJE)), 'Últimos 12 meses: licitações cadastradas de 17/12/2025 a 16/12/2026')
assert.equal(D.descreverPeriodo(D.lerPeriodo('tudo', HOJE)), 'Desde o início: licitações cadastradas até 16/12/2026')
assert.equal(D.diaDoCadastro('2026-12-01T02:00:00Z'), '2026-11-30', 'dia de Brasília')
assert.equal(D.linkDesempenho('12m'), '/admin/licitacao/monitoramento/relatorios/desempenho')
assert.equal(D.linkDesempenho('2025'), '/admin/licitacao/monitoramento/relatorios/desempenho?periodo=2025')
assert.equal(D.nomeArquivoDesempenho('12m', HOJE, 'xlsx'), 'relatorio-desempenho-ultimos-12-meses-2026-12-16.xlsx')
console.log('período: 12 meses até hoje (padrão), ano (o atual até hoje), desde o início; ano futuro ou inválido volta ao padrão; dia de Brasília')

// ── Dados ───────────────────────────────────────────────────────────────────
const lic = (id, o) => ({ id, titulo: `Licitação ${id}`, orgao: 'Prefeitura A', modalidade: 'Concorrência', valor_estimado: 1000, created_at: '2026-11-10T15:00:00Z', ...o })
const licitacoes = [
  lic('g1', { etapa: 'vencida', status: 'ganhou', valor_proposta: 900, valor_contratado: 900, resultado_em: '2026-12-10' }),
  lic('g2', { etapa: 'vencida', status: 'ganhou', orgao: ' prefeitura a ', valor_proposta: 800, valor_contratado: null, resultado_em: null, created_at: '2026-10-05T15:00:00Z' }),
  lic('p1', { etapa: 'perdida', status: 'perdeu', orgao: 'Tribunal B', modalidade: 'Pregão', valor_proposta: 950, resultado_em: '2026-11-20' }),
  lic('d1', { etapa: 'descartada', status: 'perdeu', orgao: null, modalidade: null }),
  lic('a1', { etapa: 'orcamento', status: 'preparacao', valor_estimado: null }),
  lic('n1', { etapa: 'nova', status: 'analise', created_at: '2026-12-01T02:00:00Z' }),   // 30/11 em Brasília
  lic('velha', { etapa: 'vencida', status: 'ganhou', created_at: '2025-06-01T15:00:00Z', valor_contratado: 5000 }),
  lic('sem0051', { etapa: null, status: 'enviada', created_at: '2026-12-15T15:00:00Z' }),
]
const movimentacoes = [
  { licitacao_id: 'g1', de: 'em_analise', para: 'orcamento', em: '2026-11-11T10:00:00Z' },
  { licitacao_id: 'g1', de: 'orcamento', para: 'proposta_enviada', em: '2026-11-20T10:00:00Z' },
  { licitacao_id: 'g1', de: 'proposta_enviada', para: 'vencida', em: '2026-12-10T10:00:00Z' },
  { licitacao_id: 'p1', de: 'proposta_enviada', para: 'perdida', motivo: '  Preço acima do vencedor  ', em: '2026-11-20T10:00:00Z' },
  { licitacao_id: 'd1', de: 'em_analise', para: 'orcamento', em: '2026-11-12T10:00:00Z' },
  { licitacao_id: 'd1', de: 'orcamento', para: 'descartada', motivo: 'Exige atestado que não temos', em: '2026-11-13T10:00:00Z' },
]
const custos = [
  { licitacao_id: 'g1', categoria: 'documentos', valor: '120.50', devolvida_em: null },
  { licitacao_id: 'p1', categoria: 'viagem', valor: 79.5, devolvida_em: null },
  { licitacao_id: 'g1', categoria: 'garantia', valor: 1000, devolvida_em: null },
  { licitacao_id: 'p1', categoria: 'garantia', valor: 500, devolvida_em: '2026-12-01' },
  { licitacao_id: 'velha', categoria: 'documentos', valor: 999, devolvida_em: null },   // fora da turma
]
const d = D.montarDesempenho(licitacoes, movimentacoes, custos, D.lerPeriodo(undefined, HOJE))
const r = d.resumo
assert.deepEqual([r.cadastradas, r.decidiuParticipar, r.enviadas, r.ganhas, r.perdidas, r.descartadas, r.emAndamento], [7, 6, 4, 2, 1, 1, 3])
assert.equal(r.decididas, 3)
assert.equal(r.taxaSucesso, 2 / 3)
assert.equal(r.taxaEnvio, 4 / 7)
assert.deepEqual([r.valorProposto, r.enviadasSemProposta, r.valorContratado, r.ganhasSemContrato], [2650, 1, 900, 1])
assert.deepEqual([r.custo, r.garantiasADevolver, r.custoPorVitoria], [200, 1000, 100])
assert.equal(r.diasAteResultado, 20, 'g1: 10/11 → 10/12 = 30 dias; p1: 10/11 → 20/11 = 10 dias')
assert.equal(r.comDiasAteResultado, 2)
const mil = x => Math.round(x * 1000) / 1000
assert.deepEqual([mil(r.descontoGanhas), r.nDescontoGanhas, mil(r.descontoPerdidas), r.nDescontoPerdidas], [0.15, 2, 0.05, 1], 'g1 10%, g2 20%; p1 5%')
console.log('resumo: turma do período (fora a de 2025), funil como o Painel, taxa 2/3 de decididas, valores, custo sem garantia, desconto e dias até o resultado')

// O alcance bate com o funil do Painel para a mesma turma.
const turma = licitacoes.filter(l => l.id !== 'velha')
const funil = Fu.montarFunil(turma, movimentacoes)
assert.deepEqual(funil.passos.map(p => p.quantidade), [r.cadastradas, r.decidiuParticipar, r.enviadas, r.ganhas])
assert.equal(funil.emAndamento, r.emAndamento)
console.log('mesmos números do funil do Painel (2.028) para a mesma turma')

const tab = id => d.tabelas.find(t => t.id === id)
assert.deepEqual(tab('meses').linhas, [
  ['dez/2026', 1, 1, 0, 0, 0, null, 0],
  ['nov/2026', 5, 2, 1, 1, 1, 0.5, 900],
  ['out/2026', 1, 1, 1, 0, 0, 1, 0],
  ['Total', 7, 4, 2, 1, 1, 2 / 3, 900],
])
assert.deepEqual(tab('orgaos').linhas, [
  ['Prefeitura A', 5, 3, 2, 0, 0, 1, 900],
  ['Tribunal B', 1, 1, 0, 1, 0, 0, 0],
  ['Órgão não informado', 1, 0, 0, 0, 1, null, 0],
  ['Total', 7, 4, 2, 1, 1, 2 / 3, 900],
])
assert.deepEqual(tab('modalidades').linhas.map(l => l.slice(0, 2)), [['Concorrência', 5], ['Pregão', 1], ['Modalidade não informada', 1], ['Total', 7]])
assert.deepEqual(tab('perdas').linhas, [
  [{ texto: 'Licitação p1', url: '/admin/licitacao/p1' }, 'Tribunal B', 'Perdida', '20/11/2026', 'Disputa', 950, 'Preço acima do vencedor'],
  [{ texto: 'Licitação d1', url: '/admin/licitacao/d1' }, null, 'Descartada', '13/11/2026', 'Preparação', null, 'Exige atestado que não temos'],
])
assert.equal(tab('licitacoes').linhas.length, 7)
assert.deepEqual(tab('licitacoes').linhas[0].slice(1, 4), ['Prefeitura A', '15/12/2026', 'Proposta enviada'])
console.log('tabelas: por mês do cadastro (mais recente primeiro, total no fim), por órgão (caixa e espaços juntos; sem órgão por último), por modalidade, perdas com motivo e onde parou, lista da turma')

const vazio = D.montarDesempenho([], [], [], D.lerPeriodo('2025', HOJE))
assert.deepEqual([vazio.resumo.cadastradas, vazio.resumo.taxaSucesso, vazio.resumo.custoPorVitoria, vazio.resumo.diasAteResultado], [0, null, null, null])
assert.ok(vazio.tabelas.every(t => t.linhas.length === 0))
const ind = D.indicadoresResumo(r)
assert.deepEqual(ind.map(i => i.rotulo), ['Cadastradas', 'Decidiu participar', 'Propostas enviadas', 'Ganhas', 'Taxa de sucesso', 'Valor proposto', 'Valor contratado',
  'Custo de participação', 'Do cadastro ao resultado', 'Desconto nas ganhas'])
assert.equal(ind[9].valor, '15%')
assert.equal(ind[9].explica, 'Proposta abaixo do estimado, média de 2 com os dois valores · nas perdidas: 5% (1)')
assert.equal(ind[4].valor, '66,7%')
assert.equal(ind[4].explica, '2 ganhas de 3 decididas (descartadas não entram)')
assert.match(ind[7].explica, /R\$\s100,00 por vitória · garantias a devolver: R\$\s1\.000,00/)
assert.equal(D.indicadoresResumo(vazio.resumo)[4].valor, '—')
console.log('sem licitações: zeros e "—", sem divisão por zero; indicadores com o denominador escrito')

// ── Excel ───────────────────────────────────────────────────────────────────
writeFileSync(join(pasta, 'd.xlsx'), D.gerarExcelDesempenho(d, 'https://exemplo.test', new Date('2026-12-16T13:05:00Z')))
writeFileSync(join(pasta, 'ler.py'), `
import json, sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1])
print(json.dumps({ws.title: {'linhas': [[c.value for c in r] for r in ws.iter_rows()], 'tipos': [[c.data_type for c in r] for r in ws.iter_rows()],
  'links': {c.coordinate: c.hyperlink.target for r in ws.iter_rows() for c in r if c.hyperlink}} for ws in wb.worksheets}, ensure_ascii=False))`)
const x = JSON.parse(execFileSync('python', ['-X', 'utf8', join(pasta, 'ler.py'), join(pasta, 'd.xlsx')], { encoding: 'utf8' }))
assert.deepEqual(Object.keys(x), ['Resumo', 'Por mês do cadastro', 'Por órgão', 'Por modalidade', 'Perdas e descartes', 'Licitações do período'])
assert.deepEqual(x.Resumo.linhas[1], ['Período', 'Últimos 12 meses: licitações cadastradas de 17/12/2025 a 16/12/2026', 'Turma: as licitações cadastradas no período; todas as contas usam essa turma'])
assert.equal(x.Resumo.linhas.at(-1)[1], 'Abrir o mesmo relatório')
assert.deepEqual(x['Por órgão'].linhas[0], ['Órgão', 'Cadastradas', 'Propostas enviadas', 'Ganhas', 'Perdidas', 'Descartadas', 'Taxa de sucesso (%)', 'Valor contratado (R$)'])
assert.deepEqual(x['Por órgão'].linhas[1], ['Prefeitura A', 5, 3, 2, 0, 0, 100, 900])
assert.deepEqual(x['Por órgão'].linhas.at(-1), ['Total', 7, 4, 2, 1, 1, 66.7, 900])
assert.equal(x['Por órgão'].linhas[3][6], null, 'sem decididas, taxa vazia')
assert.equal(x['Perdas e descartes'].links.A2, 'https://exemplo.test/admin/licitacao/p1')
assert.equal(x['Perdas e descartes'].linhas[1][0], 'Licitação p1')
console.log('Excel: aba Resumo com período e como se conta, uma aba por tabela, números tipados, taxa em %, links para a licitação')

// ── PDF ─────────────────────────────────────────────────────────────────────
const dados = D.dadosPdfDesempenho(d, 'https://exemplo.test', new Date('2026-12-16T13:05:00Z'), 'x.pdf')
assert.deepEqual(dados.tabelas[1].linhas[0].map(c => c.texto), ['Prefeitura A', '5', '3', '2', '0', '0', '100%', 'R$\u00a0900,00'])
assert.deepEqual(dados.tabelas[1].direita, [false, true, true, true, true, true, true, true])
assert.equal(dados.tabelas[3].linhas[0][0].url, 'https://exemplo.test/admin/licitacao/p1')
const doc = await P.gerarPdfDesempenho(dados, null)
const bruto = Buffer.from(doc.output('arraybuffer')).toString('latin1')
const s = bruto.replace(/\/Filter \/FlateDecode([^]*?)stream\r?\n([^]*?)\r?\nendstream/g, (t, dic, dd) => { try { return `${dic}stream\n${inflateSync(Buffer.from(dd, 'latin1')).toString('latin1')}\nendstream` } catch { return t } })
const textos = [...s.matchAll(/\(((?:[^()\\]|\\.)*)\) Tj/g)].map(m => m[1].replace(/\\(\d{3})/g, (_, c) => String.fromCharCode(parseInt(c, 8))).replace(/\\(.)/g, '$1'))
const paginas = Number(s.match(/\/Type \/Pages[\s\S]*?\/Count (\d+)/)?.[1])
for (const t of ['Participação, vitórias, perdas e desempenho', 'Taxa de sucesso', '66,7%', 'Por mês do cadastro', 'Por órgão', 'Perdas e descartes', 'Preço acima do vencedor', 'Licitações do período', 'Abrir o mesmo relatório na Central']) {
  assert.ok(textos.includes(t), `texto "${t}" no PDF`)
}
assert.deepEqual(textos.filter(t => t.startsWith('Página ')), Array.from({ length: paginas }, (_, i) => `Página ${i + 1} de ${paginas}`))
const links = [...s.matchAll(/\/URI \(((?:[^()\\]|\\.)*)\)/g)].map(m => m[1])
assert.equal(links.length, 1 + 2 + 7, 'relatório, 2 perdas e 7 licitações')
const pv = await P.gerarPdfDesempenho(D.dadosPdfDesempenho(vazio, 'https://exemplo.test', new Date(), 'x.pdf'), null)
assert.ok(Buffer.from(pv.output('arraybuffer')).length > 1000)
console.log(`PDF: ${paginas} página(s), indicadores, as cinco tabelas, motivo, "Página X de Y", links para as licitações; vazio também gera`)

// ── Tela, rota, abas e botão ───────────────────────────────────────────────
const tela = readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/relatorios/desempenho/page.tsx`, 'utf8')
assert.match(tela, /<AbasRelatorios atual="desempenho"/)
assert.match(tela, /<ExportarPdf tipo="desempenho"/)
assert.match(readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/relatorios/page.tsx`, 'utf8'), /<AbasRelatorios atual="oportunidades"/)
const rota = readFileSync(`${repo}/src/app/api/licitacoes/desempenho/route.ts`, 'utf8')
assert.match(rota, /\['admin', 'gestor'\]\.includes\(perfil\.role\)/)
assert.match(readFileSync(`${repo}/src/components/licitacoes/ExportarPdf.tsx`, 'utf8'), /tipo === 'desempenho' \? '\/api\/licitacoes\/desempenho'/)
const nav = await ts('src/components/licitacoes/CentralNav.tsx').catch(() => null)
if (nav) assert.equal(nav.moduloAtivo('/admin/licitacao/monitoramento/relatorios/desempenho'), '/admin/licitacao/monitoramento/relatorios')
console.log('tela com abas e PDF, rota só da gestão, botão escolhe a rota pelo tipo; menu marca Relatórios')

console.log('OK — todos os testes passaram')
