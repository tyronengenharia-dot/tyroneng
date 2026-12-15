'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarRange, CircleCheckBig, ClipboardList, FileText, House, Images, KeyRound, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'

const ITENS = [
  { seg: '', rotulo: 'Início', Icone: House },
  { seg: '/cronograma', rotulo: 'Cronograma', Icone: CalendarRange },
  { seg: '/diario', rotulo: 'Diário', Icone: Images },
  { seg: '/financeiro', rotulo: 'Financeiro', Icone: Wallet },
  { seg: '/documentos', rotulo: 'Documentos', Icone: FileText },
  { seg: '/decisoes', rotulo: 'Decisões', Icone: CircleCheckBig },
] as const

const ENTREGA = { seg: '/entrega', rotulo: 'Entrega', Icone: KeyRound } as const
const BRIEFING = { seg: '/briefing', rotulo: 'Briefing', Icone: ClipboardList } as const

/**
 * Com a entrega no painel: no computador ela entra no fim; no celular toma o lugar do cronograma.
 * Briefing (5.07): só no computador; no celular o acesso é pelo cartão da tela inicial.
 */
function itens(entrega: boolean, celular: boolean, briefing = false) {
  const base = !entrega ? [...ITENS] : celular ? ITENS.map(i => (i.seg === '/cronograma' ? ENTREGA : i)) : [...ITENS, ENTREGA]
  return briefing && !celular ? [...base, BRIEFING] : base
}

function ativo(pathname: string, base: string, seg: string) {
  return seg === '' ? pathname === base : pathname.startsWith(base + seg)
}

/** Abas no computador (abaixo da barra do topo). */
export function NavTopo({ base, pendentes, entrega = false, briefing = false }: { base: string; pendentes: number; entrega?: boolean; briefing?: boolean }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Partes da obra" className="hidden md:block">
      <ul className="flex gap-8">
        {itens(entrega, false, briefing).map(({ seg, rotulo }) => {
          const atual = ativo(pathname, base, seg)
          return (
            <li key={seg}>
              <Link
                href={base + seg}
                aria-current={atual ? 'page' : undefined}
                className={cn(
                  'relative flex h-12 items-center gap-2 text-[12px] font-medium uppercase tracking-[0.16em] transition-colors',
                  atual ? 'text-papel' : 'text-texto-escuro-2 hover:text-papel',
                )}
              >
                {rotulo}
                {seg === '/decisoes' && pendentes > 0 && (
                  <span className="bg-sinal px-1.5 font-mono text-[11px] leading-[18px] text-sobre-sinal">{pendentes}</span>
                )}
                <span
                  aria-hidden="true"
                  className={cn('absolute inset-x-0 bottom-0 h-0.5 bg-sinal transition-transform', atual ? 'scale-x-100' : 'scale-x-0')}
                />
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Barra inferior no celular, como num aplicativo. */
export function NavBase({ base, pendentes, entrega = false }: { base: string; pendentes: number; entrega?: boolean }) {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Partes da obra"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-linha-escura bg-noite/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
    >
      <ul className="grid grid-cols-6">
        {itens(entrega, true).map(({ seg, rotulo, Icone }) => {
          const atual = ativo(pathname, base, seg)
          return (
            <li key={seg}>
              <Link
                href={base + seg}
                aria-current={atual ? 'page' : undefined}
                className={cn(
                  'relative flex h-[62px] flex-col items-center justify-center gap-1 text-[10px] tracking-[0.02em]',
                  atual ? 'text-papel' : 'text-chumbo',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn('absolute inset-x-4 top-0 h-0.5 bg-sinal transition-opacity', atual ? 'opacity-100' : 'opacity-0')}
                />
                <span className="relative">
                  <Icone aria-hidden="true" className="size-[21px]" strokeWidth={atual ? 1.8 : 1.4} />
                  {seg === '/decisoes' && pendentes > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex size-4 items-center justify-center rounded-full bg-sinal font-mono text-[10px] text-sobre-sinal">
                      {pendentes}
                    </span>
                  )}
                </span>
                {rotulo}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
