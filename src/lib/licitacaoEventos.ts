// 1.039 / 2.091 · Tipos e textos das alterações de certames, sem JSX: servem ao componente EventosLicitacao
// e ao robô dos avisos (licitacaoAlertas), que roda nas rotas de coleta.

export type TipoEvento = 'suspensão' | 'revogação' | 'anulação' | 'reabertura' | 'retificação'
export interface MudancaEvento { campo: string; anterior: string | number; novo: string | number }
export interface DocumentoAto { acao: string; tipo: string | null; titulo: string | null; url: string | null }
export interface EventoLicitacao {
  id: number
  chave: string
  fonte: string
  tipo: TipoEvento
  mudancas: MudancaEvento[]
  ocorrido_em: string
  ato: { data?: string; tipo?: string; justificativa?: string | null; sistema?: string | null; documentos?: DocumentoAto[] } | null
  ato_consultado_em: string | null
  favorito: boolean
  objeto: string | null
  orgao: string | null
  localidade: string | null
  modalidade: string | null
  situacao: string | null
  encerramento_em: string | null
  link: string | null
}

const CAMPO: Record<string, string> = {
  situacao: 'Situação', prazo: 'Prazo de propostas', abertura: 'Abertura', valor: 'Valor estimado', objeto: 'Objeto',
}
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' })
export const diaHora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Data do PNCP (Brasília, sem fuso) ou instante ISO, para leitura. */
export function quandoLegivel(texto: string | null | undefined) {
  if (!texto) return '—'
  const semFuso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(texto)
  const t = Date.parse(semFuso ? texto + '-03:00' : /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto + 'T12:00:00-03:00' : texto)
  if (Number.isNaN(t)) return texto
  return (/^\d{4}-\d{2}-\d{2}$/.test(texto) ? dia : diaHora).format(t)
}

function valorLegivel(campo: string, valor: string | number) {
  if (campo === 'valor') return typeof valor === 'number' ? moeda.format(valor) : String(valor)
  if (campo === 'prazo' || campo === 'abertura') return quandoLegivel(String(valor))
  return String(valor)
}

/** Uma linha por campo alterado: "Prazo de propostas: 10/12/2026 10:00 → 17/12/2026 10:00". */
export function resumoMudancas(mudancas: MudancaEvento[]) {
  return mudancas.map(m => `${CAMPO[m.campo] ?? m.campo}: ${valorLegivel(m.campo, m.anterior)} → ${valorLegivel(m.campo, m.novo)}`)
}
