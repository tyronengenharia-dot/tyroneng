'use client'

import { cn } from '@/lib/utils'

export type ObraTab =
  | 'dashboard'
  | 'financeiro'
  | 'planejamento'
  | 'medicoes'
  | 'venda'
  | 'custo-planejado'
  | 'custo-real'
  | 'lista-compras'
  | 'aditivos'
  | 'memoria'
  | 'equipe'
  | 'documentos'
  | 'diario'
  | 'riscos'
  | 'briefing'
  | 'obra-aberta'
  | 'chamados'
  | 'entrega'

const TABS: { id: ObraTab; label: string }[] = [
  { id: 'dashboard',       label: 'Dashboard' },
  { id: 'financeiro',      label: 'Financeiro' },
  { id: 'planejamento',    label: 'Planejamento' },
  { id: 'medicoes',        label: 'Medições' },
  { id: 'venda',           label: 'Plan. Venda' },
  { id: 'custo-planejado', label: 'Custo Planejado' },
  { id: 'custo-real',      label: 'Custo Real' },
  { id: 'lista-compras',   label: 'Lista de Compras' },
  { id: 'aditivos',        label: 'Aditivos' },
  { id: 'memoria',         label: 'Memória de Cálculo' },
  { id: 'equipe',          label: 'Equipe' },
  { id: 'documentos',      label: 'Docs & Contratos' },
  { id: 'diario',          label: 'Diário de Obra' },
  { id: 'riscos',          label: 'Riscos' },
  { id: 'briefing',        label: 'Briefing' },
  { id: 'obra-aberta',     label: 'Obra Aberta' },
  { id: 'chamados',        label: 'Chamados' },
  { id: 'entrega',         label: 'Entrega' },
]

// Para quem abre uma aba pelo id: o endereço (?aba=custo-real) e a busca rápida (OB1.04).
export const ABAS_DA_OBRA: readonly { id: ObraTab; label: string }[] = TABS

/** A aba pedida de fora (endereço, busca), se existir; senão, null. */
export function abaDaObra(valor: string | null | undefined): ObraTab | null {
  return TABS.find(t => t.id === valor)?.id ?? null
}

type Props = {
  tab: ObraTab
  setTab: (t: ObraTab) => void
}

export function ObraTabs({ tab, setTab }: Props) {
  return (
    <div className="flex gap-1 bg-[#0d0d0d] border border-white/[0.08] rounded-xl p-1 overflow-x-auto mb-5 scrollbar-hide">
      {TABS.map(t => (
        <button
          key={t.id}
          onClick={() => setTab(t.id)}
          className={cn(
            'px-3.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all duration-150',
            tab === t.id
              ? 'bg-[#1c1c1c] text-white border border-white/10 shadow-sm'
              : 'text-white/40 hover:text-white/70'
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
