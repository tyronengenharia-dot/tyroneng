import type { ObraStatus } from '@/types'

// Situações da obra (migration 0067). Fonte única para cadastro, edição, lista,
// filtros e selo. A ordem é a da vida da obra.
//   orcamento  cliente em briefing/orçamento, ainda não fechou
//   a_iniciar  contrato fechado, obra ainda não começou
//   andamento  em execução
//   pausada    paralisada (cliente, licença, chuva, pagamento…)
//   atrasada   em execução, fora do prazo
//   concluida  entregue
//   cancelada  não fechou ou foi cancelada

export const OBRA_STATUS: { value: ObraStatus; label: string; descricao: string; cor: string; inicial: boolean }[] = [
  { value: 'orcamento', label: 'Em orçamento', descricao: 'Briefing e orçamento; ainda não fechou', cor: 'border-violet-500/40 bg-violet-500/10 text-violet-300', inicial: true },
  { value: 'a_iniciar', label: 'A iniciar', descricao: 'Contrato fechado, obra ainda não começou', cor: 'border-amber-500/40 bg-amber-500/10 text-amber-300', inicial: true },
  { value: 'andamento', label: 'Em andamento', descricao: 'Obra em execução', cor: 'border-blue-500/40 bg-blue-500/10 text-blue-400', inicial: true },
  { value: 'pausada', label: 'Paralisada', descricao: 'Obra parada por algum motivo', cor: 'border-white/20 bg-white/5 text-white/60', inicial: true },
  { value: 'atrasada', label: 'Atrasada', descricao: 'Em execução, fora do prazo', cor: 'border-red-500/40 bg-red-500/10 text-red-400', inicial: false },
  { value: 'concluida', label: 'Concluída', descricao: 'Entregue (ou cadastro de obra antiga)', cor: 'border-green-500/40 bg-green-500/10 text-green-400', inicial: true },
  { value: 'cancelada', label: 'Cancelada', descricao: 'Não fechou ou foi cancelada', cor: 'border-white/10 bg-white/[0.03] text-white/40', inicial: false },
]

export function rotuloStatusObra(s: string | null | undefined) {
  return OBRA_STATUS.find(x => x.value === s)?.label ?? s ?? '—'
}
