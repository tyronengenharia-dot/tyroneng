// Testes da obra em 6 áreas (OB1.05 do PLANO.obras.md, proposta A3).
// Rodar na raiz:
//   npx esbuild scripts/testes-obras/teste-areas.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-areas.mjs --format=esm && node .tmp-areas.mjs; rm -f .tmp-areas.mjs
import {
  AREAS_DA_OBRA, IDS_DAS_ABAS, APELIDOS, CHAVE_ABAS_DA_OBRA, LIMITE_DE_OBRAS_LEMBRADAS,
  abaDaObra, areaDaAba, comAba, lerLembranca, gravarLembranca, abaDaArea, abaAberta, precisaReescrever,
} from '@/components/obras/areasObra'
import { ABAS_DA_BARRA_ANTIGA } from '@/components/obras/ObraTabs'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }

// ── 1. As áreas da A3 ──
const desenho = AREAS_DA_OBRA.map(a => `${a.nome}: ${a.abas.map(s => s.nome).join(' · ')}`).join(' | ')
ok(desenho === 'Resumo: Painel | Orçamento: Venda · Custo Planejado · Memória de Cálculo | Planejamento: Cronograma · Lista de Compras'
  + ' | Execução: Diário · Equipe · Riscos · Documentos | Financeiro: Resumo · Custo Real · Medições · Aditivos'
  + ' | Cliente: Briefing · Obra Aberta · Chamados · Entrega', `6 áreas com as subabas da A3, Chamados no Cliente (${desenho})`)
const nasAreas = AREAS_DA_OBRA.flatMap(a => a.abas.map(s => s.id))
ok(nasAreas.length === IDS_DAS_ABAS.length && new Set(nasAreas).size === nasAreas.length && IDS_DAS_ABAS.every(id => nasAreas.includes(id)),
  `as áreas chegam às ${IDS_DAS_ABAS.length} telas, cada uma uma vez`)
const naAntiga = ABAS_DA_BARRA_ANTIGA.map(t => t.id)
ok(naAntiga.length === IDS_DAS_ABAS.length && IDS_DAS_ABAS.every(id => naAntiga.includes(id)), 'a barra antiga chega às mesmas 18 telas')
ok(ABAS_DA_BARRA_ANTIGA[0].id === 'painel' && ABAS_DA_BARRA_ANTIGA[0].label === 'Dashboard', 'barra antiga: o Dashboard é a tela Painel, com o nome de sempre')
ok(new Set(AREAS_DA_OBRA.map(a => a.id)).size === 6 && AREAS_DA_OBRA.every(a => a.abas.length >= 1 && a.abas.length <= 4), 'ids de área únicos; de 1 a 4 subabas por área')

// ── 2. Endereço ──
ok(IDS_DAS_ABAS.every(id => abaDaObra(id) === id), 'as 18 subabas abrem pelo próprio id (?aba=…)')
ok(['obra-aberta', 'briefing', 'chamados', 'entrega'].every(id => abaDaObra(id) === id), 'links que já existem (painel do cliente, e-mails, aviso de chamado) continuam')
ok(abaDaObra('dashboard') === 'painel' && APELIDOS.dashboard === 'painel', '?aba=dashboard (antigo) abre o Painel')
ok(abaDaObra('lixo') === null && abaDaObra('') === null && abaDaObra(null) === null && abaDaObra('toString') === null && abaDaObra('__proto__') === null,
  'valor estranho é ignorado (inclusive nomes de dentro do JavaScript)')
ok(comAba('?aba=venda&x=1', 'diario') === '?aba=diario&x=1' && comAba('', 'painel') === '?aba=painel' && comAba('?x=1', 'custo-real') === '?x=1&aba=custo-real',
  'trocar a subaba mantém os outros parâmetros do endereço')

// ── 3. Área de cada subaba ──
ok(areaDaAba('custo-real').id === 'financeiro' && areaDaAba('financeiro').id === 'financeiro' && areaDaAba('planejamento').id === 'planejamento'
  && areaDaAba('painel').id === 'resumo' && areaDaAba('chamados').id === 'cliente' && areaDaAba('documentos').id === 'execucao', 'cada subaba sabe a sua área')

// ── 4. Qual subaba abre ──
const nada = lerLembranca(null, 'obra-1')
ok(abaAberta('venda', true, { ultima: 'diario', porArea: {} }) === 'venda', 'o endereço manda, mesmo com lembrança')
ok(abaAberta(null, true, { ultima: 'diario', porArea: {} }) === 'diario', 'menu novo, sem aba no endereço: a última subaba usada na obra')
ok(abaAberta(null, true, nada) === 'painel', 'menu novo, primeira vez na obra: o Painel')
ok(abaAberta(null, false, { ultima: 'diario', porArea: {} }) === 'painel', 'barra antiga: sem aba abre o Painel (como antes), sem lembrança')
ok(precisaReescrever(null, true) && !precisaReescrever(null, false), 'sem aba: o menu novo escreve a subaba no endereço; a barra antiga deixa como está')
ok(precisaReescrever('dashboard', false) && precisaReescrever('lixo', true) && !precisaReescrever('custo-real', true) && !precisaReescrever('custo-real', false),
  'nome antigo ou estranho no endereço é trocado pelo certo; nome certo fica')

// ── 5. Lembrança por obra ──
let json: string | null = null
json = gravarLembranca(json, 'obra-1', 'custo-real')
json = gravarLembranca(json, 'obra-1', 'diario')
json = gravarLembranca(json, 'obra-2', 'venda')
const l1 = lerLembranca(json, 'obra-1')
ok(l1.ultima === 'diario' && l1.porArea.financeiro === 'custo-real' && l1.porArea.execucao === 'diario', 'guarda a última subaba e a última de cada área')
ok(lerLembranca(json, 'obra-2').ultima === 'venda' && lerLembranca(json, 'obra-3').ultima === null, 'cada obra com a sua lembrança')
ok(abaDaArea('financeiro', l1) === 'custo-real' && abaDaArea('orcamento', l1) === 'venda' && abaDaArea('cliente', l1) === 'briefing',
  'clicar numa área volta à subaba usada nela; sem uso, abre a 1ª da área')
ok(lerLembranca('{quebrado', 'obra-1').ultima === null && lerLembranca('[1,2]', 'obra-1').ultima === null && lerLembranca('"x"', 'obra-1').ultima === null,
  'lembrança estragada não quebra a tela: vira "sem lembrança"')
ok(gravarLembranca('{quebrado', 'obra-1', 'riscos') === JSON.stringify({ 'obra-1': { ultima: 'riscos', porArea: { execucao: 'riscos' } } }), 'gravar por cima de lembrança estragada recomeça do zero')
const estranho = JSON.stringify({ 'obra-1': { ultima: 'nao-existe', porArea: { financeiro: 'diario', execucao: 'dashboard', resumo: 'dashboard' } } })
const le = lerLembranca(estranho, 'obra-1')
ok(le.ultima === null && le.porArea.financeiro === undefined && le.porArea.resumo === 'painel' && le.porArea.execucao === undefined,
  'subaba que não existe, fora da área ou com nome antigo é corrigida ou descartada')
ok(lerLembranca(JSON.stringify({ 'obra-1': { ultima: 'dashboard' } }), 'obra-1').ultima === 'painel', 'lembrança antiga com "dashboard" abre o Painel')
let muitas: string | null = null
for (let i = 1; i <= LIMITE_DE_OBRAS_LEMBRADAS + 5; i++) muitas = gravarLembranca(muitas, `obra-${i}`, 'diario')
muitas = gravarLembranca(muitas, 'obra-6', 'venda')
muitas = gravarLembranca(muitas, 'obra-99', 'riscos')
const chaves = Object.keys(JSON.parse(muitas as string))
ok(chaves.length === LIMITE_DE_OBRAS_LEMBRADAS && !chaves.includes('obra-7') && chaves.includes('obra-6') && chaves[chaves.length - 1] === 'obra-99',
  `guarda no máximo ${LIMITE_DE_OBRAS_LEMBRADAS} obras; sai a usada há mais tempo (a obra-6, reaberta, fica)`)
ok(CHAVE_ABAS_DA_OBRA === 'tyron:obra-abas', 'chave do navegador com o prefixo das outras preferências de tela')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
