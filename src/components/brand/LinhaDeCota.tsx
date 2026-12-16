import { cn } from '@/lib/utils'

type Props = {
  children: React.ReactNode
  /** 'claro' para fundos papel/branco, 'escuro' para grafite/noite */
  superficie?: 'claro' | 'escuro'
  /** centraliza (seções com título centralizado) */
  centro?: boolean
  className?: string
}

// Assinatura visual: |——  RÓTULO  ——| como sobrelinha de títulos.
// Revisão de 11/12/2026: traços finos e rótulo em caixa alta espaçada (antes, mono),
// mais próximo da elegância do site antigo. Leitores de tela leem só o rótulo.
export function LinhaDeCota({ children, superficie = 'claro', centro, className }: Props) {
  const traco = superficie === 'escuro' ? 'bg-papel/40' : 'bg-grafite/40'
  const texto = superficie === 'escuro' ? 'text-texto-escuro-3' : 'text-aco'

  return (
    <div className={cn('flex items-center gap-4', centro && 'justify-center', className)}>
      <span aria-hidden="true" className="flex flex-none items-center">
        <span className={cn('h-2.5 w-px', traco)} />
        <span className={cn('h-px w-10', traco)} />
      </span>
      <span className={cn('sobrelinha', texto)}>{children}</span>
      <span aria-hidden="true" className="flex flex-none items-center">
        <span className={cn('h-px w-10', traco)} />
        <span className={cn('h-2.5 w-px', traco)} />
      </span>
    </div>
  )
}
