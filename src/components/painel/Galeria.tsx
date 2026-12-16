'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** detalhe: texto já formatado (ex.: data do diário) mostrado abaixo da legenda */
export type FotoGaleria = { url: string; previa?: string | null; legenda?: string | null; detalhe?: string | null }

type Props = {
  fotos: FotoGaleria[]
  /** quantas miniaturas mostrar (as outras abrem pelo visualizador) */
  limite?: number
  className?: string
  miniatura?: string
}

// Miniaturas + visualizador em tela cheia (<dialog> nativo: Esc fecha, foco preso).
// Setas do teclado e deslizar o dedo trocam a foto.
export function Galeria({ fotos, limite, className, miniatura = 'aspect-square' }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [aberta, setAberta] = useState<number | null>(null)
  const toque = useRef<number | null>(null)
  const visiveis = limite ? fotos.slice(0, limite) : fotos
  const restantes = fotos.length - visiveis.length

  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (aberta != null && !d.open) d.showModal()
    if (aberta == null && d.open) d.close()
  }, [aberta])

  const ir = (passo: number) => setAberta(i => (i == null ? i : (i + passo + fotos.length) % fotos.length))

  const atual = aberta != null ? fotos[aberta] : null

  return (
    <>
      <ul className={cn('grid gap-2', className)}>
        {visiveis.map((f, i) => (
          <li key={f.url + i} className="relative">
            <button
              type="button"
              onClick={() => setAberta(i)}
              className={cn('group relative block w-full overflow-hidden bg-concreto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite', miniatura)}
              aria-label={`Abrir foto ${i + 1} de ${fotos.length}${f.legenda ? `: ${f.legenda}` : ''}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- fotos do diário vêm de endereços externos */}
              <img src={f.previa ?? f.url} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              {i === visiveis.length - 1 && restantes > 0 && (
                <span className="absolute inset-0 flex items-center justify-center bg-noite/60 text-[20px] font-light text-papel">+{restantes}</span>
              )}
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogo}
        onClose={() => setAberta(null)}
        onKeyDown={e => {
          if (e.key === 'ArrowRight') ir(1)
          if (e.key === 'ArrowLeft') ir(-1)
        }}
        onTouchStart={e => (toque.current = e.touches[0].clientX)}
        onTouchEnd={e => {
          if (toque.current == null) return
          const dx = e.changedTouches[0].clientX - toque.current
          if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1)
          toque.current = null
        }}
        aria-label="Fotos da obra"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-noite p-0 text-papel backdrop:bg-noite"
      >
        {atual && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))]">
              <span className="font-mono text-[12px] tracking-[0.1em] text-texto-escuro-2">
                {(aberta ?? 0) + 1} / {fotos.length}
              </span>
              <button type="button" onClick={() => setAberta(null)} aria-label="Fechar" className="flex size-12 items-center justify-center">
                <X aria-hidden="true" className="size-6" strokeWidth={1.4} />
              </button>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- foto externa em tamanho original */}
              <img src={atual.url} alt={atual.legenda ?? 'Foto da obra'} className="max-h-full max-w-full object-contain" />
              {fotos.length > 1 && (
                <>
                  <button type="button" onClick={() => ir(-1)} aria-label="Foto anterior" className="absolute left-2 top-1/2 hidden size-12 -translate-y-1/2 items-center justify-center bg-noite/60 md:flex">
                    <ChevronLeft aria-hidden="true" className="size-6" strokeWidth={1.4} />
                  </button>
                  <button type="button" onClick={() => ir(1)} aria-label="Próxima foto" className="absolute right-2 top-1/2 hidden size-12 -translate-y-1/2 items-center justify-center bg-noite/60 md:flex">
                    <ChevronRight aria-hidden="true" className="size-6" strokeWidth={1.4} />
                  </button>
                </>
              )}
            </div>
            <div className="min-h-16 px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 text-center">
              {atual.legenda && <p className="text-[15px]">{atual.legenda}</p>}
              {atual.detalhe && <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-texto-escuro-2">{atual.detalhe}</p>}
            </div>
          </div>
        )}
      </dialog>
    </>
  )
}
