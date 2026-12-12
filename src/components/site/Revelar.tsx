'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

// Marca a página como "com JS" e revela, ao entrar na tela, todo elemento com
// data-revelar. Sem JS ou com "reduzir movimento", tudo aparece direto (CSS).
export function Revelar() {
  const pathname = usePathname()
  // roda de novo a cada página: o layout não remonta na navegação
  useEffect(() => {
    document.documentElement.classList.add('js')
    const alvos = document.querySelectorAll<HTMLElement>('[data-revelar]')
    const obs = new IntersectionObserver(
      entradas => {
        for (const e of entradas) {
          if (e.isIntersecting) {
            ;(e.target as HTMLElement).dataset.revelar = 'visivel'
            obs.unobserve(e.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    alvos.forEach(a => {
      // o que já está na tela ao carregar aparece sem esperar
      if (a.getBoundingClientRect().top < innerHeight) a.dataset.revelar = 'visivel'
      else obs.observe(a)
    })
    return () => obs.disconnect()
  }, [pathname])
  return null
}
