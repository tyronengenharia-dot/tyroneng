// Entrega da obra no painel (item 5.03, migration 0056): tipos e cálculos puros,
// usados no painel (servidor) e na aba Entrega do sistema (navegador).
// A leitura (painel_entrega) fica em dados.ts: lerEntrega.

export type GarantiaItem = { item: string; meses: number }
export type ManutencaoItem = { atividade: string; meses: number; quem: 'proprietario' | 'especializada' }

export type SistemaEntrega = {
  id: string
  nome: string
  fornecedor: string | null
  cuidados: string | null
  garantias: GarantiaItem[]
  manutencoes: ManutencaoItem[]
}

export type PendenciaVistoria = {
  id: string
  ambiente: string | null
  descricao: string
  prazo: string | null
  resolvida_em: string | null
}

export type EntregaPainel = {
  status: 'preparando' | 'vistoria' | 'entregue'
  vistoria_em: string | null
  entregue_em: string | null
  mensagem: string | null
  manual_publicado: boolean
  termo: { nome: string; url: string } | null
  manual: { nome: string; url: string } | null
  recebido: {
    em: string
    nome: string | null
    comentario: string | null
    ressalvas: { ambiente: string | null; descricao: string; prazo: string | null }[]
  } | null
  pode_receber: boolean
  pendencias: PendenciaVistoria[]
  sistemas: SistemaEntrega[]
}

// ── Datas ('AAAA-MM-DD', sem fuso) ─────────────────────────────────────────────

/** Soma meses a uma data; dia 31 + 1 mês cai no último dia do mês seguinte. */
export function somarMeses(iso: string, meses: number) {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  const total = a * 12 + (m - 1) + meses
  const ano = Math.floor(total / 12)
  const mes = total % 12
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate()
  return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`
}

/** "5 anos", "18 meses", "1 ano e 6 meses" */
export function duracao(meses: number) {
  const anos = Math.floor(meses / 12)
  const resto = meses % 12
  const a = anos ? `${anos} ${anos === 1 ? 'ano' : 'anos'}` : ''
  const m = resto ? `${resto} ${resto === 1 ? 'mês' : 'meses'}` : ''
  return [a, m].filter(Boolean).join(' e ')
}

/** "todo mês", "a cada 6 meses", "todo ano", "a cada 2 anos" */
export function periodicidade(meses: number) {
  if (meses === 1) return 'todo mês'
  if (meses === 12) return 'todo ano'
  if (meses % 12 === 0) return `a cada ${meses / 12} anos`
  return `a cada ${meses} meses`
}

export type SituacaoGarantia = { ate: string; vencida: boolean; restante: number }

/** Até quando vale a garantia e quanto do prazo ainda resta (0–1). Sem data de entrega: null. */
export function situacaoGarantia(entregueEm: string | null, meses: number, hoje: string): SituacaoGarantia | null {
  if (!entregueEm) return null
  const ate = somarMeses(entregueEm, meses)
  const ini = Date.parse(entregueEm.slice(0, 10))
  const fim = Date.parse(ate)
  const agora = Date.parse(hoje)
  const restante = fim > ini ? Math.min(1, Math.max(0, (fim - agora) / (fim - ini))) : 0
  return { ate, vencida: hoje > ate, restante }
}

/** Próxima data da manutenção, contando ciclos a partir da entrega. */
export function proximaManutencao(entregueEm: string, meses: number, hoje: string) {
  let k = 1
  let data = somarMeses(entregueEm, meses)
  while (data < hoje && k < 2000) {
    k++
    data = somarMeses(entregueEm, meses * k)
  }
  return data
}

export const QUEM_FAZ: Record<ManutencaoItem['quem'], string> = {
  proprietario: 'Você',
  especializada: 'Empresa especializada',
}
