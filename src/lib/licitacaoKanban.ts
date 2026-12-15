// 2.069, 2.070, 2.038 · Kanban da Central: as 14 etapas do fluxo (decisão da Tyron, 14/12/2026) e os
// três resultados. Regras iguais às da migração 0051 (status antigo derivado da etapa), sem acesso a
// banco, para a tela e os testes. "Nova" e "Favoritada" também recebem as oportunidades da pesquisa que
// ainda não foram levadas para Minhas licitações.
import { filtroParaParams, type FiltroLicitacoes, type SituacaoInterna } from '@/lib/licitacaoFiltros'

export const ROTA_KANBAN = '/admin/licitacao/monitoramento/kanban'

export type Etapa =
  | 'nova' | 'favoritada' | 'em_analise' | 'aguardando_decisao' | 'analise_tecnica' | 'analise_financeira'
  | 'documentacao' | 'orcamento' | 'proposta_preparada' | 'proposta_enviada' | 'em_disputa' | 'em_habilitacao'
  | 'em_recurso' | 'aguardando_resultado' | 'vencida' | 'perdida' | 'descartada'

type Situacao = 'analise' | 'preparacao' | 'enviada' | 'ganhou' | 'perdeu'
/** Fase do fluxo, para agrupar as colunas por cor no topo. */
export type Fase = 'entrada' | 'analise' | 'preparacao' | 'disputa' | 'resultado'

export const ETAPAS: { id: Etapa; rotulo: string; fase: Fase; status: Situacao }[] = [
  { id: 'nova', rotulo: 'Nova oportunidade', fase: 'entrada', status: 'analise' },
  { id: 'favoritada', rotulo: 'Favoritada', fase: 'entrada', status: 'analise' },
  { id: 'em_analise', rotulo: 'Em análise', fase: 'analise', status: 'analise' },
  { id: 'aguardando_decisao', rotulo: 'Aguardando decisão', fase: 'analise', status: 'analise' },
  { id: 'analise_tecnica', rotulo: 'Análise técnica', fase: 'analise', status: 'analise' },
  { id: 'analise_financeira', rotulo: 'Análise financeira', fase: 'analise', status: 'analise' },
  { id: 'documentacao', rotulo: 'Preparação de documentação', fase: 'preparacao', status: 'preparacao' },
  { id: 'orcamento', rotulo: 'Elaboração de orçamento', fase: 'preparacao', status: 'preparacao' },
  { id: 'proposta_preparada', rotulo: 'Proposta preparada', fase: 'preparacao', status: 'preparacao' },
  { id: 'proposta_enviada', rotulo: 'Proposta enviada', fase: 'disputa', status: 'enviada' },
  { id: 'em_disputa', rotulo: 'Em disputa', fase: 'disputa', status: 'enviada' },
  { id: 'em_habilitacao', rotulo: 'Em habilitação', fase: 'disputa', status: 'enviada' },
  { id: 'em_recurso', rotulo: 'Em recurso', fase: 'disputa', status: 'enviada' },
  { id: 'aguardando_resultado', rotulo: 'Aguardando resultado', fase: 'disputa', status: 'enviada' },
  { id: 'vencida', rotulo: 'Vencida', fase: 'resultado', status: 'ganhou' },
  { id: 'perdida', rotulo: 'Perdida', fase: 'resultado', status: 'perdeu' },
  { id: 'descartada', rotulo: 'Descartada', fase: 'resultado', status: 'perdeu' },
]
export const FASES: Record<Fase, string> = {
  entrada: 'Entrada', analise: 'Análise', preparacao: 'Preparação da proposta', disputa: 'Disputa', resultado: 'Resultado',
}
const POR_ID = new Map(ETAPAS.map(e => [e.id, e]))
export const ehEtapa = (v: unknown): v is Etapa => typeof v === 'string' && POR_ID.has(v as Etapa)
export const rotuloEtapa = (e: string | null | undefined) => (e && POR_ID.get(e as Etapa)?.rotulo) || 'Sem etapa'
/** 2.050 · Opção do filtro de situação interna de cada etapa: a fase; no resultado, a própria etapa (mesma regra da 0064). */
export const situacaoInternaDaEtapa = (e: Etapa): SituacaoInterna => {
  const { fase } = POR_ID.get(e)!
  return fase === 'resultado' ? e as SituacaoInterna : fase
}
/** Mesma regra de licitacao_status_da_etapa (0051). */
export const statusDaEtapa = (e: Etapa): Situacao => POR_ID.get(e)!.status
/** Mesma regra de licitacao_etapa_do_status (0051): a primeira etapa da situação antiga. */
export function etapaDoStatus(status: string | null | undefined): Etapa {
  return ({ analise: 'em_analise', preparacao: 'documentacao', enviada: 'proposta_enviada', ganhou: 'vencida', perdeu: 'perdida' } as const)[
    status as Situacao] ?? 'em_analise'
}

/** Cartão de uma licitação de Minhas licitações. */
export interface CartaoRegistro {
  tipo: 'registro'
  id: string
  etapa: Etapa
  etapaDesde: string | null
  titulo: string
  orgao: string | null
  valor: number | null
  entrega: string | null
  disputa: string | null
  responsavel: string | null
  pendencias: number
  /** 2.067 · Tarefas abertas e atrasadas (0054); zero antes dela. */
  tarefas?: { abertas: number; atrasadas: number }
  oportunidade: string | null
}
/** Cartão de uma oportunidade da pesquisa ainda fora de Minhas licitações (só em Nova e Favoritada). */
export interface CartaoOportunidade {
  tipo: 'oportunidade'
  chave: string
  etapa: 'nova' | 'favoritada'
  titulo: string
  orgao: string | null
  valor: number | null
  prazo: string | null
  municipio: string | null
}
export type Cartao = CartaoRegistro | CartaoOportunidade
export const idCartao = (c: Cartao) => (c.tipo === 'registro' ? `r:${c.id}` : `o:${c.chave}`)

/** O que mover um cartão faz. Oportunidade entre Nova e Favoritada só marca ou desmarca a favorita;
 *  para qualquer outra etapa, vai para Minhas licitações (uma vez só) e então para a etapa. */
export type Acao =
  | { tipo: 'nada' }
  | { tipo: 'favoritar' | 'desfavoritar'; chave: string }
  | { tipo: 'levar'; chave: string; para: Etapa }
  | { tipo: 'mover'; id: string; de: Etapa; para: Etapa; pedeMotivo: boolean }
export function acaoDeMover(c: Cartao, para: Etapa): Acao {
  if (c.etapa === para) return { tipo: 'nada' }
  if (c.tipo === 'oportunidade') {
    if (para === 'favoritada') return { tipo: 'favoritar', chave: c.chave }
    if (para === 'nova') return { tipo: 'desfavoritar', chave: c.chave }
    return { tipo: 'levar', chave: c.chave, para }
  }
  return { tipo: 'mover', id: c.id, de: c.etapa, para, pedeMotivo: para === 'descartada' }
}

/** Dias inteiros na etapa (Brasília não importa aqui: é tempo decorrido). */
export function diasNaEtapa(desde: string | null, agora = Date.now()): number | null {
  const t = desde ? Date.parse(desde) : NaN
  return Number.isFinite(t) ? Math.max(0, Math.floor((agora - t) / 86_400_000)) : null
}

export function linkKanban(filtro: FiltroLicitacoes): string {
  const p = filtroParaParams(filtro)
  if (![...p.keys()].length) p.set('todas', '1')
  return `${ROTA_KANBAN}?${p.toString()}`
}

/** Mensagem do banco para quem move: conflito (outra pessoa moveu), motivo, acesso. */
export function mensagemErroMover(erro: { code?: string; message?: string } | null | undefined): string {
  if (!erro) return ''
  if (erro.code === 'PT409' || erro.code === '40001') {
    const etapa = /"([a-z_]+)"/.exec(erro.message ?? '')?.[1]
    return `Outra pessoa já moveu esta licitação${etapa ? ` para "${rotuloEtapa(etapa)}"` : ''}. O quadro foi atualizado.`
  }
  if (erro.code === 'PGRST202' || erro.code === '42883') return 'Falta aplicar a migração 0051 no banco para mover entre etapas.'
  if (erro.code === '42501') return 'Sem permissão para mover esta licitação.'
  if (erro.code === '22023' && erro.message) return erro.message
  return 'Não foi possível mover. Tente de novo.'
}
