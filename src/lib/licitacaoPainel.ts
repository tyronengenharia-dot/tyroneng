// Painel da Central de Licitações: contas sobre "Minhas licitações" (tabela licitacoes e checklist).
// Sem acesso a banco: recebe as linhas e a data de hoje em Brasília, para ser testável.

export type StatusLicitacao = 'analise' | 'preparacao' | 'enviada' | 'ganhou' | 'perdeu'

export interface LinhaLicitacao {
  id: string
  titulo: string
  orgao: string | null
  valor_estimado: number | string | null
  data_entrega: string | null
  data_disputa: string | null
  hora_disputa: string | null
  status: StatusLicitacao | string
  responsavel: string | null
  /** Migração 0043; ausentes antes dela. */
  valor_proposta?: number | string | null
  valor_contratado?: number | string | null
  resultado_em?: string | null
  /** Migração 0051: etapa do Kanban. Descartada tem status "perdeu", mas não foi disputada. */
  etapa?: string | null
}
export interface LinhaChecklist { licitacao_id: string; status: string }

export const STATUS: Record<StatusLicitacao, { rotulo: string; cor: string }> = {
  analise: { rotulo: 'Em análise', cor: 'bg-sky-400' },
  preparacao: { rotulo: 'Preparando proposta', cor: 'bg-amber-400' },
  enviada: { rotulo: 'Proposta enviada', cor: 'bg-violet-400' },
  ganhou: { rotulo: 'Ganha', cor: 'bg-emerald-400' },
  perdeu: { rotulo: 'Perdida', cor: 'bg-zinc-500' },
}
const EM_ANDAMENTO = ['analise', 'preparacao', 'enviada']

export interface Compromisso {
  licitacao: LinhaLicitacao
  tipo: 'Entrega da proposta' | 'Disputa'
  data: string
  hora: string | null
  dias: number
  pendencias: number
}
export interface Urgencia { licitacao: LinhaLicitacao; motivo: string; gravidade: 'atraso' | 'atencao'; data: string | null }

export interface ResumoPainel {
  total: number
  porStatus: Record<StatusLicitacao, number>
  emAndamento: number
  valorEmDisputa: number
  ganhas: number
  /** Soma do valor contratado das ganhas que o têm (2.019). */
  valorContratado: number
  /** Ganhas sem valor contratado e a soma do estimado delas. */
  ganhasSemContrato: number
  estimadoSemContrato: number
  /** Propostas apresentadas: enviadas, ganhas e perdidas (2.018). */
  propostas: number
  valorPropostas: number
  propostasSemValor: number
  perdidas: number
  /** Descartadas no Kanban (0051): não entram em perdidas nem na taxa de êxito. */
  descartadas: number
  taxaExito: number | null
  semana: Compromisso[]
  urgencias: Urgencia[]
}

const valor = (l: LinhaLicitacao) => Number(l.valor_estimado) || 0
const informado = (v: number | string | null | undefined) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))
const dia = (texto: string | null) => (texto && /^\d{4}-\d{2}-\d{2}/.test(texto) ? texto.slice(0, 10) : null)
/** Dias entre duas datas AAAA-MM-DD (positivo se `data` é depois de `hoje`). */
export const diasEntre = (hoje: string, data: string) =>
  Math.round((Date.parse(data + 'T12:00:00Z') - Date.parse(hoje + 'T12:00:00Z')) / 86_400_000)

/** Data de hoje (AAAA-MM-DD) em Brasília. */
export const hojeBrasilia = (agora = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(agora)

export function resumirLicitacoes(linhas: LinhaLicitacao[], checklist: LinhaChecklist[], hoje: string): ResumoPainel {
  const porStatus = { analise: 0, preparacao: 0, enviada: 0, ganhou: 0, perdeu: 0 } as Record<StatusLicitacao, number>
  // Descartada (0051) fica com status "perdeu", mas não houve proposta: fora de perdidas, propostas e êxito.
  const descartada = (l: LinhaLicitacao) => l.etapa === 'descartada'
  for (const l of linhas) if (l.status in porStatus && !descartada(l)) porStatus[l.status as StatusLicitacao]++
  const andamento = linhas.filter(l => EM_ANDAMENTO.includes(l.status))
  const ganhas = linhas.filter(l => l.status === 'ganhou')
  const pendencias = new Map<string, number>()
  for (const c of checklist) if (c.status !== 'concluido') pendencias.set(c.licitacao_id, (pendencias.get(c.licitacao_id) ?? 0) + 1)

  const compromissos: Compromisso[] = []
  const urgencias: Urgencia[] = []
  for (const l of andamento) {
    const pend = pendencias.get(l.id) ?? 0
    const entrega = dia(l.data_entrega), disputa = dia(l.data_disputa)
    // A entrega da proposta só importa até a proposta ser enviada; a disputa, até o resultado.
    if (entrega && l.status !== 'enviada') compromissos.push({ licitacao: l, tipo: 'Entrega da proposta', data: entrega, hora: null, dias: diasEntre(hoje, entrega), pendencias: pend })
    if (disputa) compromissos.push({ licitacao: l, tipo: 'Disputa', data: disputa, hora: l.hora_disputa || null, dias: diasEntre(hoje, disputa), pendencias: pend })
    if (!entrega && !disputa) urgencias.push({ licitacao: l, motivo: 'Sem data de entrega nem de disputa cadastrada', gravidade: 'atencao', data: null })
  }
  for (const c of compromissos) {
    const { licitacao: l } = c
    if (c.dias < 0 && c.tipo === 'Entrega da proposta')
      urgencias.push({ licitacao: l, motivo: `Entrega da proposta era ${c.dias === -1 ? 'ontem' : `há ${-c.dias} dias`} e a proposta não consta como enviada`, gravidade: 'atraso', data: c.data })
    else if (c.dias < 0)
      urgencias.push({ licitacao: l, motivo: `Disputa ${c.dias === -1 ? 'foi ontem' : `foi há ${-c.dias} dias`}: registrar o resultado`, gravidade: 'atencao', data: c.data })
    else if (c.dias <= 2)
      urgencias.push({ licitacao: l, motivo: `${c.tipo} ${c.dias === 0 ? 'hoje' : c.dias === 1 ? 'amanhã' : 'em 2 dias'}` +
        (c.pendencias ? ` com ${c.pendencias} ${c.pendencias === 1 ? 'item pendente' : 'itens pendentes'} no checklist` : ''),
        gravidade: c.pendencias || c.dias === 0 ? 'atraso' : 'atencao', data: c.data })
  }
  for (const l of ganhas) if (!informado(l.valor_contratado))
    urgencias.push({ licitacao: l, motivo: 'Ganha sem valor contratado: informar para o valor ganho do Painel', gravidade: 'atencao', data: dia(l.resultado_em ?? null) })
  const ordemGravidade = { atraso: 0, atencao: 1 }
  // Mais grave primeiro; na mesma gravidade, a data mais antiga primeiro e as sem data no fim.
  urgencias.sort((a, b) => ordemGravidade[a.gravidade] - ordemGravidade[b.gravidade] || (a.data ?? '9999').localeCompare(b.data ?? '9999'))
  const decididas = porStatus.ganhou + porStatus.perdeu
  const comContrato = ganhas.filter(l => informado(l.valor_contratado))
  const semContrato = ganhas.filter(l => !informado(l.valor_contratado))
  const apresentadas = linhas.filter(l => ['enviada', 'ganhou', 'perdeu'].includes(l.status) && !descartada(l))
  return {
    total: linhas.length,
    porStatus,
    emAndamento: andamento.length,
    valorEmDisputa: andamento.reduce((s, l) => s + valor(l), 0),
    ganhas: ganhas.length,
    valorContratado: comContrato.reduce((s, l) => s + Number(l.valor_contratado), 0),
    ganhasSemContrato: semContrato.length,
    estimadoSemContrato: semContrato.reduce((s, l) => s + valor(l), 0),
    propostas: apresentadas.length,
    valorPropostas: apresentadas.filter(l => informado(l.valor_proposta)).reduce((s, l) => s + Number(l.valor_proposta), 0),
    propostasSemValor: apresentadas.filter(l => !informado(l.valor_proposta)).length,
    perdidas: porStatus.perdeu,
    descartadas: linhas.filter(descartada).length,
    taxaExito: decididas ? porStatus.ganhou / decididas : null,
    semana: compromissos.filter(c => c.dias >= 0 && c.dias <= 7)
      .sort((a, b) => a.data.localeCompare(b.data) || (a.hora ?? '').localeCompare(b.hora ?? '')),
    urgencias,
  }
}

/** "Hoje", "Amanhã" ou "qua., 16/12". */
export function rotuloDia(hoje: string, data: string): string {
  const d = diasEntre(hoje, data)
  if (d === 0) return 'Hoje'
  if (d === 1) return 'Amanhã'
  const quando = new Date(data + 'T12:00:00Z')
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit' }).format(quando)
}

export const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
/** R$ 1,2 mi · R$ 350 mil · R$ 900 */
export function reaisCurto(n: number): string {
  if (n >= 1e6) return `R$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (n >= 1e3) return `R$ ${Math.round(n / 1e3).toLocaleString('pt-BR')} mil`
  return reais(n)
}
