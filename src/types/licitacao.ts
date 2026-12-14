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
  /** 2.068 · Oportunidade da procura que originou o cadastro (migração 0044). */
  oportunidadeChave: string | null
  /** 2.069 · Etapa do Kanban (migração 0051); ausente antes dela. O status acima é derivado dela. */
  etapa?: string | null
  /** Desde quando está na etapa atual. */
  etapaDesde?: string | null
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
