import Link from 'next/link'
import { cn } from '@/lib/utils'

export type VarianteBotao = 'primario' | 'secundario' | 'terciario'

type Base = {
  variante?: VarianteBotao
  /** 'escuro' quando o botão está sobre grafite */
  superficie?: 'claro' | 'escuro'
  className?: string
  children: React.ReactNode
}

type ComoLink = Base & { href: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'className'>
type ComoBotao = Base & { href?: undefined } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'className'>

// Brief 5.4: primário = fundo sinal + texto grafite (5,8:1; branco reprova),
// 52 px de altura; secundário = borda 1,5 px; terciário = link sublinhado com →.
// Cantos retos. Alvo de toque mínimo 44 px em todas as variantes.
function classes(variante: VarianteBotao, superficie: 'claro' | 'escuro') {
  const foco =
    superficie === 'escuro'
      ? 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-papel'
      : 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite'

  if (variante === 'primario') {
    return cn(
      'inline-flex h-[52px] items-center justify-center gap-2 bg-sinal px-6 font-bold text-sobre-sinal',
      'transition-[filter] hover:brightness-95 disabled:opacity-50',
      foco,
    )
  }
  if (variante === 'secundario') {
    return cn(
      'inline-flex h-[52px] items-center justify-center gap-2 border-[1.5px] bg-transparent px-6 font-semibold',
      superficie === 'escuro'
        ? 'border-papel text-papel hover:bg-papel/10'
        : 'border-grafite text-grafite hover:bg-grafite/5',
      'transition-colors disabled:opacity-50',
      foco,
    )
  }
  return cn(
    'inline-flex min-h-11 items-center gap-1.5 font-semibold underline decoration-[1.5px] underline-offset-4',
    superficie === 'escuro' ? 'text-papel' : 'text-grafite',
    'hover:decoration-sinal',
    foco,
  )
}

function externo(href: string) {
  return /^(https?:|mailto:|tel:)/.test(href)
}

export function Button(props: ComoLink | ComoBotao) {
  const { variante = 'primario', superficie = 'claro', className, children } = props
  const cls = cn(classes(variante, superficie), className)
  const conteudo = (
    <>
      {children}
      {variante === 'terciario' && <span aria-hidden="true">→</span>}
    </>
  )

  if (props.href !== undefined) {
    const { href, variante: _v, superficie: _s, className: _c, children: _ch, ...resto } = props
    void _v; void _s; void _c; void _ch
    if (externo(href)) {
      return (
        <a href={href} className={cls} {...resto}>
          {conteudo}
        </a>
      )
    }
    return (
      <Link href={href} className={cls} {...resto}>
        {conteudo}
      </Link>
    )
  }

  const { variante: _v, superficie: _s, className: _c, children: _ch, href: _h, type, ...resto } = props
  void _v; void _s; void _c; void _ch; void _h
  return (
    <button type={type ?? 'button'} className={cls} {...resto}>
      {conteudo}
    </button>
  )
}
