'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

// Texto em que as palavras "acendem" uma a uma conforme a pessoa rola a página.
// Sem JS, ou com "reduzir movimento", o texto aparece inteiro desde o início.
export function TextoQueAcende({ texto, className }: { texto: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const palavras = texto.split(' ')

  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const spans = Array.from(el.querySelectorAll<HTMLSpanElement>('[data-palavra]'))
    let quadro = 0
    let ultimo = -1

    function atualizar() {
      quadro = 0
      const r = el!.getBoundingClientRect()
      const vh = window.innerHeight
      // começa a acender quando o topo chega a 85% da tela e termina quando
      // o fim do texto passa de 55%
      const inicio = vh * 0.85
      const fim = vh * 0.55
      const percurso = r.height + (inicio - fim)
      const p = Math.min(1, Math.max(0, (inicio - r.top) / percurso))
      const acesas = Math.round(p * spans.length)
      if (acesas === ultimo) return
      ultimo = acesas
      spans.forEach((s, i) => {
        // 0.5: a palavra ainda apagada mantém contraste ≥ 3:1 (texto grande) no claro e no escuro
        s.style.opacity = i < acesas ? '1' : '0.5'
      })
    }
    function agendar() {
      if (!quadro) quadro = requestAnimationFrame(atualizar)
    }

    atualizar()
    window.addEventListener('scroll', agendar, { passive: true })
    window.addEventListener('resize', agendar)
    return () => {
      cancelAnimationFrame(quadro)
      window.removeEventListener('scroll', agendar)
      window.removeEventListener('resize', agendar)
    }
  }, [])

  return (
    <p ref={ref} className={cn(className)}>
      {palavras.map((p, i) => (
        <span key={i} data-palavra className="transition-opacity duration-500">
          {p}
          {i < palavras.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  )
}
