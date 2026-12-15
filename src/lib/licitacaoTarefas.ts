// 2.067 · Tarefas de cada licitação de Minhas licitações (migração 0054): prazo, ordem e mensagens, sem
// acesso a banco, para a tela e os testes. Datas de vencimento são dias (AAAA-MM-DD) no horário de Brasília.

export const LIMITE_TITULO_TAREFA = 300

export interface TarefaLinha {
  id: number
  titulo: string
  responsavel: string | null
  vence_em: string | null
  concluida_em: string | null
  concluida_por: string | null
  criada_por: string
  criada_em: string
}
export interface MembroEquipe { usuario: string; nome: string; papel: string }

export type SituacaoPrazo = 'atrasada' | 'hoje' | 'breve' | 'futura' | 'sem_prazo' | 'concluida'

/** Hoje (AAAA-MM-DD) em Brasília. */
export const hojeBrasilia = (agora = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(agora)

const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000)
const DIA_MES = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** Situação do prazo e o texto curto do selo: "Atrasada há 2 dias", "Vence hoje", "Vence amanhã", "Vence 18/12". */
export function prazoTarefa(t: Pick<TarefaLinha, 'vence_em' | 'concluida_em'>, hoje: string): { situacao: SituacaoPrazo; texto: string } {
  if (t.concluida_em) return { situacao: 'concluida', texto: 'Concluída' }
  if (!t.vence_em) return { situacao: 'sem_prazo', texto: 'Sem prazo' }
  const d = diasEntre(hoje, t.vence_em)
  if (d < 0) return { situacao: 'atrasada', texto: `Atrasada há ${-d} ${d === -1 ? 'dia' : 'dias'}` }
  if (d === 0) return { situacao: 'hoje', texto: 'Vence hoje' }
  if (d === 1) return { situacao: 'breve', texto: 'Vence amanhã' }
  return { situacao: d <= 3 ? 'breve' : 'futura', texto: `Vence ${DIA_MES(t.vence_em)}` }
}

/** Abertas primeiro, pelo vencimento (sem prazo no fim) e depois pela criação; concluídas, da mais recente. */
export function ordenarTarefas(tarefas: TarefaLinha[]): { abertas: TarefaLinha[]; concluidas: TarefaLinha[] } {
  const abertas = tarefas.filter(t => !t.concluida_em).sort((a, b) =>
    (a.vence_em ?? '9999-12-31').localeCompare(b.vence_em ?? '9999-12-31') || Date.parse(a.criada_em) - Date.parse(b.criada_em) || a.id - b.id)
  const concluidas = tarefas.filter(t => t.concluida_em).sort((a, b) => Date.parse(b.concluida_em!) - Date.parse(a.concluida_em!) || b.id - a.id)
  return { abertas, concluidas }
}

export function resumoTarefas(tarefas: TarefaLinha[], hoje: string): { abertas: number; atrasadas: number; concluidas: number } {
  const abertas = tarefas.filter(t => !t.concluida_em)
  return { abertas: abertas.length, atrasadas: abertas.filter(t => prazoTarefa(t, hoje).situacao === 'atrasada').length, concluidas: tarefas.length - abertas.length }
}

/** "Você" para quem vê, nome da equipe, "Sem responsável", ou "Fora da equipe" (perfil removido). */
export function nomeResponsavel(id: string | null, equipe: Map<string, string>, meuId: string | null): string {
  if (!id) return 'Sem responsável'
  if (id === meuId) return 'Você'
  return equipe.get(id) ?? 'Fora da equipe'
}

export function validarTarefa(titulo: string, venceEm: string): { ok: true; titulo: string; venceEm: string | null } | { ok: false; erro: string } {
  const limpo = titulo.trim()
  if (!limpo) return { ok: false, erro: 'Descreva a tarefa.' }
  if (limpo.length > LIMITE_TITULO_TAREFA) return { ok: false, erro: `Tarefa longa demais (até ${LIMITE_TITULO_TAREFA} caracteres).` }
  if (venceEm && !/^\d{4}-\d{2}-\d{2}$/.test(venceEm)) return { ok: false, erro: 'Data de vencimento inválida.' }
  return { ok: true, titulo: limpo, venceEm: venceEm || null }
}

export function mensagemErroTarefas(erro: { code?: string; message?: string } | null | undefined): string {
  if (!erro) return ''
  if (erro.code === '42P01' || erro.code === 'PGRST205' || erro.code === 'PGRST202' || erro.code === '42883')
    return 'Falta aplicar a migração 0054 no banco para guardar tarefas.'
  if (erro.code === '23514' && /responsável/i.test(erro.message ?? '')) return 'O responsável precisa ser alguém da equipe.'
  if (erro.code === '23514') return 'A tarefa precisa ter de 1 a 300 caracteres.'
  if (erro.code === '42501') return 'Sem permissão: apagar, só quem criou a tarefa ou um admin.'
  return 'Não foi possível salvar. Tente de novo.'
}

/** Tarefa aberta com o título da licitação, para o Painel, o Kanban e o Calendário. */
export interface TarefaAberta {
  id: number
  titulo: string
  responsavel: string | null
  vence_em: string | null
  licitacao_id: string
  licitacao: string
}

/** Tarefas abertas e atrasadas de cada licitação (cartão do Kanban). */
export function contarPorLicitacao(abertas: Pick<TarefaAberta, 'licitacao_id' | 'vence_em'>[], hoje: string): Map<string, { abertas: number; atrasadas: number }> {
  const m = new Map<string, { abertas: number; atrasadas: number }>()
  for (const t of abertas) {
    const c = m.get(String(t.licitacao_id)) ?? { abertas: 0, atrasadas: 0 }
    c.abertas++
    if (t.vence_em && t.vence_em < hoje) c.atrasadas++
    m.set(String(t.licitacao_id), c)
  }
  return m
}

/** Painel: atrasadas, as que vencem nos próximos 7 dias, as abertas de quem vê e a lista do que vence até lá
 *  (atrasadas primeiro), com no máximo `limite` itens. */
export function painelTarefas(abertas: TarefaAberta[], hoje: string, meuId: string | null, limite = 8) {
  const ate = new Date(Date.parse(`${hoje}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10)
  const comPrazo = abertas.filter(t => t.vence_em && t.vence_em <= ate)
    .sort((a, b) => a.vence_em!.localeCompare(b.vence_em!) || a.id - b.id)
  return {
    abertas: abertas.length,
    atrasadas: comPrazo.filter(t => t.vence_em! < hoje).length,
    semana: comPrazo.filter(t => t.vence_em! >= hoje).length,
    minhas: meuId ? abertas.filter(t => t.responsavel === meuId).length : 0,
    lista: comPrazo.slice(0, limite),
    restantes: Math.max(0, comPrazo.length - limite),
  }
}
