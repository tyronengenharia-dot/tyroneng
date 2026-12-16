'use client'

import { useSyncExternalStore } from 'react'
import { cn } from '@/lib/utils'

// Peças pequenas das telas de obras do site (6.01), no visual do admin.

/**
 * Hora atual para avisos que dependem do tempo ("publicado há menos de 15 minutos"),
 * arredondada e atualizada a cada `passoMs`. Vale 0 no servidor e antes de a tela
 * carregar no navegador: quem usa trata 0 como "ainda não sei".
 */
export function useAgora(passoMs = 30_000): number {
  return useSyncExternalStore(
    avisar => {
      const t = setInterval(avisar, passoMs)
      return () => clearInterval(t)
    },
    () => Math.floor(Date.now() / passoMs) * passoMs,
    () => 0,
  )
}

export const campo =
  'w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-white/30 focus:outline-none'

/** Visual do Btn de @/components/ui para links (botão dentro de link não é HTML válido). */
export function classeBotao(variante: 'primary' | 'ghost' = 'ghost', tamanho: 'sm' | 'md' = 'sm') {
  return cn(
    'inline-flex items-center gap-1.5 rounded-xl font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/50',
    variante === 'primary'
      ? 'bg-white text-black hover:bg-white/90'
      : 'border border-white/10 bg-transparent text-white/50 hover:bg-white/5 hover:text-white',
    tamanho === 'md' ? 'px-5 py-2.5 text-sm' : 'px-3 py-1.5 text-xs',
  )
}

export function Secao({
  titulo,
  sub,
  acoes,
  children,
  className,
}: {
  titulo: string
  sub?: React.ReactNode
  acoes?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-2xl border border-white/[0.08] bg-[#111] p-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">{titulo}</h2>
          {sub && <p className="mt-0.5 text-xs text-white/40">{sub}</p>}
        </div>
        {acoes}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Rótulo, dica e contador em volta de um campo. */
export function Campo({
  rotulo,
  dica,
  obrigatorio,
  contador,
  className,
  children,
}: {
  rotulo: string
  dica?: React.ReactNode
  obrigatorio?: boolean
  contador?: { atual: number; max: number }
  className?: string
  children: React.ReactNode
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-medium text-white/40">
        <span>
          {rotulo}
          {obrigatorio && (
            <span className="text-amber-300/80" title="Obrigatório para publicar">
              {' '}
              *
            </span>
          )}
        </span>
        {contador && (
          <span className={cn('tabular-nums', contador.atual > contador.max ? 'text-red-300' : 'text-white/25')}>
            {contador.atual}/{contador.max}
          </span>
        )}
      </span>
      {children}
      {dica && <span className="mt-1 block text-[11px] leading-snug text-white/30">{dica}</span>}
    </label>
  )
}

/** "15/12 às 18:40" */
export function quando(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

/** Comparação de rascunho × salvo que não depende da ordem das chaves (o jsonb reordena). */
export function estavel(v: unknown): string {
  return JSON.stringify(v, (_k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : x,
  )
}
