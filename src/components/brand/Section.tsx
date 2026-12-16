import { cn } from '@/lib/utils'
import { Container } from './Container'

export type TomSecao = 'papel' | 'branco' | 'grafite' | 'sinal'

const TONS: Record<TomSecao, string> = {
  papel: 'bg-papel text-grafite',
  branco: 'bg-branco text-grafite',
  grafite: 'bg-grafite text-papel',
  sinal: 'bg-sinal text-sobre-sinal',
}

type Props = {
  tom?: TomSecao
  id?: string
  className?: string
  /** false quando o conteúdo precisa de largura total */
  conter?: boolean
  'aria-labelledby'?: string
  children: React.ReactNode
}

// Seção com 64 px de respiro vertical no mobile e 96 px no desktop — brief 5.4
export function Section({ tom = 'papel', id, className, conter = true, children, ...aria }: Props) {
  return (
    <section id={id} className={cn(TONS[tom], 'py-16 md:py-24', className)} {...aria}>
      {conter ? <Container>{children}</Container> : children}
    </section>
  )
}

/** Indica se o tom é escuro, para componentes filhos ajustarem contraste. */
export function tomEscuro(tom: TomSecao) {
  return tom === 'grafite'
}
