// 2.021 · Publicações por período nos Indicadores: dia, semana, mês ou ano (antes só mês). Usa a mesma
// função do relatório por período (2.101, migração 0074), para a contagem de cada linha e o link dela para
// Oportunidades seguirem a mesma regra (dia de publicação em Brasília). Sem acesso a banco.
import { ESCALAS, linkRelatorio, montarRelatorio, type Escala, type LinhaRelatorio, type LinhaRelatorioBanco } from '@/lib/licitacaoRelatorios'
import { linkComFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'

export const ROTA_INDICADORES = '/admin/licitacao/monitoramento/dashboard'
/** Quantos períodos mais recentes o cartão mostra; o restante fica no Relatórios. */
export const LIMITE_PERIODOS: Record<Escala, number> = { dia: 14, semana: 8, mes: 8, ano: 10 }
export const TITULO_PERIODO: Record<Escala, string> = { dia: 'Publicações por dia', semana: 'Publicações por semana', mes: 'Publicações por mês', ano: 'Publicações por ano' }
const NOME_PLURAL: Record<Escala, [string, string]> = { dia: ['dia', 'dias'], semana: ['semana', 'semanas'], mes: ['mês', 'meses'], ano: ['ano', 'anos'] }

/** ?escala=dia|semana|mes|ano; o padrão (e qualquer outro valor) é mês, a visão de antes. */
export function lerEscala(v: string | string[] | null | undefined): Escala {
  const e = Array.isArray(v) ? v[0] : v
  return e && Object.hasOwn(ESCALAS, e) ? (e as Escala) : 'mes'
}

/** Indicadores com o filtro atual e a escala (mês não vai na URL). */
export function linkEscala(filtro: FiltroLicitacoes, escala: Escala): string {
  const base = linkComFiltro(ROTA_INDICADORES, filtro)
  return escala === 'mes' ? base : `${base}${base.includes('?') ? '&' : '?'}escala=${escala}`
}

export interface PeriodosIndicadores {
  escala: Escala
  titulo: string
  /** Do mais recente para trás, no máximo LIMITE_PERIODOS. */
  linhas: LinhaRelatorio[]
  /** Períodos com publicação além dos mostrados. */
  maisAntigos: number
  semData: number
  maior: number
  /** "Os 14 dias mais recentes com publicação" ou "Todos os 3 anos com publicação". */
  legenda: string
  /** Relatórios por período, na mesma escala e com o mesmo filtro. */
  linkTodos: string
}

export function montarPeriodos(banco: LinhaRelatorioBanco[], filtro: FiltroLicitacoes, escala: Escala): PeriodosIndicadores {
  const r = montarRelatorio(banco, filtro, { agrupar: 'periodo', escala })
  const comData = r.linhas.filter(l => l.grupo !== '').sort((a, b) => b.grupo.localeCompare(a.grupo))
  const limite = LIMITE_PERIODOS[escala]
  const linhas = comData.slice(0, limite)
  const [um, varios] = NOME_PLURAL[escala]
  const n = linhas.length
  const legenda = !n ? '' : comData.length > limite
    ? `${escala === 'semana' ? 'As' : 'Os'} ${n} ${varios} mais recentes com publicação`
    : n === 1 ? `${escala === 'semana' ? 'A única' : 'O único'} ${um} com publicação` : `${escala === 'semana' ? 'Todas as' : 'Todos os'} ${n} ${varios} com publicação`
  return {
    escala, titulo: TITULO_PERIODO[escala], linhas,
    maisAntigos: comData.length - n,
    semData: r.linhas.find(l => l.grupo === '')?.quantidade ?? 0,
    maior: Math.max(1, ...linhas.map(l => l.quantidade)),
    legenda,
    linkTodos: linkRelatorio(filtro, { agrupar: 'periodo', escala }),
  }
}
