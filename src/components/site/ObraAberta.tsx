'use client'

import { useEffect, useRef, useState } from 'react'
import { PainelPreview, type RegiaoPainel } from '@/components/brand/PainelPreview'
import { PAINEL_EXEMPLO } from '@/components/brand/painelExemplo'
import { cn } from '@/lib/utils'

const CAPITULOS: { foco: RegiaoPainel[]; titulo: string; texto: string }[] = [
  {
    foco: ['avanco', 'cronograma'],
    titulo: 'Cronograma vivo.',
    texto:
      'Etapas, datas e o que está no caminho crítico. Se algo atrasa, você vê o quê, por quê e qual é o plano para recuperar.',
  },
  {
    foco: ['financeiro'],
    titulo: 'O financeiro do seu contrato.',
    texto: 'Contratado, pago e aditivos, atualizados a cada medição. Nada de descobrir o problema na última semana.',
  },
  {
    foco: ['diario'],
    titulo: 'Diário de obra.',
    texto:
      'Fotos e registros do que foi feito em cada dia de trabalho, com o engenheiro responsável por trás de cada anotação.',
  },
  {
    foco: ['documentos'],
    titulo: 'Documentos e aprovações.',
    texto: 'ART, RRT, projetos e garantias num lugar só. E as mudanças que dependem de você, aprovadas com um toque.',
  },
]

// O diferencial contado em capítulos: no desktop o painel fica parado no centro
// da tela e cada capítulo acende a parte correspondente enquanto a pessoa rola.
// No celular, o painel aparece uma vez e os capítulos vêm em sequência.
export function ObraAberta() {
  const [ativo, setAtivo] = useState(-1)
  const refs = useRef<(HTMLLIElement | null)[]>([])

  useEffect(() => {
    const obs = new IntersectionObserver(
      entradas => {
        for (const e of entradas) {
          if (e.isIntersecting) setAtivo(Number((e.target as HTMLElement).dataset.indice))
        }
      },
      // o capítulo "ativo" é o que cruza a faixa central da tela
      { rootMargin: '-45% 0px -45% 0px' },
    )
    refs.current.forEach(r => r && obs.observe(r))
    return () => obs.disconnect()
  }, [])

  const atual = ativo >= 0 ? ativo : 0

  return (
    <div className="grid gap-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-24">
      <div className="lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center">
        <div className="w-full">
          <PainelPreview {...PAINEL_EXEMPLO} destaque foco={ativo >= 0 ? CAPITULOS[ativo].foco : undefined} />
          <div aria-hidden="true" className="mt-8 hidden items-center gap-5 lg:flex">
            <span className="sobrelinha text-papel">{String(atual + 1).padStart(2, '0')}</span>
            <span className="relative h-px flex-1 bg-papel/15">
              <span
                className="absolute inset-y-0 left-0 bg-sinal transition-[width] duration-700"
                style={{ width: `${((atual + 1) / CAPITULOS.length) * 100}%` }}
              />
            </span>
            <span className="sobrelinha text-texto-escuro-2">{String(CAPITULOS.length).padStart(2, '0')}</span>
          </div>
        </div>
      </div>

      <ol>
        {CAPITULOS.map((c, i) => (
          <li
            key={c.titulo}
            ref={el => {
              refs.current[i] = el
            }}
            data-indice={i}
            className={cn(
              'border-t border-papel/15 py-12 transition-opacity duration-700 lg:flex lg:min-h-[78vh] lg:flex-col lg:justify-center lg:border-t-0 lg:py-0',
              ativo >= 0 && ativo !== i && 'lg:opacity-30',
            )}
          >
            <span className="sobrelinha text-texto-escuro-2">
              {String(i + 1).padStart(2, '0')} / {String(CAPITULOS.length).padStart(2, '0')}
            </span>
            <h3 className="mt-6 text-[clamp(30px,3.4vw,52px)] font-light leading-[1.08] tracking-[-0.025em]">
              {c.titulo}
            </h3>
            <p className="mt-5 max-w-[28em] text-lg font-light leading-[1.7] text-texto-escuro-3">{c.texto}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
