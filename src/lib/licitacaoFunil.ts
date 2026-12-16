// 2.028 · Funil de participação de Minhas licitações: quantas chegaram a cada fase do fluxo do Kanban
// (0051) e onde as descartadas pararam. "Chegou" é a fase mais adiantada por onde a licitação passou,
// pela etapa atual e pelo histórico de movimentações. Sem acesso a banco, para a tela e os testes.
import { ETAPAS, ehEtapa, type Etapa, type Fase } from '@/lib/licitacaoKanban'

export interface LicitacaoFunil { id: string; etapa?: string | null; status?: string | null }
export interface MovimentacaoFunil { licitacao_id: string; de: string | null; para: string }

export type PassoFunil = 'cadastradas' | 'preparacao' | 'disputa' | 'vencida'
export const PASSOS_FUNIL: { id: PassoFunil; rotulo: string; explica: string }[] = [
  { id: 'cadastradas', rotulo: 'Cadastradas', explica: 'Todas as licitações de Minhas licitações' },
  { id: 'preparacao', rotulo: 'Decidiu participar', explica: 'Chegaram à preparação da proposta (documentação, orçamento ou proposta)' },
  { id: 'disputa', rotulo: 'Proposta enviada', explica: 'Chegaram à disputa: proposta enviada, sessão, habilitação, recurso ou resultado' },
  { id: 'vencida', rotulo: 'Vencidas', explica: 'Resultado: vencida' },
]
/** Fases antes do resultado, na ordem do fluxo, onde uma descartada pode ter parado. */
export const FASES_PARADA: { id: Exclude<Fase, 'resultado'>; rotulo: string }[] = [
  { id: 'entrada', rotulo: 'na entrada' }, { id: 'analise', rotulo: 'na análise' },
  { id: 'preparacao', rotulo: 'na preparação' }, { id: 'disputa', rotulo: 'na disputa' },
]

const ORDEM: Record<Fase, number> = { entrada: 0, analise: 1, preparacao: 2, disputa: 3, resultado: 4 }
const FASE = new Map(ETAPAS.map(e => [e.id, e.fase]))
// Sem a 0051 (ou cadastro antigo) vale a situação antiga.
const DO_STATUS: Record<string, Etapa> = { analise: 'em_analise', preparacao: 'documentacao', enviada: 'proposta_enviada', ganhou: 'vencida', perdeu: 'perdida' }

export interface Funil {
  passos: { id: PassoFunil; rotulo: string; explica: string; quantidade: number; /** Fração da etapa anterior (null na primeira ou com anterior zero). */ taxa: number | null }[]
  emAndamento: number
  perdidas: number
  descartadas: number
  /** Descartadas por fase onde pararam. */
  paradas: Record<Exclude<Fase, 'resultado'>, number>
  /** Licitações sem nenhuma movimentação registrada: o alcance vem só da etapa atual. */
  semHistorico: number
}

/** 2.102 · Situação de uma licitação no funil: a etapa atual, até onde chegou e, se descartada, onde parou. */
export interface AlcanceLicitacao {
  etapa: Etapa
  /** Chegou à preparação da proposta (decidiu participar). */
  preparacao: boolean
  /** Chegou à disputa (proposta enviada). */
  disputa: boolean
  /** Descartada: fase de onde saiu para o descarte. */
  parada: Exclude<Fase, 'resultado'> | null
  emAndamento: boolean
  semHistorico: boolean
}

/** Movimentações agrupadas por licitação, na ordem recebida (a mais antiga primeiro). */
export function movimentacoesPorLicitacao(movimentacoes: MovimentacaoFunil[]) {
  const porLicitacao = new Map<string, MovimentacaoFunil[]>()
  for (const m of movimentacoes) porLicitacao.set(String(m.licitacao_id), [...(porLicitacao.get(String(m.licitacao_id)) ?? []), m])
  return porLicitacao
}

export function alcanceDaLicitacao(l: LicitacaoFunil, movs: MovimentacaoFunil[]): AlcanceLicitacao {
  const etapa: Etapa = ehEtapa(l.etapa) ? l.etapa : DO_STATUS[l.status ?? ''] ?? 'em_analise'
  const visitadas = [etapa, ...movs.flatMap(m => [m.de, m.para])].filter(ehEtapa)
  // Fase mais adiantada antes do resultado.
  let maior = Math.max(...visitadas.map(e => FASE.get(e)!).filter(f => f !== 'resultado').map(f => ORDEM[f]), -1)
  // Vencida e perdida pressupõem proposta enviada; descartada não.
  if (visitadas.some(e => e === 'vencida' || e === 'perdida')) maior = Math.max(maior, ORDEM.disputa)
  if (maior < 0) maior = ORDEM.analise
  let parada: AlcanceLicitacao['parada'] = null
  if (etapa === 'descartada') {
    // Onde parou: a etapa de onde saiu para o descarte (a última movimentação para "descartada").
    const saida = [...movs].reverse().find(m => m.para === 'descartada')?.de
    const fase = ehEtapa(saida) ? FASE.get(saida)! : null
    parada = fase && fase !== 'resultado' ? fase : 'analise'
  }
  return {
    etapa, preparacao: maior >= ORDEM.preparacao, disputa: maior >= ORDEM.disputa, parada,
    emAndamento: etapa !== 'perdida' && etapa !== 'descartada' && FASE.get(etapa) !== 'resultado',
    semHistorico: !movs.length,
  }
}

export function montarFunil(licitacoes: LicitacaoFunil[], movimentacoes: MovimentacaoFunil[]): Funil {
  const porLicitacao = movimentacoesPorLicitacao(movimentacoes)
  const alcance = { cadastradas: 0, preparacao: 0, disputa: 0, vencida: 0 }
  const paradas = { entrada: 0, analise: 0, preparacao: 0, disputa: 0 }
  let emAndamento = 0, perdidas = 0, descartadas = 0, semHistorico = 0

  for (const l of licitacoes) {
    const a = alcanceDaLicitacao(l, porLicitacao.get(String(l.id)) ?? [])
    if (a.semHistorico) semHistorico++
    alcance.cadastradas++
    if (a.preparacao) alcance.preparacao++
    if (a.disputa) alcance.disputa++
    if (a.etapa === 'vencida') alcance.vencida++
    if (a.etapa === 'perdida') perdidas++
    else if (a.etapa === 'descartada') { descartadas++; paradas[a.parada!]++ }
    else if (a.emAndamento) emAndamento++
  }

  let anterior: number | null = null
  const passos = PASSOS_FUNIL.map(p => {
    const quantidade = alcance[p.id]
    const taxa = anterior ? quantidade / anterior : null
    anterior = quantidade
    return { ...p, quantidade, taxa }
  })
  return { passos, emAndamento, perdidas, descartadas, paradas, semHistorico }
}

/** "42%", ou "—" sem base. */
export const porcento = (t: number | null) => (t === null ? '—' : `${Math.round(t * 100)}%`)
