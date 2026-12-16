'use client'

import { useState } from 'react'
import type { Case, TipoCase } from '@/content/cases'
import { cn } from '@/lib/utils'

const FILTROS: (TipoCase | 'Todas')[] = ['Todas', 'Residencial', 'Comercial']

// Filtro do portfólio (brief 6.1; Arquitetura saiu em 12/12/2026: a Tyron não vende projeto).
// Os cartões vêm prontos do servidor; aqui só escolhemos quais mostrar.
export function Portfolio({
  cases,
  cartoes,
}: {
  cases: Pick<Case, 'slug' | 'tipo'>[]
  cartoes: Record<string, { normal: React.ReactNode; grande: React.ReactNode }>
}) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>('Todas')
  const visiveis = cases.filter(c => filtro === 'Todas' || c.tipo === filtro)
  const total = (f: (typeof FILTROS)[number]) => (f === 'Todas' ? cases.length : cases.filter(c => c.tipo === f).length)

  return (
    <>
      <div
        role="group"
        aria-label="Filtrar obras por tipo"
        className="flex flex-wrap gap-x-8 gap-y-3 border-b border-grafite/20 pb-6"
      >
        {FILTROS.map(f => {
          const n = total(f)
          return (
            <button
              key={f}
              type="button"
              aria-pressed={filtro === f}
              disabled={n === 0}
              onClick={() => setFiltro(f)}
              className={cn(
                'sobrelinha flex min-h-11 items-center gap-2 text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-grafite disabled:cursor-not-allowed disabled:opacity-35',
                filtro === f
                  ? 'text-grafite underline decoration-sinal decoration-[1.5px] underline-offset-[10px]'
                  : 'text-aco hover:text-grafite',
              )}
            >
              {f}
              <span className="text-[10px] text-cinza">{String(n).padStart(2, '0')}</span>
            </button>
          )
        })}
      </div>

      <p aria-live="polite" className="sr-only">
        {visiveis.length} {visiveis.length === 1 ? 'obra' : 'obras'}
      </p>

      <ul className="mt-16 grid gap-x-10 gap-y-24 md:grid-cols-2">
        {visiveis.map((c, i) => {
          // com número ímpar de obras, a primeira ocupa a largura toda
          const grande = i === 0 && visiveis.length % 2 === 1
          return (
            <li key={c.slug} className={cn(grande && 'md:col-span-2')}>
              {grande ? cartoes[c.slug].grande : cartoes[c.slug].normal}
            </li>
          )
        })}
      </ul>
    </>
  )
}
