'use client'

import { useEffect, useRef, type MouseEvent } from 'react'
import { cn } from '@/lib/utils'
import { AREAS_DA_OBRA, abaDaArea, areaDaAba, type Lembranca, type ObraTab } from './areasObra'

// A obra em 6 áreas com subabas (OB1.05 do PLANO.obras.md, proposta A3), com o menu novo
// (chave NAV_V2). Sem ele, a página usa a barra antiga (ObraTabs).
// - Áreas e subabas são links de verdade (?aba=…): clique do meio e "copiar link" funcionam;
//   no clique normal a página troca a subaba sem recarregar.
// - A área leva à subaba usada por último nela, nesta obra (senão, à primeira).
// - Cara da marca (D9), como as abas do Catálogo.
// - Em tela estreita, cada barra rola sozinha, sem alargar a página (contain-inline-size), e
//   traz a escolhida para a vista.

type Props = {
  tab: ObraTab
  lembranca: Lembranca
  onTrocar: (aba: ObraTab) => void
  /** Margens: quem põe a barra decide (a página a fixa junto com o topo, OB1.06). */
  className?: string
}

const foco = 'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sinal'
const barra = 'relative flex overflow-x-auto contain-inline-size [scrollbar-width:none]'

export function ObraNav({ tab, lembranca, onTrocar, className }: Props) {
  const area = areaDaAba(tab)
  const barraAreas = useRef<HTMLDivElement>(null)
  const barraAbas = useRef<HTMLDivElement>(null)

  useEffect(() => {
    mostrarAtivo(barraAreas.current)
    mostrarAtivo(barraAbas.current)
  }, [tab])

  function clicar(e: MouseEvent<HTMLAnchorElement>, aba: ObraTab) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onTrocar(aba)
  }

  return (
    <nav aria-label="Áreas da obra" className={cn('marca', className)}>
      <div ref={barraAreas} role="group" aria-label="Áreas" className={cn(barra, 'shadow-[inset_0_-1px_0_var(--color-linha-escura)]')}>
        {AREAS_DA_OBRA.map(a => {
          const ativa = a.id === area.id
          const destino = ativa ? tab : abaDaArea(a.id, lembranca)
          const Icone = a.icone
          return (
            <a
              key={a.id}
              href={`?aba=${destino}`}
              onClick={e => clicar(e, destino)}
              aria-current={ativa ? 'true' : undefined}
              data-ativo={ativa ? '' : undefined}
              className={cn(
                'relative flex flex-shrink-0 items-center gap-2 whitespace-nowrap px-4 py-2.5 text-[12px] font-medium uppercase tracking-[0.12em] transition-colors',
                ativa ? 'text-papel' : 'text-texto-escuro-2 hover:text-papel',
                foco,
              )}
            >
              <Icone size={15} strokeWidth={1.75} aria-hidden="true" className={ativa ? 'text-sinal' : undefined} />
              {a.nome}
              <span
                aria-hidden="true"
                className={cn('absolute inset-x-0 bottom-0 h-[2px] bg-sinal transition-opacity', ativa ? 'opacity-100' : 'opacity-0')}
              />
            </a>
          )
        })}
      </div>

      <div ref={barraAbas} role="group" aria-label={`Subabas de ${area.nome}`} className={cn(barra, 'mt-3 gap-1')}>
        {area.abas.map(s => {
          const ativa = s.id === tab
          return (
            <a
              key={s.id}
              href={`?aba=${s.id}`}
              onClick={e => clicar(e, s.id)}
              aria-current={ativa ? 'page' : undefined}
              data-ativo={ativa ? '' : undefined}
              className={cn(
                'flex-shrink-0 whitespace-nowrap px-3 py-1.5 text-[13px] transition-colors',
                ativa ? 'bg-grafite-2 text-papel' : 'text-texto-escuro-2 hover:bg-grafite hover:text-papel',
                foco,
              )}
            >
              {s.nome}
            </a>
          )
        })}
      </div>
    </nav>
  )
}

/**
 * Rola a barra, só na horizontal, até mostrar o item marcado com data-ativo (a página não sobe
 * nem desce). Usada também pela barra antiga (ObraTabs).
 */
export function mostrarAtivo(barraEl: HTMLElement | null) {
  const item = barraEl?.querySelector<HTMLElement>('[data-ativo]')
  if (!barraEl || !item) return
  const folga = 16
  const b = barraEl.getBoundingClientRect()
  const i = item.getBoundingClientRect()
  if (i.left < b.left) barraEl.scrollLeft -= b.left - i.left + folga
  else if (i.right > b.right) barraEl.scrollLeft += i.right - b.right + folga
}
