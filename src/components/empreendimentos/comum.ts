import { calcular, cenarios, normalizar, type Premissas } from '@/lib/viabilidade'
import type { DadosDaObra, Empreendimento } from '@/services/empreendimentoService'

/** Opções de cálculo a partir da obra vinculada: orçamento e, se o prazo bater, a curva do cronograma. */
export function opcoesDaObra(p: Premissas, obra?: DadosDaObra | null) {
  if (!obra) return { orcamento: null, curvaObra: null }
  const curva = p.obra.fonte === 'orcamento' && obra.curva && obra.curva.meses === p.obra.meses ? obra.curva.pesos : null
  return { orcamento: obra.orcamento, curvaObra: curva }
}

export function resultadoDe(e: Pick<Empreendimento, 'premissas'>, obra?: DadosDaObra | null) {
  const p = normalizar(e.premissas)
  return calcular(p, opcoesDaObra(p, obra))
}

export function cenariosDe(p: Premissas, obra?: DadosDaObra | null) {
  return cenarios(p, opcoesDaObra(p, obra))
}

export const pct = (x: number | null | undefined, casas = 1) =>
  x === null || x === undefined || !Number.isFinite(x)
    ? '—'
    : `${(x * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`

/** R$ 1,2 mi · R$ 850 mil · R$ 900 */
export function moedaCurta(v: number) {
  const a = Math.abs(v)
  const s = v < 0 ? '−' : ''
  if (a >= 1e6) return `${s}R$ ${(a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: a >= 1e7 ? 1 : 2 })} mi`
  if (a >= 1e3) return `${s}R$ ${(a / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`
  return `${s}R$ ${a.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}
