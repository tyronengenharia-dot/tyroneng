import { cn } from '@/lib/utils'

type Props = {
  children: React.ReactNode
  /** 'claro' para fundos papel/branco/sinal, 'escuro' para grafite */
  superficie?: 'claro' | 'escuro'
  className?: string
}

// Assinatura visual: |——  RÓTULO  ——| como eyebrow acima de títulos (brief 5.4).
// Os traços são decorativos; leitores de tela leem só o rótulo.
export function LinhaDeCota({ children, superficie = 'claro', className }: Props) {
  const traco = superficie === 'escuro' ? 'bg-texto-escuro-2' : 'bg-grafite'
  const texto = superficie === 'escuro' ? 'text-texto-escuro-2' : 'text-aco'

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span aria-hidden="true" className="flex flex-none items-center">
        <span className={cn('h-3 w-px', traco)} />
        <span className={cn('h-px w-8', traco)} />
      </span>
      <span className={cn('font-mono text-xs font-medium uppercase tracking-[0.08em]', texto)}>
        {children}
      </span>
      <span aria-hidden="true" className="flex flex-none items-center">
        <span className={cn('h-px w-8', traco)} />
        <span className={cn('h-3 w-px', traco)} />
      </span>
    </div>
  )
}
