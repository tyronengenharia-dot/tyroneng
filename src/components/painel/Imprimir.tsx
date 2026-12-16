'use client'

import { Printer } from 'lucide-react'

/** Abre a impressão do navegador (onde dá para salvar em PDF). */
export function Imprimir({ rotulo = 'Imprimir ou salvar PDF' }: { rotulo?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-12 items-center gap-2 bg-grafite px-6 text-[12px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:bg-aco print:hidden"
    >
      <Printer aria-hidden="true" className="size-4" strokeWidth={1.5} />
      {rotulo}
    </button>
  )
}
