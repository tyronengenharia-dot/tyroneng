// Testes do motor de viabilidade (item 7.03). Rodar na raiz:
//   npx esbuild scripts/testes-empreendimentos/teste-viabilidade.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-viab.mjs --format=esm && node .tmp-viab.mjs
import { calcular, cenarios, curvaDoCronograma, normalizar, PREMISSAS_PADRAO, rotuloMes, type Premissas } from '@/lib/viabilidade'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const perto = (a: number | null, b: number, tol = 1e-6) => a !== null && Math.abs(a - b) <= tol

const base = (): Premissas => ({
  ...PREMISSAS_PADRAO('2027-01'),
  terreno: { valor: 1000, mes: 0, custos_pct: 0 },
  projetos: { valor: 0, mes_inicio: 0, meses: 1 },
  obra: { fonte: 'manual', custo: 1200, custo_m2: 0, area: 0, mes_inicio: 0, meses: 12 },
  vendas: { vgv: 3000, modo: 'apos_pronto', meses_venda: 1, planta_pct_vendido: 0, planta_pct_pago_obra: 0 },
  corretagem_pct: 0, impostos_pct: 0, outras: { valor: 0 }, taxa_anual: 0,
})

// 1. Caso simples à mão
let r = calcular(base())
ok(r.fluxo.length === 13 && r.mesEntrega === 12 && r.mesFim === 12, 'simples: 13 meses, entrega no mês 12')
ok(perto(r.fluxo[0].liquido, -1100) && perto(r.fluxo[11].acumulado, -2200) && perto(r.fluxo[12].vendas, 3000), 'simples: terreno + obra mês a mês, venda na entrega')
ok(perto(r.lucro, 800) && perto(r.margemVgv, 800 / 3000) && perto(r.margemCusto, 800 / 2200), 'simples: lucro e margens')
ok(perto(r.exposicaoMax, 2200) && r.mesExposicaoMax === 11 && r.payback === 12 && perto(r.retornoSobrePico, 800 / 2200), 'simples: exposição máxima no mês 11, payback no 12')
const vplNaTir = r.fluxo.reduce((a, l, t) => a + l.liquido / (1 + r.tirMensal!) ** t, 0)
ok(r.tirMensal !== null && Math.abs(vplNaTir) < 1e-4 && perto(r.tirAnual, (1 + r.tirMensal) ** 12 - 1), 'simples: TIR zera o VPL; anual = (1+m)^12 − 1')
ok(perto(r.vpl, 800), 'simples: VPL com taxa 0 = lucro')

// 2. Corretagem e impostos sobre a venda
r = calcular({ ...base(), corretagem_pct: 5, impostos_pct: 4 })
ok(perto(r.fluxo[12].corretagem, 150) && perto(r.fluxo[12].impostos, 120) && perto(r.lucro, 530), 'corretagem 5% e impostos 4% na venda')
r = calcular({ ...base(), terreno: { valor: 1000, mes: 0, custos_pct: 4 } })
ok(perto(r.totais.terreno, 1040), 'terreno com ITBI/registro de 4%')

// 3. Venda na planta
const planta: Premissas = {
  ...base(), terreno: { valor: 0, mes: 0, custos_pct: 0 },
  obra: { fonte: 'manual', custo: 200, custo_m2: 0, area: 0, mes_inicio: 0, meses: 2 },
  vendas: { vgv: 1000, modo: 'na_planta', meses_venda: 3, planta_pct_vendido: 100, planta_pct_pago_obra: 50 },
}
r = calcular(planta)
ok(r.fluxo.length === 3 && perto(r.fluxo[0].vendas, 125) && perto(r.fluxo[1].vendas, 375) && perto(r.fluxo[2].vendas, 500), 'planta 100%: parcelas durante a obra e saldo na entrega')
r = calcular({ ...planta, vendas: { ...planta.vendas, planta_pct_vendido: 60 } })
ok(perto(r.fluxo.reduce((a, l) => a + l.vendas, 0), 1000) && r.mesFim === 4 && perto(r.fluxo[2].vendas, 300 + 400 / 3), 'planta 60%: o resto vendido em 3 meses depois de pronto')

// 4. Outras despesas do início da obra ao fim das vendas
r = calcular({ ...planta, outras: { valor: 300 } })
ok(r.fluxo.every(l => perto(l.outras, 100)), 'outras despesas distribuídas por igual')

// 5. Custo por m² e do orçamento; curva do cronograma
ok(perto(calcular({ ...base(), obra: { ...base().obra, fonte: 'm2', custo_m2: 4000, area: 150 } }).custoObra, 600000), 'custo por m² × área')
ok(perto(calcular({ ...base(), obra: { ...base().obra, fonte: 'orcamento' } }, { orcamento: 5000 }).custoObra, 5000), 'custo do orçamento vinculado')
const c = curvaDoCronograma([
  { data_inicio: '2027-01-01', data_fim: '2027-01-31', valor: 100 },
  { data_inicio: '2027-02-01', data_fim: '2027-03-31', valor: 200 },
  { data_inicio: 'x', data_fim: 'y' },
])
ok(c?.meses === 3 && perto(c.pesos[0], 100) && perto(c.pesos[1], 200 * 28 / 59) && perto(c.pesos[2], 200 * 31 / 59), 'curva do cronograma: valor espalhado pelos dias de cada mês')
const semValor = curvaDoCronograma([{ data_inicio: '2027-01-01', data_fim: '2027-02-28' }])
ok(semValor?.meses === 2 && perto(semValor.pesos[0], 31) && perto(semValor.pesos[1], 28), 'curva sem valor: pela duração')
r = calcular({ ...base(), obra: { ...base().obra, meses: 3, custo: 300 } }, { curvaObra: [1, 2, 3] })
ok(perto(r.fluxo[0].obra, 50) && perto(r.fluxo[2].obra, 150), 'obra segue a curva quando o número de meses bate')
r = calcular({ ...base(), obra: { ...base().obra, meses: 3, custo: 300 } }, { curvaObra: [1, 2] })
ok(perto(r.fluxo[0].obra, 100), 'curva com meses diferentes: volta ao linear')

// 6. Entradas ruins e casos-limite
const n = normalizar({ data_base: 'x', terreno: { valor: -5, mes: 9999, custos_pct: 500 }, obra: { fonte: 'zzz' as never, custo: NaN, custo_m2: 0, area: 0, mes_inicio: -2, meses: 0 } } as never)
ok(n.data_base === '2027-01' && n.terreno.valor === 0 && n.terreno.mes === 240 && n.terreno.custos_pct === 100 && n.obra.fonte === 'manual' && n.obra.custo === 0 && n.obra.mes_inicio === 0 && n.obra.meses === 1, 'normalizar: negativos, NaN e faixas')
r = calcular({ ...base(), vendas: { ...base().vendas, vgv: 0 } })
ok(r.tirMensal === null && r.payback === null && r.margemVgv === null && perto(r.lucro, -2200), 'sem venda: sem TIR, sem payback, prejuízo')
ok(rotuloMes('2027-11', 3) === 'fev/28' && rotuloMes('2027-01', 0) === 'jan/27', 'rótulo do mês')

// 7. Cenários
const cs = cenarios({ ...base(), corretagem_pct: 5, impostos_pct: 4 })
const b = cs.find(x => x.id === 'base')!.r
ok(cs.length === 6 && perto(cs.find(x => x.id === 'preco')!.r.lucro, b.lucro - 300 * 0.91), 'cenário preço −10%: perde 10% do VGV líquido de corretagem e impostos')
ok(perto(cs.find(x => x.id === 'custo')!.r.lucro, b.lucro - 120), 'cenário obra +10%')
ok(cs.find(x => x.id === 'prazo')!.r.mesEntrega === 15 && perto(cs.find(x => x.id === 'prazo')!.r.lucro, b.lucro), 'cenário obra +3 meses: mesmo lucro, entrega depois')
ok(cs.find(x => x.id === 'pior')!.r.lucro < Math.min(...cs.filter(x => x.id !== 'pior').map(x => x.r.lucro)), 'tudo junto é o pior')
ok(cs.find(x => x.id === 'venda')!.r.tirAnual! < b.tirAnual!, 'venda mais lenta reduz a TIR')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
