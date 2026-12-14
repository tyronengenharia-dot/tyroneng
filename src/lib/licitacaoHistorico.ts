// 2.066, 2.071 · Histórico de cada licitação de Minhas licitações: as movimentações de etapa (0051) e as
// notas e decisões internas (0053), numa linha do tempo só, da mais recente para a mais antiga. Sem acesso
// a banco, para a tela e os testes.
import { rotuloEtapa } from '@/lib/licitacaoKanban'

export const LIMITE_NOTA = 4000
export type TipoNota = 'nota' | 'decisao'
export const TIPOS_NOTA: Record<TipoNota, string> = { nota: 'Nota', decisao: 'Decisão' }

export interface MovimentacaoLinha { id: number; de: string | null; para: string; motivo: string | null; autor: string | null; em: string }
export interface NotaLinha { id: number; tipo: TipoNota; texto: string; autor: string; criada_em: string; editada_em: string | null }

export type ItemHistorico =
  | { tipo: 'movimentacao'; chave: string; em: string; autor: string; deMim: boolean; texto: string; motivo: string | null }
  | { tipo: 'nota'; chave: string; em: string; autor: string; deMim: boolean; id: number; tipoNota: TipoNota; texto: string; editadaEm: string | null }

/** "Cadastrada em Em análise" no primeiro registro; depois "De X para Y". */
export function descreverMovimentacao(m: Pick<MovimentacaoLinha, 'de' | 'para'>): string {
  return m.de ? `De ${rotuloEtapa(m.de)} para ${rotuloEtapa(m.para)}` : `Cadastrada em ${rotuloEtapa(m.para)}`
}

/** Nome de quem escreveu ou moveu; "Você" para quem está vendo; sem autor (sistema), "Sistema". */
export function nomeAutor(autor: string | null, nomes: Map<string, string>, meuId: string | null): string {
  if (!autor) return 'Sistema'
  if (autor === meuId) return 'Você'
  return nomes.get(autor) ?? 'Alguém da equipe'
}

export function montarHistorico(movimentacoes: MovimentacaoLinha[], notas: NotaLinha[], nomes: Map<string, string>,
  meuId: string | null): ItemHistorico[] {
  const itens: ItemHistorico[] = [
    ...movimentacoes.map(m => ({ tipo: 'movimentacao' as const, chave: `m${m.id}`, em: m.em, autor: nomeAutor(m.autor, nomes, meuId),
      deMim: !!meuId && m.autor === meuId, texto: descreverMovimentacao(m), motivo: m.motivo })),
    ...notas.map(n => ({ tipo: 'nota' as const, chave: `n${n.id}`, em: n.criada_em, autor: nomeAutor(n.autor, nomes, meuId),
      deMim: !!meuId && n.autor === meuId, id: n.id, tipoNota: n.tipo, texto: n.texto, editadaEm: n.editada_em })),
  ]
  // Mais recente primeiro; no mesmo instante, a nota acima e, entre iguais, a gravada por último.
  const ordem = (i: ItemHistorico) => (i.tipo === 'nota' ? 1e15 : 0) + Number(i.chave.slice(1))
  return itens.sort((a, b) => Date.parse(b.em) - Date.parse(a.em) || ordem(b) - ordem(a))
}

const DATA_HORA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
/** "14/12/2026, 17:54", no horário de Brasília. */
export const formatarQuando = (iso: string) => DATA_HORA.format(new Date(iso))

/** Texto da nota pronto para gravar, ou a razão de não gravar. */
export function validarNota(texto: string): { ok: true; texto: string } | { ok: false; erro: string } {
  const limpo = texto.trim()
  if (!limpo) return { ok: false, erro: 'Escreva a nota antes de salvar.' }
  if (limpo.length > LIMITE_NOTA) return { ok: false, erro: `Nota longa demais (até ${LIMITE_NOTA} caracteres).` }
  return { ok: true, texto: limpo }
}

/** Erros do banco ao ler ou gravar notas. */
export function mensagemErroNotas(erro: { code?: string; message?: string } | null | undefined): string {
  if (!erro) return ''
  if (erro.code === '42P01' || erro.code === 'PGRST205' || erro.code === 'PGRST202' || erro.code === '42883')
    return 'Falta aplicar a migração 0053 no banco para guardar notas e decisões.'
  if (erro.code === '42501') return 'Sem permissão: só quem escreveu edita a nota; apagar, quem escreveu ou um admin.'
  if (erro.code === '23514') return 'A nota precisa ter de 1 a 4000 caracteres.'
  return 'Não foi possível salvar. Tente de novo.'
}
