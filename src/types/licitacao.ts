export type LicitacaoStatus =
  | 'analise'
  | 'preparacao'
  | 'enviada'
  | 'ganhou'
  | 'perdeu'

export type ChecklistStatus =
  | 'pendente'
  | 'andamento'
  | 'concluido'

export type ChecklistCategoria =
  | 'Documentação'
  | 'Técnico'
  | 'Jurídico'
  | 'Financeiro'
  | 'Habilitação'
  | 'Proposta'
  | 'Outro'

export interface ChecklistItem {
  descricao?: string
  observacao?: string
  id: string
  categoria: ChecklistCategoria
  nome: string
  status: ChecklistStatus
  responsavel?: string
}

export interface Licitacao {
  id: string
  titulo: string
  orgao: string
  local: string
  valorEstimado: number
  dataEntrega: string
  status: LicitacaoStatus
  modalidade: string
  processo: string
  lote: string
  plataforma: string
  dataDisputa: string
  horaDisputa: string
  responsavel: string
  observacoes: string
  /** 2.018 · Valor da proposta que a Tyron apresentou. */
  valorProposta: number | null
  /** 2.019 · Valor assinado no contrato, quando ganha. */
  valorContratado: number | null
  /** Data do resultado (AAAA-MM-DD), quando ganha ou perdida. */
  resultadoEm: string
  checklist: ChecklistItem[]
}

export interface LicitacaoFormData {
  titulo: string
  orgao: string
  local: string
  valorEstimado: number
  dataEntrega: string
  modalidade: string
  processo: string
  lote: string
  plataforma: string
  dataDisputa: string
  horaDisputa: string
  responsavel: string
  observacoes: string
  valorProposta: number | null
  valorContratado: number | null
  resultadoEm: string
}
