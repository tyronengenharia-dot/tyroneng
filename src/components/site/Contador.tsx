'use client'

import { useEffect, useRef, useState } from 'react'

// Número que conta de 0 até o valor quando entra na tela. O HTML do servidor já
// traz o valor final (vale sem JS, para buscadores e com "reduzir movimento").
export function Contador({ valor }: { valor: string }) {
  const alvo = /^\d+$/.test(valor) ? Number(valor) : null
  const ref = useRef<HTMLSpanElement>(null)
  const [mostrado, setMostrado] = useState(valor)

  useEffect(() => {
    const el = ref.current
    if (alvo === null || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.getBoundingClientRect().top < window.innerHeight) return // já visível: não anima

    let quadro = 0
    const zerar = requestAnimationFrame(() => setMostrado('0'))
    const obs = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        obs.disconnect()
        const inicio = performance.now()
        const duracao = 1600
        const passo = (t: number) => {
          const p = Math.min(1, (t - inicio) / duracao)
          const suave = 1 - Math.pow(1 - p, 3)
          setMostrado(String(Math.round(alvo * suave)))
          if (p < 1) quadro = requestAnimationFrame(passo)
        }
        quadro = requestAnimationFrame(passo)
      },
      { threshold: 0.6 },
    )
    obs.observe(el)
    return () => {
      cancelAnimationFrame(zerar)
      cancelAnimationFrame(quadro)
      obs.disconnect()
    }
  }, [alvo])

  return (
    <span ref={ref} className="tabular-nums">
      {mostrado}
    </span>
  )
}
