// Testes das ações rápidas do topo da obra (OB1.07 do PLANO.obras.md, A4) e da escolha do item
// do Custo Real para "+ Pagamento".
// Rodar na raiz:
//   npx esbuild scripts/testes-obras/teste-acoes.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-acoes.mjs --format=esm && node .tmp-acoes.mjs; rm -f .tmp-acoes.mjs
import {
  ACOES_RAPIDAS, ABAS_AFETADAS, ABA_DA_ACAO, PARAM_ABRIR,
  acaoDaUrl, acoesDoPapel, contextoDasPlanilhas, escolherDiario, linkDaAcao, motivoParaDesligar, recarregaAba, semAbrir,
  type AcaoRapida,
} from '@/components/obras/acoesRapidas'
import { filtrarLinhas, linhasDoCustoReal } from '@/components/obras/itensDoPagamento'
import { IDS_DAS_ABAS } from '@/components/obras/areasObra'
import type { PlanilhaCategoria, PlanilhaItem } from '@/types'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const ids = (l: readonly { id: string }[]) => l.map(a => a.id).join(',')
const TODAS: AcaoRapida[] = ['diario', 'pagamento', 'medicao', 'decisao']

// ── 1. As ações e quem vê ──
ok(ACOES_RAPIDAS.map(a => a.nome).join(' · ') === 'Diário de hoje · Pagamento · Medição · Decisão para o cliente',
  'as 4 ações da A4, nesta ordem')
ok(ids(acoesDoPapel('admin')) === 'diario,pagamento,medicao,decisao', 'admin vê as 4')
ok(ids(acoesDoPapel('funcionario')) === 'diario', 'funcionário só vê o Diário de hoje (D3: sem pagamento, medição nem cliente)')
ok(ids(acoesDoPapel('gestor')) === 'diario', 'gestor também só o Diário (D12 em aberto)')
ok(ids(acoesDoPapel(null)) === 'diario', 'papel ainda não lido: só o que não mostra valores')

// ── 2. Quando a ação fica desligada ──
const pronto = { vendaFechada: true, custoRealLiberado: true }
ok(TODAS.every(a => motivoParaDesligar(a, pronto) === null), 'Venda fechada e Custo Real liberado: as 4 ligadas')
ok(motivoParaDesligar('medicao', { ...pronto, vendaFechada: false }) === 'Feche a Planilha de Venda (Orçamento › Venda) para medir',
  'Venda aberta: Medição desligada, dizendo onde fechar')
ok(motivoParaDesligar('medicao', { ...pronto, vendaFechada: null }) === 'Conferindo a Planilha de Venda…', 'Venda ainda lendo: Medição espera')
ok(motivoParaDesligar('pagamento', { ...pronto, custoRealLiberado: false }) === 'O Custo Real abre quando o Custo Planejado é aprovado',
  'Custo Real travado: Pagamento desligado (regra 3 das planilhas)')
ok(motivoParaDesligar('pagamento', { ...pronto, custoRealLiberado: null }) === 'Conferindo o Custo Real…', 'Custo Real ainda lendo: Pagamento espera')
const nada = { vendaFechada: false, custoRealLiberado: false }
ok(motivoParaDesligar('diario', nada) === null && motivoParaDesligar('decisao', nada) === null,
  'Diário e Decisão não dependem das planilhas')
ok(motivoParaDesligar('pagamento', { vendaFechada: false, custoRealLiberado: true }) === null
  && motivoParaDesligar('medicao', { vendaFechada: true, custoRealLiberado: false }) === null,
  'cada ação só olha a própria planilha')

const ctx = (...p: [string, string][]) => JSON.stringify(contextoDasPlanilhas(p.map(([tipo, status]) => ({ tipo, status }))))
ok(ctx(['venda', 'fechada'], ['custo_planejado', 'aprovada'], ['custo_real', 'liberada']) === '{"vendaFechada":true,"custoRealLiberado":true}',
  'planilhas: Venda fechada e Custo Real liberado')
ok(ctx(['venda', 'rascunho'], ['custo_real', 'bloqueada']) === '{"vendaFechada":false,"custoRealLiberado":false}',
  'planilhas: Venda em rascunho e Custo Real bloqueado (nasce assim)')
ok(ctx(['venda', 'aprovada'], ['aditivo', 'fechada']) === '{"vendaFechada":false,"custoRealLiberado":true}',
  'Venda só aprovada não mede; aditivo fechado não conta como Venda; sem Custo Real: aberto (obra antiga)')
ok(ctx() === '{"vendaFechada":false,"custoRealLiberado":true}', 'leitura vazia (erro ou obra antiga): como as subabas fazem hoje')

// ── 3. O que recarrega depois ──
const abas = new Set<string>(IDS_DAS_ABAS)
ok(TODAS.every(a => ABAS_AFETADAS[a].every(t => abas.has(t)) && abas.has(ABA_DA_ACAO[a])), 'só subabas que existem')
ok(TODAS.every(a => recarregaAba(a, ABA_DA_ACAO[a])), 'a subaba de cada ação recarrega depois dela')
ok((['diario', 'medicao', 'decisao'] as AcaoRapida[]).every(a => recarregaAba(a, 'obra-aberta')), 'a Obra Aberta recarrega depois de diário, medição e decisão (avisos ao cliente da 0055)')
ok(!recarregaAba('pagamento', 'obra-aberta'), 'pagamento não aparece na Obra Aberta: ela não recarrega')
ok(recarregaAba('pagamento', 'painel') && recarregaAba('pagamento', 'financeiro') && recarregaAba('medicao', 'painel') && recarregaAba('medicao', 'financeiro'),
  'pagamento e medição mudam o Painel e o Resumo financeiro')
ok(!recarregaAba('diario', 'custo-real') && !recarregaAba('decisao', 'painel') && !recarregaAba('pagamento', 'medicoes') && !recarregaAba('medicao', 'custo-real'),
  'as outras subabas não recarregam à toa')

// ── 4. Diário de hoje ──
const rdo = { id: 'r9', numero: 9 }
ok(JSON.stringify(escolherDiario(null, null)) === JSON.stringify({ inicial: null, numero: 1 }), 'obra sem RDO: o novo é o nº 1')
ok(JSON.stringify(escolherDiario(12, null)) === JSON.stringify({ inicial: null, numero: 13 }), 'sem RDO de hoje: o novo é o seguinte ao maior (13)')
ok(escolherDiario(12, rdo).inicial === rdo, 'com RDO de hoje: abre ele para editar, sem criar outro')

// ── 5. Abrir pelo endereço ──
ok(PARAM_ABRIR === 'abrir', 'parâmetro "abrir"')
ok(TODAS.every(a => acaoDaUrl(a) === a), 'aceita as 4 ações')
ok([null, '', 'x', 'Diario', 'toString', '__proto__', 'constructor'].every(v => acaoDaUrl(v) === null), 'ignora o resto (inclusive toString e __proto__)')
ok(semAbrir('?aba=diario&abrir=diario') === '?aba=diario', 'tira o abrir e deixa a aba')
ok(semAbrir('?abrir=diario') === '', 'sem mais nada, fica vazio')
ok(semAbrir('?abrir=medicao&aba=medicoes&busca=MAO-01') === '?aba=medicoes&busca=MAO-01', 'os outros parâmetros ficam, na ordem')
ok(semAbrir('') === '' && semAbrir('?aba=painel') === '?aba=painel', 'sem abrir, nada muda')
ok(linkDaAcao('1c33', 'diario') === '/admin/obras/1c33?aba=diario&abrir=diario', 'link do Diário de hoje: obra, subaba Diário e abrir')
ok(linkDaAcao('a/b', 'pagamento') === '/admin/obras/a%2Fb?aba=custo-real&abrir=pagamento', 'id esquisito vai codificado; pagamento leva ao Custo Real')

// ── 6. Escolha do item do Custo Real ──
const grupo = (id: string, nome: string, ordem: number): PlanilhaCategoria => ({ id, obra_id: 'o', tipo: 'custo_real', nome, ordem })
const item = (id: string, categoria_id: string, codigo: string, descricao: string, quantidade: number, valor_unitario: number): PlanilhaItem =>
  ({ id, categoria_id, obra_id: 'o', tipo: 'custo_real', codigo, descricao, quantidade, unidade: 'un', valor_unitario, ordem: 0 })
const grupos = [grupo('g1', 'Mão de Obra', 1), grupo('g2', 'Alimentação', 2)]
const itens = [
  item('i1', 'g1', 'MAO-0001', 'Encarregado', 2, 200),
  item('i4', 'g2', 'ABRA-0003', 'Café da manhã', 3, 33.335),
  item('i2', 'g1', 'MAO-0002', 'Pedreiro', 2, 150),
  item('i9', 'g-sumiu', 'X-1', 'Item sem grupo', 1, 10),
  item('i3', 'g1', 'MAO-0003', 'Ajudante de pedreiro', 2, 100),
]
const linhas = linhasDoCustoReal(grupos, itens, { i2: { pago: 120 }, i4: { pago: 100.01 } })
ok(linhas.map(l => `${l.numero} ${l.item.codigo}`).join(' | ') === '1.1 MAO-0001 | 1.2 MAO-0002 | 1.3 MAO-0003 | 2.1 ABRA-0003',
  'ordem e numeração da planilha (grupo.item); item sem grupo fica de fora')
ok(linhas.map(l => l.grupo).join(',') === 'Mão de Obra,Mão de Obra,Mão de Obra,Alimentação', 'cada linha com o nome do grupo')
ok(linhas[3].total === 100.01, `total como a linha aparece: 3 × 33,335 = 100,01 (${linhas[3].total})`)
ok(linhas.map(l => l.pago).join(',') === '0,120,0,100.01', 'pago de cada item; sem parcela paga, 0')
ok(linhasDoCustoReal([], itens, {}).length === 0 && linhasDoCustoReal(grupos, [], {}).length === 0, 'Custo Real vazio: nenhuma linha')
const achar = (q: string) => filtrarLinhas(linhas, q).map(l => l.item.codigo).join(',')
ok(achar('') === 'MAO-0001,MAO-0002,MAO-0003,ABRA-0003' && achar('   ') === achar(''), 'sem nada digitado: todas')
ok(achar('pedreiro') === 'MAO-0002,MAO-0003', 'pela descrição: "pedreiro" acha Pedreiro e Ajudante de pedreiro')
ok(achar('PEDREIRO ajud') === 'MAO-0003', 'todas as palavras precisam aparecer; maiúscula não importa')
ok(achar('alimentacao') === 'ABRA-0003' && achar('cafe') === 'ABRA-0003', 'sem acento: grupo "Alimentação" e "Café"')
ok(achar('mao-0002') === 'MAO-0002' && achar('0001') === 'MAO-0001', 'pelo código, inteiro ou em parte')
ok(achar('2.1') === 'ABRA-0003' && achar('1.2') === 'MAO-0002', 'pelo número da planilha: "2.1" acha só o 2.1, e não o 1.2')
ok(achar('1.3 ajudante') === 'MAO-0003' && achar('1.3 cafe') === '' && achar('9.9') === '', 'número junto com palavras; número que não existe: nada')
ok(achar('cimento') === '', 'nada parecido: lista vazia')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
