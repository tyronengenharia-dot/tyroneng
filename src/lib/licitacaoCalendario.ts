// 2.079–2.080 · Calendário de prazos da Central. Sem acesso a banco: recebe as linhas lidas e monta
// os dias, para ser testável. Datas sempre no calendário de Brasília (sem horário de verão desde 2019,
// por isso o deslocamento fixo de -03:00 nos limites da consulta).
import { filtroParaParams, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { paginaOportunidade } from '@/lib/licitacaoOportunidades'

export const ROTA_CALENDARIO = '/admin/licitacao/monitoramento/calendario'
export const VISTAS_CALENDARIO = { mes: 'Mês', semana: 'Semana', dia: 'Dia' } as const
export type VistaCalendario = keyof typeof VISTAS_CALENDARIO

export type TipoEvento = 'prazo' | 'abertura' | 'sessao' | 'entrega' | 'tarefa'
/** Três cores no máximo (validadas juntas no fundo escuro): sessão, entrega e tarefa, todas de Minhas
 *  licitações, dividem o laranja e se distinguem pelo rótulo escrito. */
export const TIPOS_EVENTO: Record<TipoEvento, { rotulo: string; curto: string; plural: string; cor: string; ordem: number }> = {
  sessao: { rotulo: 'Sessão pública (Minhas licitações)', curto: 'Sessão', plural: 'sessões', cor: '#e76624', ordem: 1 },
  entrega: { rotulo: 'Entrega da proposta (Minhas licitações)', curto: 'Entrega', plural: 'entregas', cor: '#e76624', ordem: 2 },
  tarefa: { rotulo: 'Vencimento de tarefa (Minhas licitações)', curto: 'Tarefa', plural: 'tarefas', cor: '#e76624', ordem: 2.5 },
  prazo: { rotulo: 'Fim do prazo de propostas', curto: 'Fim do prazo', plural: 'fins de prazo', cor: '#338ced', ordem: 3 },
  abertura: { rotulo: 'Início do recebimento de propostas', curto: 'Início', plural: 'inícios', cor: '#00a888', ordem: 4 },
}

export interface OportunidadeCalendario {
  chave: string
  objeto: string | null
  orgao: string | null
  municipio_unidade: string | null
  modalidade: string | null
  valor_estimado: number | string | null
  abertura_em: string | null
  encerramento_em: string | null
  situacao: string | null
}
export interface LicitacaoCalendario {
  id: string
  titulo: string
  orgao: string | null
  status: string
  data_entrega: string | null
  data_disputa: string | null
  hora_disputa: string | null
  oportunidade_chave?: string | null
}
/** 2.067 · Tarefa aberta com vencimento (0054). */
export interface TarefaCalendario {
  id: number
  titulo: string
  vence_em: string
  licitacao_id: string
  licitacao: string
  /** Nome do responsável já resolvido ("Você", nome da equipe) ou null. */
  responsavel: string | null
}
export interface EventoCalendario {
  tipo: TipoEvento
  dia: string
  hora: string | null
  titulo: string
  orgao: string | null
  detalhe: string | null
  valor: number | null
  href: string
  /** Situação oficial (oportunidades) ou status (Minhas licitações). */
  situacao: string | null
}

const DIA = /^\d{4}-\d{2}-\d{2}$/
const valido = (d: string) => DIA.test(d) && !Number.isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d
const brasilia = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** Dia (AAAA-MM-DD) e hora (HH:MM) em Brasília de um instante. */
export function emBrasilia(instante: string): { dia: string; hora: string } {
  const [dia, hora] = brasilia.format(new Date(instante)).split(' ')
  return { dia, hora }
}
export function somarDias(dia: string, n: number) {
  const d = new Date(dia + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
/** 0 = domingo. */
const diaDaSemana = (dia: string) => new Date(dia + 'T12:00:00Z').getUTCDay()
/** Início do dia em Brasília, para filtrar timestamptz. */
export const inicioEmBrasilia = (dia: string) => `${dia}T00:00:00-03:00`

export function lerCalendario(params: Record<string, string | string[] | undefined>, hoje: string): { vista: VistaCalendario; data: string } {
  const um = (k: string) => { const v = params[k]; return (Array.isArray(v) ? v[0] : v ?? '').trim() }
  const vista = um('vista') in VISTAS_CALENDARIO ? um('vista') as VistaCalendario : 'mes'
  const data = valido(um('data')) ? um('data') : hoje
  return { vista, data }
}

/** Dias exibidos (semanas inteiras de domingo a sábado no mês) e o intervalo [inicio, fim) da consulta. */
export function intervalo(vista: VistaCalendario, data: string): { dias: string[]; inicio: string; fim: string } {
  let inicio: string, quantos: number
  if (vista === 'dia') { inicio = data; quantos = 1 }
  else if (vista === 'semana') { inicio = somarDias(data, -diaDaSemana(data)); quantos = 7 }
  else {
    const primeiro = data.slice(0, 8) + '01'
    inicio = somarDias(primeiro, -diaDaSemana(primeiro))
    const ultimo = somarDias(navegar('mes', primeiro, 1), -1)
    const fimGrade = somarDias(ultimo, 6 - diaDaSemana(ultimo))
    quantos = Math.round((Date.parse(fimGrade) - Date.parse(inicio)) / 86_400_000) + 1
  }
  const dias = Array.from({ length: quantos }, (_, i) => somarDias(inicio, i))
  return { dias, inicio, fim: somarDias(dias[dias.length - 1], 1) }
}

/** Data de destino ao avançar ou voltar um período. No mês, vai ao dia 1. */
export function navegar(vista: VistaCalendario, data: string, passo: 1 | -1): string {
  if (vista === 'dia') return somarDias(data, passo)
  if (vista === 'semana') return somarDias(data, 7 * passo)
  const ano = Number(data.slice(0, 4)), mes = Number(data.slice(5, 7)) - 1 + passo
  const d = new Date(Date.UTC(ano, mes, 1, 12))
  return d.toISOString().slice(0, 10)
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
export const ROTULOS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const dm = (d: string) => `${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1]}`

export function tituloPeriodo(vista: VistaCalendario, data: string): string {
  if (vista === 'mes') return `${MESES[Number(data.slice(5, 7)) - 1]} de ${data.slice(0, 4)}`
  if (vista === 'dia') return `${SEMANA[diaDaSemana(data)]}, ${dm(data)} de ${data.slice(0, 4)}`
  const { dias } = intervalo('semana', data)
  const [a, b] = [dias[0], dias[6]]
  return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))} a ${dm(b)} de ${b.slice(0, 4)}`
    : `${dm(a)}${a.slice(0, 4) === b.slice(0, 4) ? '' : ` de ${a.slice(0, 4)}`} a ${dm(b)} de ${b.slice(0, 4)}`
}

/** Endereço do calendário com o filtro comum; sem filtro, `todas=1` (sem nada, a tela abre no padrão). */
export function linkCalendario(filtro: FiltroLicitacoes, vista: { vista?: VistaCalendario; data?: string } = {}) {
  const extras: Record<string, string> = {}
  if (vista.vista && vista.vista !== 'mes') extras.vista = vista.vista
  if (vista.data) extras.data = vista.data
  const p = filtroParaParams(filtro, extras)
  if (![...p.keys()].some(k => k !== 'vista' && k !== 'data')) p.set('todas', '1')
  return `${ROTA_CALENDARIO}?${p}`
}

const numero = (v: number | string | null) => (v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
const hhmm = (h: string | null) => (h && /^\d{1,2}:\d{2}/.test(h.trim()) ? h.trim().padStart(5, '0').slice(0, 5) : null)

/** Eventos por dia dentro de [inicio, fim), em ordem de hora (sem hora por último) e tipo. */
export function montarEventos(oportunidades: OportunidadeCalendario[], minhas: LicitacaoCalendario[], inicio: string, fim: string,
  tarefas: TarefaCalendario[] = []) {
  const eventos: EventoCalendario[] = []
  const dentro = (d: string) => d >= inicio && d < fim
  for (const o of oportunidades) {
    const comum = { titulo: o.objeto?.trim() || 'Objeto não informado', orgao: o.orgao, valor: numero(o.valor_estimado), href: paginaOportunidade(o.chave, 'prazos'), situacao: o.situacao,
      detalhe: [o.modalidade, o.municipio_unidade].filter(Boolean).join(' · ') || null }
    for (const [tipo, quando] of [['prazo', o.encerramento_em], ['abertura', o.abertura_em]] as const) {
      if (!quando) continue
      const { dia, hora } = emBrasilia(quando)
      if (dentro(dia)) eventos.push({ tipo, dia, hora, ...comum })
    }
  }
  for (const l of minhas) {
    const comum = { titulo: l.titulo?.trim() || 'Sem título', orgao: l.orgao, valor: null, href: `/admin/licitacao/minhas?id=${encodeURIComponent(l.id)}`, situacao: l.status, detalhe: null }
    const disputa = l.data_disputa?.slice(0, 10) ?? null, entrega = l.data_entrega?.slice(0, 10) ?? null
    if (disputa && DIA.test(disputa) && dentro(disputa)) eventos.push({ tipo: 'sessao', dia: disputa, hora: hhmm(l.hora_disputa), ...comum })
    // Entrega no mesmo dia da sessão é o mesmo compromisso (é assim que "Levar para Minhas licitações" preenche).
    if (entrega && DIA.test(entrega) && dentro(entrega) && entrega !== disputa) eventos.push({ tipo: 'entrega', dia: entrega, hora: null, ...comum })
  }
  for (const t of tarefas) {
    const dia = t.vence_em?.slice(0, 10)
    if (!dia || !DIA.test(dia) || !dentro(dia)) continue
    eventos.push({ tipo: 'tarefa', dia, hora: null, titulo: t.titulo?.trim() || 'Tarefa', orgao: t.licitacao || null,
      detalhe: t.responsavel ? `Responsável: ${t.responsavel}` : 'Sem responsável', valor: null,
      href: `/admin/licitacao/minhas?id=${encodeURIComponent(t.licitacao_id)}`, situacao: null })
  }
  eventos.sort((a, b) => a.dia.localeCompare(b.dia) || TIPOS_EVENTO[a.tipo].ordem - TIPOS_EVENTO[b.tipo].ordem
    || (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.titulo.localeCompare(b.titulo, 'pt-BR'))
  const porDia = new Map<string, EventoCalendario[]>()
  for (const e of eventos) porDia.set(e.dia, [...(porDia.get(e.dia) ?? []), e])
  return porDia
}

/** Quantos eventos de cada tipo, na ordem de exibição; só os tipos presentes. */
export function contarTipos(eventos: EventoCalendario[]): { tipo: TipoEvento; quantidade: number }[] {
  const c = new Map<TipoEvento, number>()
  for (const e of eventos) c.set(e.tipo, (c.get(e.tipo) ?? 0) + 1)
  return (Object.keys(TIPOS_EVENTO) as TipoEvento[]).sort((a, b) => TIPOS_EVENTO[a].ordem - TIPOS_EVENTO[b].ordem)
    .filter(t => c.has(t)).map(tipo => ({ tipo, quantidade: c.get(tipo)! }))
}
