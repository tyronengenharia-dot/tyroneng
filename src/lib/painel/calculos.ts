// Contas do painel do cliente. Mesmas regras do PDF do cronograma
// (src/lib/exportPlanejamentoPdf.ts): avanço físico ponderado pela duração.
import type { DadosPainel, EtapaPainel } from './dados'

const DIA = 86_400_000
const FUSO = 'America/Sao_Paulo'

/** Data de hoje no Rio, como 'AAAA-MM-DD'. */
export function hojeISO(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    agora,
  )
}

/** 'AAAA-MM-DD' → dia em UTC (sem fuso, para contar dias sem erro de horário de verão). */
export function dia(iso: string | null | undefined): number | null {
  if (!iso) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return null
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

export function diasEntre(a: string, b: string) {
  const x = dia(a)
  const y = dia(b)
  if (x == null || y == null) return 0
  return Math.round((y - x) / DIA)
}

const limitar = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v))

function duracao(e: EtapaPainel) {
  if (e.duracao_dias && e.duracao_dias > 0) return e.duracao_dias
  const i = dia(e.data_inicio)
  const f = dia(e.data_fim)
  return i != null && f != null ? Math.max(1, Math.round((f - i) / DIA) + 1) : 0
}

/** Avanço físico da obra (0–100), ponderado pela duração de cada etapa. */
export function avancoFisico(etapas: EtapaPainel[]) {
  if (!etapas.length) return 0
  const pesos = etapas.map(duracao)
  const soma = pesos.reduce((a, b) => a + b, 0)
  if (soma > 0) return etapas.reduce((s, e, i) => s + limitar(e.percentual_fisico ?? 0) * pesos[i], 0) / soma
  return etapas.reduce((s, e) => s + limitar(e.percentual_fisico ?? 0), 0) / etapas.length
}

/** Quanto da etapa deveria estar pronto hoje pelo cronograma (0–100). */
export function previstoHoje(e: EtapaPainel, hoje: string) {
  const i = dia(e.data_inicio)
  const f = dia(e.data_fim)
  const h = dia(hoje)!
  if (i == null || f == null) return 0
  if (h < i) return 0
  if (h >= f) return 100
  return limitar(((h - i) / (f - i + DIA)) * 100)
}

export function avancoPrevisto(etapas: EtapaPainel[], hoje: string) {
  if (!etapas.length) return 0
  const pesos = etapas.map(duracao)
  const soma = pesos.reduce((a, b) => a + b, 0)
  if (soma > 0) return etapas.reduce((s, e, i) => s + previstoHoje(e, hoje) * pesos[i], 0) / soma
  return etapas.reduce((s, e) => s + previstoHoje(e, hoje), 0) / etapas.length
}

export type SituacaoEtapa = 'concluida' | 'andamento' | 'futura' | 'atrasada'

export function situacaoEtapa(e: EtapaPainel, hoje: string): SituacaoEtapa {
  const pf = e.percentual_fisico ?? 0
  if (e.status === 'concluida' || pf >= 100) return 'concluida'
  const f = dia(e.data_fim)
  const i = dia(e.data_inicio)
  const h = dia(hoje)!
  if (e.status === 'atrasada' || (f != null && h > f)) return 'atrasada'
  if (e.status === 'em_andamento' || pf > 0 || (i != null && h >= i)) return 'andamento'
  return 'futura'
}

export type StatusGeral = 'no_prazo' | 'atencao' | 'atrasada' | 'concluida' | 'a_iniciar' | 'planejamento'

/** Período da obra: datas do cadastro, ou do cronograma quando faltarem. */
export function periodoObra(d: DadosPainel) {
  const inicios = d.etapas.map(e => e.data_inicio).filter(Boolean) as string[]
  const fins = d.etapas.map(e => e.data_fim).filter(Boolean) as string[]
  const inicio = d.obra.data_inicio ?? (inicios.length ? inicios.sort()[0] : null)
  const fim = d.obra.data_fim ?? (fins.length ? fins.sort().at(-1)! : null)
  return { inicio, fim }
}

export function resumoObra(d: DadosPainel, hoje = hojeISO()) {
  const avanco = avancoFisico(d.etapas)
  const previsto = avancoPrevisto(d.etapas, hoje)
  const { inicio, fim } = periodoObra(d)
  const situacoes = d.etapas.map(e => situacaoEtapa(e, hoje))

  // Sem nenhuma etapa com datas não há como medir prazo: a obra está em planejamento.
  const semCronograma = !d.etapas.some(e => e.data_inicio && e.data_fim)

  let status: StatusGeral
  if (d.etapas.length && situacoes.every(s => s === 'concluida')) status = 'concluida'
  else if (d.obra.status === 'concluida') status = 'concluida'
  else if (semCronograma) status = 'planejamento'
  else if (inicio && hoje < inicio && avanco === 0) status = 'a_iniciar'
  else if (situacoes.includes('atrasada') || (fim && hoje > fim)) status = 'atrasada'
  else if (previsto - avanco > 10) status = 'atencao'
  else status = 'no_prazo'

  // Semana X de Y
  let semana: { atual: number; total: number } | null = null
  if (inicio && fim) {
    const total = Math.max(1, Math.ceil((diasEntre(inicio, fim) + 1) / 7))
    const atual = Math.min(total, Math.max(1, Math.floor(diasEntre(inicio, hoje) / 7) + 1))
    semana = { atual, total }
  }

  const diasParaEntrega = fim ? diasEntre(hoje, fim) : null
  const emAndamento = d.etapas.filter((e, i) => situacoes[i] === 'andamento' || situacoes[i] === 'atrasada')
  const proximas = d.etapas.filter((e, i) => situacoes[i] === 'futura').slice(0, 3)
  const pendentes = d.decisoes.filter(x => x.status === 'pendente')
  const fotos = d.diario.flatMap(x => x.fotos.map(f => ({ ...f, data: x.data })))

  return { hoje, avanco, previsto, status, semCronograma, inicio, fim, semana, diasParaEntrega, emAndamento, proximas, pendentes, fotos }
}

export const ROTULO_STATUS: Record<StatusGeral, string> = {
  no_prazo: 'No prazo',
  atencao: 'Atenção',
  atrasada: 'Atrasada',
  concluida: 'Concluída',
  a_iniciar: 'A iniciar',
  planejamento: 'Em planejamento',
}
