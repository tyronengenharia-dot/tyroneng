// Total de planilha = soma das linhas como aparecem (decisão D11, item OB0.10 do PLANO.obras.md).
//
// Cada linha vale quantidade × preço arredondado a 2 casas, do mesmo jeito que o
// Postgres faz com `round(q * v, 2)` em numeric: conta exata em decimal (sem o erro
// do ponto flutuante: 2,675 × 1 dá 2,68, não 2,67) e meio centavo para longe do
// zero. O total é a soma dessas linhas, em centavos inteiros. O banco usa a mesma
// regra nas funções do app do cliente e no caixa (migration 0073), então tela,
// PDF e app do cliente mostram o mesmo número.
//
// Testado em scripts/testes-obras/teste-totais.ts (inclusive contra o Postgres).

type Num = number | string | null | undefined

// Constantes BigInt sem a forma literal, que exige ES2020 (o projeto compila para ES2017).
const ZERO = BigInt(0)
const UM = BigInt(1)
const DOIS = BigInt(2)
const DEZ = BigInt(10)

/** Número em decimal exato: inteiro `n` com `casas` casas decimais. Inválido vira 0. */
function paraDecimal(x: Num): { n: bigint; casas: number } {
  if (x === null || x === undefined) return { n: ZERO, casas: 0 }
  if (typeof x === 'number' && !Number.isFinite(x)) return { n: ZERO, casas: 0 }
  // String(número) devolve a forma decimal mais curta que volta ao mesmo número
  // (85.3 → "85.3"), que é o valor que veio do banco.
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(String(x).trim())
  if (!m || (m[2] === '' && !m[3])) return { n: ZERO, casas: 0 }
  const fracao = m[3] ?? ''
  let casas = fracao.length - (m[4] ? Number(m[4]) : 0)
  let n = BigInt((m[2] || '0') + fracao)
  if (casas < 0) {
    n *= DEZ ** BigInt(-casas)
    casas = 0
  }
  return { n: m[1] === '-' ? -n : n, casas }
}

/** Centavos da linha (inteiro): quantidade × preço, arredondado como o banco. */
export function centavosDaLinha(quantidade: Num, valorUnitario: Num): number {
  const a = paraDecimal(quantidade)
  const b = paraDecimal(valorUnitario)
  const n = a.n * b.n
  const casas = a.casas + b.casas
  if (casas <= 2) return Number(n * DEZ ** BigInt(2 - casas))
  const divisor = DEZ ** BigInt(casas - 2)
  const negativo = n < ZERO
  const abs = negativo ? -n : n
  let centavos = abs / divisor
  if ((abs % divisor) * DOIS >= divisor) centavos += UM // meio centavo: para longe do zero
  return Number(negativo ? -centavos : centavos)
}

/** Total da linha em reais, já arredondado: é o que a tela mostra e o que entra na soma. */
export function totalDaLinha(quantidade: Num, valorUnitario: Num): number {
  return centavosDaLinha(quantidade, valorUnitario) / 100
}

/** Soma das linhas como aparecem. */
export function somaDasLinhas(itens: Iterable<{ quantidade: Num; valor_unitario: Num }>): number {
  let centavos = 0
  for (const it of itens) centavos += centavosDaLinha(it.quantidade, it.valor_unitario)
  return centavos / 100
}

/**
 * Soma valores que já estão em reais com 2 casas (totais de linha, de categoria,
 * de boletim) sem o erro do ponto flutuante: 0,10 + 0,20 dá 0,30, não 0,30000000000000004.
 */
export function somarReais(valores: Iterable<number>): number {
  let centavos = 0
  for (const v of valores) centavos += Math.round((Number(v) || 0) * 100)
  return centavos / 100
}
