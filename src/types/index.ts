// ─── OBRA ────────────────────────────────────────────────────────────────────

/** Situação da obra (mig 0067). Rótulos e cores em src/lib/obraStatus.ts. */
export type ObraStatus = 'orcamento' | 'a_iniciar' | 'andamento' | 'pausada' | 'atrasada' | 'concluida' | 'cancelada'

/** Dados do contrato da obra (persistidos em obras.contrato jsonb — mig 0014). Usados na capa do PDF de cronograma. */
export type ObraContrato = {
  numero?: string
  objeto?: string
  contratante?: string
  contratada?: string
  local?: string
  valor?: number
  dataAssinatura?: string // 'YYYY-MM-DD'
}

export type Obra = {
  id: string
  name: string
  client: string
  location: string
  /** Valor de venda. Opcional enquanto a obra está em orçamento (mig 0067). */
  budget: number | null
  status: ObraStatus
  /** Opcional enquanto a obra está em orçamento (mig 0067). */
  start_date: string | null
  end_date?: string | null
  description?: string
  contrato?: ObraContrato
  /** Antecedência de compra em dias (lead time). Usado pela Lista de Compras. (mig 0015) */
  compra_lead_dias?: number
  created_at?: string
}

/** Configuração única da empresa (tabela empresa_config — mig 0014). Responsável técnico p/ assinatura do PDF. */
export type EmpresaConfig = {
  id?: string
  razao_social?: string | null
  cnpj?: string | null
  rt_nome?: string | null
  rt_titulo?: string | null
  rt_crea?: string | null
  /** Logo da empresa p/ os PDFs (data URL base64, ~256px). */
  logo_url?: string | null
}

// ─── FINANCEIRO ──────────────────────────────────────────────────────────────

export type FinanceiroType = 'entrada' | 'saida'
export type FinanceiroStatus = 'pago' | 'pendente' | 'atrasado'

export type Financeiro = {
  id: string
  obra_id: string
  description: string
  category: string
  type: FinanceiroType
  value: number
  status: FinanceiroStatus
  date: string
  created_at?: string
  // Vínculo opcional a um item da planilha de Custo Real (no que/onde gastou).
  planilha_item_id?: string | null
  // Foto do comprovante (bucket "comprovantes"): URL pública + caminho no Storage.
  comprovante_url?: string | null
  comprovante_path?: string | null
}

// ─── CUSTO REAL — PAGAMENTOS (parcelas) ──────────────────────────────────────
// O gasto é registrado aqui (não no Financeiro). Cada item do Custo Real pode
// ter N pagamentos. pago = realizado; pendente/atrasado = comprometido.

export type PagamentoStatus = 'pago' | 'pendente' | 'atrasado'

export type CustoRealPagamento = {
  id: string
  planilha_item_id: string
  obra_id: string
  // Conta bancária de onde a saída saiu (obrigatória quando status='pago').
  conta_id?: string | null
  descricao?: string | null
  valor: number
  data?: string | null
  status: PagamentoStatus
  comprovante_url?: string | null
  comprovante_path?: string | null
  created_at?: string
}

// ─── MEDIÇÃO ─────────────────────────────────────────────────────────────────

export type MedicaoStatus = 'aprovado' | 'em_analise' | 'pendente' | 'rejeitado'

export type Medicao = {
  id: string
  obra_id: string
  numero: string
  description: string
  percentage: number
  value: number
  date: string
  periodo?: string
  status: MedicaoStatus
  created_at?: string
}

// ─── MEDIÇÃO — BOLETINS (vinculados à Planilha de Venda + Aditivos fechados) ───
// Modelo correto de medição de obra: cada boletim mede, por item do contrato,
// a quantidade executada no período. Acumulado de todos os boletins = medido;
// contratado − medido = saldo a receber.

export type MedicaoBoletimStatus = 'rascunho' | 'aprovado' | 'pago'

export type MedicaoBoletim = {
  id: string
  obra_id: string
  numero: number
  periodo?: string | null
  data_medicao: string
  status: MedicaoBoletimStatus
  observacao?: string | null
  // Recebimento (preenchido quando status='pago'): a medição paga é receita
  // realizada e entra numa conta bancária, comprovada.
  conta_id?: string | null
  data_pagamento?: string | null
  forma_pagamento?: string | null
  comprovante_url?: string | null
  comprovante_path?: string | null
  created_at?: string
}

export type MedicaoItem = {
  id: string
  boletim_id: string
  planilha_item_id: string
  quantidade: number      // medido neste boletim
  valor_unitario: number  // snapshot do preço contratado
  created_at?: string
}

// ─── PLANEJAMENTO / CRONOGRAMA ────────────────────────────────────────────────

export type EtapaStatus = 'concluida' | 'em_andamento' | 'planejada' | 'atrasada'

export type Etapa = {
  id: string
  obra_id: string
  nome: string
  ordem: number
  data_inicio: string
  data_fim: string
  duracao_dias: number
  percentual_fisico: number
  percentual_financeiro: number
  /** Valor previsto (peso financeiro) da etapa em R$. Realizado = valor × %financ/100. (mig 0013) */
  valor?: number
  predecessora_id?: string
  status: EtapaStatus
  created_at?: string
}

// ─── PLANILHAS (VENDA / CUSTO PLAN / CUSTO REAL) ──────────────────────────────

export type PlanilhaTipo = 'venda' | 'custo_planejado' | 'custo_real' | 'aditivo'

export type PlanilhaStatus =
  | 'rascunho'
  | 'aprovada'
  | 'fechada'
  | 'bloqueada'
  | 'liberada'

// Cabeçalho de uma planilha (instância por obra) — guarda o estado/bloqueio.
export type PlanilhaHeader = {
  id: string
  obra_id?: string
  tipo: PlanilhaTipo
  aditivo_numero?: number | null
  status: PlanilhaStatus
}

export type PlanilhaCategoria = {
  id: string
  obra_id: string
  planilha_id?: string
  tipo: PlanilhaTipo
  nome: string
  ordem: number
  collapsed?: boolean
  // Vínculo Venda → Custo: categoria da venda gerada a partir desta do custo.
  origem_custo_cat_id?: string | null
  created_at?: string
}

export type PlanilhaItem = {
  id: string
  categoria_id: string
  obra_id: string
  planilha_id?: string
  tipo: PlanilhaTipo
  codigo: string
  descricao: string
  quantidade: number
  unidade: string
  valor_unitario: number
  ordem: number
  // Origem do item (Regra 4): vínculo + snapshot. null = item legado (texto livre).
  origem?: 'servico' | 'sinapi' | 'emop' | null
  servico_id?: string | null
  referencia_item_id?: string | null
  /** Etapa do cronograma a que este serviço pertence (Lista de Compras). (mig 0015) */
  etapa_id?: string | null
  // Vínculo Venda → Custo: item da venda re-precificado a partir deste do custo.
  origem_custo_item_id?: string | null
  created_at?: string
}

// ─── EQUIPE ───────────────────────────────────────────────────────────────────

export type MembroRole = 'engenheiro' | 'arquiteto' | 'mestre' | 'tecnico' | 'outro'

export type Membro = {
  id: string
  obra_id: string
  nome: string
  cargo: string
  registro?: string
  especialidade?: string
  telefone?: string
  email?: string
  created_at?: string
}

// ─── DOCUMENTOS / CONTRATOS ───────────────────────────────────────────────────

export type DocumentoTipo = 'contrato' | 'projeto' | 'art' | 'foto' | 'planilha' | 'outro'

export type Documento = {
  id: string
  obra_id: string
  nome: string
  tipo: DocumentoTipo
  tamanho_kb?: number
  url?: string
  descricao?: string
  data_upload: string
  created_at?: string
}
