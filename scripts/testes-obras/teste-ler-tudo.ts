// Testes do leitor em páginas (item OB0.09 do PLANO.obras.md). Rodar na raiz:
//   npx esbuild scripts/testes-obras/teste-ler-tudo.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-ler-tudo.mjs --format=esm && node .tmp-ler-tudo.mjs
import { lerTudo, TAMANHO_PAGINA } from '@/lib/lerTudo'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }

type Resposta = { data: number[] | null; error: { message: string } | null; count: number | null }

/** Banco de mentira: n linhas (0, 1, 2…), no máximo `limite` por resposta, como o PostgREST. */
function banco(n: number, opc: { limite?: number; comCount?: boolean; falharNa?: number } = {}) {
  const { limite = 1000, comCount = true, falharNa = -1 } = opc
  const pedidos: [number, number][] = []
  const pagina = async (de: number, ate: number): Promise<Resposta> => {
    const k = pedidos.length
    pedidos.push([de, ate])
    await new Promise(r => setTimeout(r, (k * 7) % 5)) // respostas fora de ordem
    if (k === falharNa) return { data: null, error: { message: 'falhou' }, count: null }
    const fim = Math.min(ate, de + limite - 1, n - 1)
    const data = de > fim ? [] : Array.from({ length: fim - de + 1 }, (_, i) => de + i)
    return { data, error: null, count: comCount ? n : null }
  }
  return { pagina, pedidos }
}

/** Todas as linhas, na ordem, sem falta nem repetição. */
const completo = (lista: number[], n: number) => lista.length === n && lista.every((v, i) => v === i)

ok(TAMANHO_PAGINA === 1000, 'página de 1000 linhas (o padrão do Supabase)')

// ── Com contagem (o caso das leituras de planilha) ─────────────────────────────
for (const n of [0, 1, 999, 1000, 1001, 2500, 12_345]) {
  const b = banco(n)
  const r = await lerTudo(b.pagina)
  const esperadas = Math.max(1, Math.ceil(n / 1000))
  ok(r.error === null && completo(r.data, n) && b.pedidos.length === esperadas,
    `com contagem: ${n} linhas lidas inteiras em ${b.pedidos.length} consulta(s) (esperado ${esperadas})`)
}

// Banco com limite menor (500): o passo acompanha a 1ª página e nada se perde
{
  const b = banco(2500, { limite: 500 })
  const r = await lerTudo(b.pagina)
  ok(r.error === null && completo(r.data, 2500) && b.pedidos.length === 5,
    'com contagem e limite de 500 por consulta: 2500 linhas em 5 consultas')
}

// ── Sem contagem ──────────────────────────────────────────────────────────────
for (const [n, consultas] of [[0, 1], [999, 1], [1000, 2], [2000, 3], [2500, 3]] as const) {
  const b = banco(n, { comCount: false })
  const r = await lerTudo(b.pagina)
  ok(r.error === null && completo(r.data, n) && b.pedidos.length === consultas,
    `sem contagem: ${n} linhas em ${b.pedidos.length} consulta(s) (esperado ${consultas})`)
}
{
  // Limitação documentada: sem contagem, um banco que corta em 500 parece ter acabado.
  const b = banco(2500, { comCount: false, limite: 500 })
  const r = await lerTudo(b.pagina)
  ok(r.data.length === 500, 'sem contagem e limite de 500: só a 1ª página (por isso as leituras importantes pedem contagem)')
}

// ── Erros: nunca um total pela metade ─────────────────────────────────────────
{
  const b = banco(2500, { falharNa: 0 })
  const r = await lerTudo(b.pagina)
  ok(r.error?.message === 'falhou' && r.data.length === 0, 'erro na 1ª consulta: lista vazia e o erro')
}
{
  const b = banco(2500, { falharNa: 2 })
  const r = await lerTudo(b.pagina)
  ok(r.error?.message === 'falhou' && r.data.length === 0, 'erro numa página do meio (com contagem): lista vazia, não 2000 de 2500')
}
{
  const b = banco(2500, { falharNa: 1, comCount: false })
  const r = await lerTudo(b.pagina)
  ok(r.error?.message === 'falhou' && r.data.length === 0, 'erro numa página do meio (sem contagem): lista vazia')
}

// ── Consulta grande demais ────────────────────────────────────────────────────
{
  const b = banco(250_000)
  const r = await lerTudo(b.pagina)
  ok(r.error !== null && r.data.length === 0 && b.pedidos.length === 1, 'mais de 200 mil linhas: para na 1ª consulta e avisa')
}

// ── As páginas pedidas não se sobrepõem nem deixam buraco ─────────────────────
{
  const b = banco(12_345)
  await lerTudo(b.pagina)
  const ordenados = [...b.pedidos].sort((a, c) => a[0] - c[0])
  const contiguos = ordenados.every(([de], i) => i === 0 ? de === 0 : de === ordenados[i - 1][1] + 1)
  ok(contiguos, `faixas pedidas contíguas: ${ordenados.map(([de, ate]) => `${de}-${ate}`).join(', ')}`)
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
