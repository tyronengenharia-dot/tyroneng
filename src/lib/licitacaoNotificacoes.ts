// 2.089 · Central interna de notificações (migração 0068): regras da tela, sem acesso ao banco.
import { hojeBrasilia } from '@/lib/licitacaoTarefas'

export type TipoNotificacao = 'nova' | 'prazo' | 'alteracao' | 'resultado' | 'documento' | 'fonte' | 'aderencia' | 'contrato' | 'aviso'

export interface Notificacao {
  id: string
  tipo: TipoNotificacao
  titulo: string
  texto: string | null
  chave: string | null
  licitacao_id: string | null
  link: string | null
  criada_em: string
  lida_em: string | null
  arquivada_em: string | null
}

export const COLUNAS_NOTIFICACAO = 'id,tipo,titulo,texto,chave,licitacao_id,link,criada_em,lida_em,arquivada_em'
export const ENDERECO_NOTIFICACOES = '/admin/licitacao/notificacoes'
/** Quantas aparecem por vez na tela (as mais novas primeiro). */
export const LIMITE_NOTIFICACOES = 200

export const ROTULO_TIPO: Record<TipoNotificacao, string> = {
  nova: 'Oportunidade nova', prazo: 'Prazo próximo', alteracao: 'Alteração', resultado: 'Resultado',
  documento: 'Documento a vencer', fonte: 'Fonte de dados', aderencia: 'Alta aderência', contrato: 'Contrato', aviso: 'Aviso',
}

export type Visao = 'nao-lidas' | 'todas' | 'arquivadas'
export const VISOES: { id: Visao; nome: string }[] = [
  { id: 'nao-lidas', nome: 'Não lidas' }, { id: 'todas', nome: 'Todas' }, { id: 'arquivadas', nome: 'Arquivadas' },
]
export const lerVisao = (valor: unknown): Visao =>
  VISOES.some(v => v.id === valor) ? valor as Visao : 'nao-lidas'

/** Link interno da notificação, ou nada. O banco só aceita endereços da Central e do Acervo técnico; aqui a regra se repete
 *  para que um valor estranho nunca vire link (nem para outro site, nem com "//" ou "\"). */
export function linkSeguro(link: string | null | undefined): string | null {
  if (!link || link.length > 1000) return null
  // A Central e o Acervo técnico (aviso de documento a vencer, 0072); nada externo.
  return /^\/admin\/(licitacao|acervotecnico)(\/|\?|$)/.test(link) && !/[\\\s]|\/\//.test(link) ? link : null
}

/** Quando chegou, em horário de Brasília: "agora", "há 5 min", "hoje, 14:02", "ontem, 09:30" ou "03/12/2026". */
export function quandoChegou(criadaEm: string, agora = new Date()): string {
  const em = new Date(criadaEm)
  const minutos = Math.floor((agora.getTime() - em.getTime()) / 60_000)
  if (minutos < 1) return 'agora'
  if (minutos < 60) return `há ${minutos} min`
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(em)
  const dia = hojeBrasilia(em), hoje = hojeBrasilia(agora)
  if (dia === hoje) return `hoje, ${hora}`
  if (dia === hojeBrasilia(new Date(Date.parse(`${hoje}T12:00:00-03:00`) - 86_400_000))) return `ontem, ${hora}`
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(em)
}

/** Texto do sino: "Notificações" e, se houver, quantas não lidas (99+ acima de 99). */
export function rotuloSino(naoLidas: number | null): { curto: string | null; falado: string } {
  if (!naoLidas || naoLidas < 1) return { curto: null, falado: 'Notificações' }
  return { curto: naoLidas > 99 ? '99+' : String(naoLidas), falado: `Notificações, ${naoLidas} ${naoLidas === 1 ? 'não lida' : 'não lidas'}` }
}

export type AcaoNotificacao = 'lida' | 'nao-lida' | 'arquivar' | 'desarquivar'
export type MudancaNotificacao = { lida_em?: string | null; arquivada_em?: string | null }

/** O que cada botão grava. Arquivar também conta como lida (sem apagar a hora em que foi lida). */
export function mudancaPara(acao: AcaoNotificacao, n: Pick<Notificacao, 'lida_em'>, agora = new Date()): MudancaNotificacao {
  const em = agora.toISOString()
  if (acao === 'lida') return { lida_em: em }
  if (acao === 'nao-lida') return { lida_em: null }
  if (acao === 'arquivar') return { arquivada_em: em, lida_em: n.lida_em ?? em }
  return { arquivada_em: null }
}

type ConsultaUpdate = PromiseLike<{ error: unknown }> & {
  is(coluna: string, valor: null): ConsultaUpdate
  in(coluna: string, valores: string[]): ConsultaUpdate
}
type ClienteNotificacoes = { from(tabela: 'licitacao_notificacoes'): { update(m: MudancaNotificacao): ConsultaUpdate } }

/** Grava a mudança nas notificações indicadas, ou em todas as não lidas e não arquivadas de quem está logado
 *  (a regra do banco limita às próprias). */
export function salvarMudanca(cliente: ClienteNotificacoes, alvo: string[] | 'todas', mudanca: MudancaNotificacao) {
  const q = cliente.from('licitacao_notificacoes').update(mudanca)
  return alvo === 'todas' ? q.is('lida_em', null).is('arquivada_em', null) : q.in('id', alvo)
}

/** Evento que a tela da Central e o sino escutam para recontar depois de uma ação. */
export const EVENTO_NOTIFICACOES = 'licitacao:notificacoes'
