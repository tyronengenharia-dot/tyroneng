'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import type { ObraTab } from './areasObra'
import { mostrarAtivo } from './ObraNav'

// Barra antiga, uma fila com as 18 abas. Com o menu novo (chave NAV_V2), a obra usa as 6 áreas
// do ObraNav (OB1.05); esta fica até a troca definitiva. Os ids estão em areasObra.ts.
export type { ObraTab }

const TABS: { id: ObraTab; label: string }[] = [
  { id: 'painel',          label: 'Dashboard' },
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

/** As abas da barra antiga (o teste confere que ela chega às mesmas 18 telas das áreas). */
export const ABAS_DA_BARRA_ANTIGA: readonly { id: ObraTab; label: string }[] = TABS

type Props = {
  tab: ObraTab
  setTab: (t: ObraTab) => void
}

export function ObraTabs({ tab, setTab }: Props) {
  // A fila rola sozinha, sem alargar a página (antes, em 1440 px, a página inteira rolava para o
  // lado), e traz a aba aberta para a vista, como numa vinda por link (?aba=entrega). OB1.05.
  const barra = useRef<HTMLDivElement>(null)
  useEffect(() => {
    mostrarAtivo(barra.current)
  }, [tab])

  return (
    <div ref={barra} className="flex gap-1 bg-[#0d0d0d] border border-white/[0.08] rounded-xl p-1 overflow-x-auto mb-5 contain-inline-size [scrollbar-width:none]">
      {TABS.map(t => (
        <button
          key={t.id}
          onClick={() => setTab(t.id)}
          data-ativo={tab === t.id ? '' : undefined}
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
