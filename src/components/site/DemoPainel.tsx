'use client'

import { useId, useRef, useState } from 'react'
import { PainelPreview, type RegiaoPainel } from '@/components/brand/PainelPreview'
import { PAINEL_EXEMPLO } from '@/components/brand/painelExemplo'
import { cn } from '@/lib/utils'

// Dados FICTÍCIOS, sempre com o rótulo "Obra de demonstração" (brief 6.4).
const DEMO = {
  ...PAINEL_EXEMPLO,
  rotuloExemplo: 'Obra de demonstração · dados fictícios',
  decisao: { titulo: 'Troca do porcelanato da sala', impacto: '+R$ 2.300 · +2 dias no prazo' },
}

const ABAS: { id: string; rotulo: string; foco?: RegiaoPainel[]; titulo: string; texto: string }[] = [
  {
    id: 'geral',
    rotulo: 'Visão geral',
    titulo: 'Tudo numa tela.',
    texto:
      'Status da obra, semana atual, avanço físico, o financeiro do contrato, o último registro do diário e o que está esperando a sua decisão.',
  },
  {
    id: 'cronograma',
    rotulo: 'Cronograma',
    foco: ['avanco', 'cronograma'],
    titulo: 'Cronograma vivo.',
    texto:
      'Cada etapa com o previsto e o realizado. Se algo atrasa, você vê o quê, por quê e qual é o plano para recuperar.',
  },
  {
    id: 'financeiro',
    rotulo: 'Financeiro',
    foco: ['financeiro'],
    titulo: 'O financeiro do seu contrato.',
    texto:
      'Valor contratado, o que já foi pago a cada medição e os aditivos que você aprovou, com o impacto de cada um.',
  },
  {
    id: 'diario',
    rotulo: 'Diário',
    foco: ['diario'],
    titulo: 'Diário de obra.',
    texto: 'O que foi feito em cada dia de trabalho, com fotos e o nome de quem registrou.',
  },
  {
    id: 'documentos',
    rotulo: 'Documentos',
    foco: ['documentos'],
    titulo: 'Documentos num lugar só.',
    texto: 'ART, RRT, projetos, boletins de medição, garantias e o manual de uso e manutenção, prontos para baixar.',
  },
  {
    id: 'decisao',
    rotulo: 'Aprovações',
    foco: ['decisao'],
    titulo: 'Nada muda sem você.',
    texto:
      'Toda alteração chega com o impacto em custo e prazo. Só entra na obra depois que você aprova, e fica registrado quem decidiu e quando.',
  },
]

// Demonstração do painel (brief 6.4): abas no padrão WAI-ARIA (setas, Home, End).
export function DemoPainel() {
  const [ativa, setAtiva] = useState(0)
  const base = useId()
  const botoes = useRef<(HTMLButtonElement | null)[]>([])

  function teclado(e: React.KeyboardEvent) {
    const n = ABAS.length
    const alvo =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? (ativa + 1) % n
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? (ativa - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null
    if (alvo === null) return
    e.preventDefault()
    setAtiva(alvo)
    botoes.current[alvo]?.focus()
  }

  const aba = ABAS[ativa]

  return (
    <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
      <div>
        <div
          role="tablist"
          aria-label="Partes do painel"
          aria-orientation="vertical"
          onKeyDown={teclado}
          className="flex flex-wrap gap-2 lg:flex-col lg:gap-0 lg:border-t lg:border-papel/15"
        >
          {ABAS.map((a, i) => (
            <button
              key={a.id}
              ref={el => {
                botoes.current[i] = el
              }}
              id={`${base}-aba-${a.id}`}
              role="tab"
              type="button"
              aria-selected={i === ativa}
              aria-controls={`${base}-painel`}
              tabIndex={i === ativa ? 0 : -1}
              onClick={() => setAtiva(i)}
              className={cn(
                'group flex min-h-11 items-center gap-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-papel',
                'border border-papel/20 px-4 lg:border-0 lg:border-b lg:border-papel/15 lg:px-0 lg:py-5',
                i === ativa
                  ? 'bg-papel text-grafite lg:bg-transparent lg:text-papel'
                  : 'text-texto-escuro-2 hover:text-papel',
              )}
            >
              <span className="sobrelinha hidden w-8 text-[11px] lg:inline">{String(i + 1).padStart(2, '0')}</span>
              <span className="text-[15px] lg:text-[clamp(22px,2vw,30px)] lg:font-extralight lg:tracking-[-0.02em]">
                {a.rotulo}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'ml-auto hidden h-px bg-sinal transition-[width] duration-500 lg:block',
                  i === ativa ? 'w-12' : 'w-0',
                )}
              />
            </button>
          ))}
        </div>

        <div aria-live="polite" className="mt-10 lg:mt-12">
          <h3 className="text-[clamp(26px,2.6vw,38px)] font-light leading-[1.1] tracking-[-0.025em]">{aba.titulo}</h3>
          <p className="mt-4 max-w-[30em] text-lg font-light leading-[1.7] text-texto-escuro-3">{aba.texto}</p>
        </div>
      </div>

      <div id={`${base}-painel`} role="tabpanel" aria-labelledby={`${base}-aba-${aba.id}`}>
        <PainelPreview {...DEMO} destaque foco={aba.foco} />
      </div>
    </div>
  )
}
