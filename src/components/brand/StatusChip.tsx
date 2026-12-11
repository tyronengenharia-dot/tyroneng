import { cn } from '@/lib/utils'

export type StatusObra = 'no_prazo' | 'atencao' | 'atrasada'

const ROTULO: Record<StatusObra, string> = {
  no_prazo: 'No prazo',
  atencao: 'Atenção',
  atrasada: 'Atrasada',
}

const CLARO: Record<StatusObra, string> = {
  no_prazo: 'bg-ok-fundo text-ok-texto',
  atencao: 'bg-atencao-fundo text-atencao-texto',
  atrasada: 'bg-atraso-fundo text-atraso-texto',
}

const PONTO_ESCURO: Record<StatusObra, string> = {
  no_prazo: 'bg-ok-escuro',
  atencao: 'bg-atencao-escuro',
  atrasada: 'bg-atraso-escuro',
}

type Props = {
  status: StatusObra
  superficie?: 'claro' | 'escuro'
  /** Substitui o rótulo padrão (ex.: "Aguardando sua decisão") */
  children?: React.ReactNode
  className?: string
}

// Status semânticos do brief 5.2. Sobre claro: fundo + texto escuro (≥7,8:1).
// Sobre grafite: ponto colorido + texto papel. A cor nunca é a única pista: sempre há texto.
export function StatusChip({ status, superficie = 'claro', children, className }: Props) {
  const rotulo = children ?? ROTULO[status]

  if (superficie === 'escuro') {
    return (
      <span className={cn('inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.08em] text-papel', className)}>
        <span aria-hidden="true" className={cn('size-2 rounded-full', PONTO_ESCURO[status])} />
        {rotulo}
      </span>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 px-2.5 py-1 font-mono text-xs font-medium uppercase tracking-[0.08em]',
        CLARO[status],
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {rotulo}
    </span>
  )
}
