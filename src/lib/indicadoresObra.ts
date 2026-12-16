// Indicadores da obra calculados sem banco: contas puras, testadas em
// scripts/testes-obras/teste-indicadores.ts.
//
// Avanço físico: UMA regra para o topo da obra, o Dashboard, o PDF do
// cronograma e o app do cliente (src/lib/painel/calculos.ts). É a média do %
// físico das etapas ponderada pela duração de cada uma; se nenhuma etapa tem
// duração nem datas, vira média simples. Decisão D10 do PLANO.obras.md: o
// físico fica pela duração; o físico-financeiro (pelo valor das etapas) é outro
// indicador, que entra no painel (OB2.01).

import { somaDasLinhas } from '@/lib/totaisPlanilha'

const DIA = 86_400_000

/** O mínimo de uma etapa para entrar na conta do avanço. */
export type EtapaAvanco = {
  percentual_fisico: number | null
  duracao_dias?: number | null
  data_inicio?: string | null
  data_fim?: string | null
}

/** Como o avanço foi calculado (para explicar o número na tela). */
export type CriterioAvanco = 'duracao' | 'media_simples' | 'sem_etapas'

/** Percentual entre 0 e 100; vazio ou inválido conta como 0. */
export function limitarPct(v: number | null | undefined): number {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0
}

/** 'AAAA-MM-DD' → dia em UTC (conta dias sem erro de fuso). */
function diaUTC(iso: string | null | undefined): number | null {
  if (!iso) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return null
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

/** Peso da etapa: a duração em dias; sem ela, os dias do início ao fim (inclusive). */
export function pesoDuracao(e: EtapaAvanco): number {
  if (e.duracao_dias && e.duracao_dias > 0) return e.duracao_dias
  const i = diaUTC(e.data_inicio)
  const f = diaUTC(e.data_fim)
  return i != null && f != null ? Math.max(1, Math.round((f - i) / DIA) + 1) : 0
}

/** Avanço físico da obra (0–100) e o critério usado. */
export function avancoFisicoDetalhado(etapas: readonly EtapaAvanco[]): { pct: number; criterio: CriterioAvanco } {
  if (!etapas.length) return { pct: 0, criterio: 'sem_etapas' }
  const pesos = etapas.map(pesoDuracao)
  const soma = pesos.reduce((a, b) => a + b, 0)
  if (soma > 0) {
    const pct = etapas.reduce((s, e, i) => s + limitarPct(e.percentual_fisico) * pesos[i], 0) / soma
    return { pct, criterio: 'duracao' }
  }
  const pct = etapas.reduce((s, e) => s + limitarPct(e.percentual_fisico), 0) / etapas.length
  return { pct, criterio: 'media_simples' }
}

/** Avanço físico da obra (0–100), ponderado pela duração das etapas. */
export function avancoFisico(etapas: readonly EtapaAvanco[]): number {
  return avancoFisicoDetalhado(etapas).pct
}

/** Explicação curta do critério, para o título (tooltip) do número. */
export const EXPLICA_CRITERIO: Record<CriterioAvanco, string> = {
  duracao: 'Média das etapas ponderada pela duração (a mesma conta do app do cliente e do PDF do cronograma)',
  media_simples: 'Média simples: as etapas ainda não têm duração nem datas',
  sem_etapas: 'Sem etapas no cronograma',
}

// ─── Valor do contrato no topo da obra ────────────────────────────────────────

type ItemDeContrato = { quantidade: number; valor_unitario: number }

/**
 * Total do contrato (Venda + aditivos fechados): soma das linhas como aparecem,
 * cada uma arredondada a 2 casas (D11, `src/lib/totaisPlanilha.ts`).
 */
export function totalDoContrato(
  blocos: readonly { categorias: readonly { itens: readonly ItemDeContrato[] }[] }[],
): number {
  return somaDasLinhas(blocos.flatMap(b => b.categorias.flatMap(c => c.itens)))
}

/**
 * O que o topo da obra mostra como valor da obra:
 * - contrato: Venda fechada + aditivos fechados (o mesmo total da aba Medições);
 * - venda_aberta: a Venda tem itens, mas ainda não foi fechada;
 * - estimado: ainda não há Venda; vale o valor do cadastro da obra;
 * - nenhum: nada informado.
 */
export type ValorDaObra =
  | { tipo: 'contrato'; valor: number; aditivos: number }
  | { tipo: 'venda_aberta'; valor: number }
  | { tipo: 'estimado'; valor: number }
  | { tipo: 'nenhum' }

export function valorDaObra(p: {
  vendaFechada: boolean
  /** Soma da Venda + aditivos fechados. */
  totalContrato: number
  /** Quantos aditivos fechados entraram na soma. */
  aditivos: number
  /** Campo "orçamento" do cadastro da obra. */
  orcamentoCadastro: number | null | undefined
}): ValorDaObra {
  if (p.totalContrato > 0) {
    return p.vendaFechada
      ? { tipo: 'contrato', valor: p.totalContrato, aditivos: p.aditivos }
      : { tipo: 'venda_aberta', valor: p.totalContrato }
  }
  const cadastro = Number(p.orcamentoCadastro)
  if (p.orcamentoCadastro != null && Number.isFinite(cadastro) && cadastro > 0) return { tipo: 'estimado', valor: cadastro }
  return { tipo: 'nenhum' }
}
