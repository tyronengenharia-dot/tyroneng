// Testes do total de planilha (item OB0.10 do PLANO.obras.md, decisão D11: soma das
// linhas como aparecem). Compara a regra do sistema com o próprio Postgres (PGlite).
// Rodar na raiz:
//   npx esbuild scripts/testes-obras/teste-totais.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-totais.mjs --format=esm && node .tmp-totais.mjs; rm -f .tmp-totais.mjs
import { abrirBanco } from './pglite'
import { centavosDaLinha, totalDaLinha, somaDasLinhas, somarReais } from '@/lib/totaisPlanilha'
import { totalDoContrato } from '@/lib/indicadoresObra'
import { explodirServico } from '@/lib/listaCompras'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const itens = (pares: [number, number][]) => pares.map(([quantidade, valor_unitario]) => ({ quantidade, valor_unitario }))

// ── 1. Casos reais conferidos na tela em 16/12 ────────────────────────────────
// Custo Planejado da Pavimentação Marapoã: a planilha mostrava R$ 371.474,39 (conta sem
// arredondar: 371.474,3866) e a Lista de Compras R$ 371.474,38 (soma das linhas).
const pavimentacao = itens([[1, 1500], [10, 1500], [0, 0], [2041.38, 85.3], [0.16, 631215.84], [1, 5000],
  [742.32, 66.09], [296.93, 43.58], [2, 5000], [1, 2500], [1, 350]])
ok(somaDasLinhas(pavimentacao) === 371474.38, 'Custo Planejado da Pavimentação: soma das linhas = R$ 371.474,38, igual à Lista de Compras')
ok(totalDaLinha(2041.38, 85.3) === 174129.71, '2.041,38 × 85,30 = 174.129,71 (exato 174.129,714)')
ok(totalDaLinha(0.16, 631215.84) === 100994.53, '0,16 × 631.215,84 = 100.994,53 (exato 100.994,5344)')
// Venda fechada da MAGARI CUCINA: as 3 linhas com fração de centavo
ok(totalDaLinha(118.37, 92.235) === 10917.86, '118,37 × 92,235 = 10.917,86 (exato 10.917,85695)')
ok(totalDaLinha(22.6681, 48.3) === 1094.87, '22,6681 × 48,30 = 1.094,87 (exato 1.094,86923)')
ok(totalDaLinha(45.3362, 16) === 725.38, '45,3362 × 16 = 725,38 (exato 725,3792)')
ok(totalDoContrato([{ categorias: [{ itens: pavimentacao }, { itens: itens([[118.37, 92.235]]) }] }]) === 382392.24,
  'total do contrato = soma das linhas de todas as categorias (371.474,38 + 10.917,86)')
ok(totalDoContrato([]) === 0, 'contrato vazio = 0')

// ── 2. Armadilhas do ponto flutuante ──────────────────────────────────────────
ok(totalDaLinha(2.675, 1) === 2.68, '2,675 × 1 = 2,68 (Math.round(2.675 * 100) / 100 dá 2,67)')
ok(totalDaLinha(1.005, 1) === 1.01, '1,005 × 1 = 1,01 (o ponto flutuante dá 1,00)')
ok(totalDaLinha(1, 0.005) === 0.01, 'meio centavo sobe')
ok(totalDaLinha(1, 0.0049) === 0, 'menos de meio centavo desce')
ok(totalDaLinha(0.1, 0.7) === 0.07, '0,1 × 0,7 = 0,07')
ok(somarReais([0.1, 0.2]) === 0.3, 'somarReais: 0,10 + 0,20 = 0,30 (o ponto flutuante dá 0,30000000000000004)')
ok(somarReais([]) === 0 && somarReais([NaN, 1.5]) === 1.5, 'somarReais: vazio e inválido')

// ── 3. Negativos: para longe do zero, como o Postgres ────────────────────────
ok(totalDaLinha(-1, 0.005) === -0.01, '-1 × 0,005 = -0,01')
ok(totalDaLinha(-2.675, 1) === -2.68, '-2,675 × 1 = -2,68')
ok(centavosDaLinha(-3, 0.3333) === -100, '-3 × 0,3333 = -1,00 (exato -0,9999)')

// ── 4. Entradas estranhas ─────────────────────────────────────────────────────
ok(totalDaLinha('2041.38', '85.3') === 174129.71, 'texto no formato do banco')
ok(totalDaLinha(null, 10) === 0 && totalDaLinha(undefined, 10) === 0 && totalDaLinha('', 10) === 0, 'vazio vale 0')
ok(totalDaLinha(NaN, 10) === 0 && totalDaLinha(Infinity, 10) === 0 && totalDaLinha('abc', 10) === 0 && totalDaLinha('.', 10) === 0,
  'inválido vale 0 (como o Number(x) || 0 de antes)')
ok(totalDaLinha(5e-7, 1) === 0 && totalDaLinha(5e-3, 1) === 0.01 && totalDaLinha(2e3, 1.5) === 3000, 'notação científica')
ok(totalDaLinha(1000000, 123456.7891) === 123456789100, 'valor grande exato (R$ 123 bilhões)')
ok(Object.is(totalDaLinha(0, 5), 0) && Object.is(totalDaLinha(-0, 5), 0), 'zero é zero (sem -0)')

// ── 5. Lista de Compras: cada insumo explodido vale quantidade × preço como o banco ──
const insumo = (id: string, valor_unitario: number) =>
  ({ id, codigo: id, descricao: id, tipo: 'material' as const, unidade: 'un', valor_unitario })
const explodido = explodirServico(
  { id: 'i1', categoria_id: 'c1', codigo: 'S1', descricao: 'Serviço', unidade: 'm2', quantidade: 1, servico_id: 's1', etapa_id: null },
  [{ coeficiente: 1, insumo: insumo('a', 2.675) }, { coeficiente: 1, insumo: insumo('b', 1.005) }, { coeficiente: 3, insumo: insumo('c', 0.3333) }],
)
ok(explodido.insumos.map(i => i.total).join(' ') === '2.68 1.01 1', 'insumos explodidos: 2,675 → 2,68; 1,005 → 1,01; 3 × 0,3333 → 1,00')
ok(explodido.total === 4.69, 'total do serviço explodido = soma das linhas (4,69)')

// ── 6. Igual ao Postgres em 3000 pares aleatórios (numeric(18,6) × numeric(14,4)) ──
let semente = 20261216
const aleatorio = () => { semente = (semente + 0x6d2b79f5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const comCasas = (max: number, casas: number, negativo = false) => {
  const v = (aleatorio() * max).toFixed(casas)
  // um terço termina em 5 na última casa, para cair em meio centavo de propósito
  const forcado = aleatorio() < 1 / 3 && casas > 0 ? v.slice(0, -1) + '5' : v
  return negativo && aleatorio() < 0.1 ? '-' + forcado : forcado
}
const pares = Array.from({ length: 3000 }, (_, i) => [
  comCasas([1, 10, 1000, 100000][i % 4], [0, 2, 4, 6][(i >> 2) % 4], true),
  comCasas([1, 100, 10000, 999999][(i >> 4) % 4], [0, 2, 3, 4][(i >> 6) % 4]),
] as [string, string])
const db = await abrirBanco() // precisa do pacote: ver ./pglite.ts
const { rows } = await db.query<{ r: string }>(
  'select round(q * v, 2)::text as r from unnest($1::numeric[], $2::numeric[]) with ordinality as t(q, v, i) order by i',
  [pares.map(p => p[0]), pares.map(p => p[1])],
)
const centavosDoBanco = (r: string) => Math.round(Number(r) * 100)
let iguaisTexto = 0, iguaisNumero = 0, flutuanteErra = 0
pares.forEach(([q, v], i) => {
  const esperado = centavosDoBanco(rows[i].r)
  if (centavosDaLinha(q, v) === esperado) iguaisTexto++
  // como chega do banco no navegador: número do JSON
  if (centavosDaLinha(Number(q), Number(v)) === esperado) iguaisNumero++
  if (Math.round(Number(q) * Number(v) * 100) !== esperado) flutuanteErra++
})
ok(iguaisTexto === pares.length, `igual ao Postgres com o valor em texto: ${iguaisTexto} de ${pares.length}`)
ok(iguaisNumero === pares.length, `igual ao Postgres com o valor como número do JSON: ${iguaisNumero} de ${pares.length}`)
console.log(`      (a conta antiga, em ponto flutuante, erraria ${flutuanteErra} desses ${pares.length} centavos)`)

// Soma de uma planilha inteira = sum(round(q * v, 2)) do banco
const lista = pares.slice(0, 500).map(([q, v]) => ({ quantidade: Number(q), valor_unitario: Number(v) }))
const { rows: [soma] } = await db.query<{ s: string }>(
  'select sum(round(q * v, 2))::text as s from unnest($1::numeric[], $2::numeric[]) as t(q, v)',
  [pares.slice(0, 500).map(p => p[0]), pares.slice(0, 500).map(p => p[1])],
)
ok(Math.round(somaDasLinhas(lista) * 100) === centavosDoBanco(soma.s), `soma de 500 linhas igual ao banco: ${soma.s}`)
await db.close()

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
