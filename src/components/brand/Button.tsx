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

// Revisão de 11/12/2026 ("mais sofisticado"): o laranja sai dos botões e vira
// detalhe. Primário = bloco sólido grafite (sobre claro) ou papel (sobre escuro);
// secundário = contorno fino; terciário = link sublinhado com →. Texto em caixa
// alta espaçada. Cantos retos. 52 px de altura; alvo mínimo de 44 px.
function classes(variante: VarianteBotao, superficie: 'claro' | 'escuro') {
  const escuro = superficie === 'escuro'
  const foco = escuro
    ? 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-papel'
    : 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite'
  const caixaAlta = 'whitespace-nowrap text-[13px] font-medium uppercase tracking-[0.16em]'

  if (variante === 'primario') {
    return cn(
      'inline-flex h-[52px] items-center justify-center gap-2 px-8 transition-colors disabled:opacity-50',
      caixaAlta,
      escuro ? 'bg-papel text-grafite hover:bg-branco' : 'bg-grafite text-papel hover:bg-aco',
      foco,
    )
  }
  if (variante === 'secundario') {
    return cn(
      'inline-flex h-[52px] items-center justify-center gap-2 border bg-transparent px-8 transition-colors disabled:opacity-50',
      caixaAlta,
      escuro ? 'border-papel/60 text-papel hover:border-papel hover:bg-papel/10' : 'border-grafite/60 text-grafite hover:border-grafite hover:bg-grafite/5',
      foco,
    )
  }
  return cn(
    'inline-flex min-h-11 items-center gap-2 underline decoration-1 underline-offset-[6px]',
    caixaAlta,
    escuro ? 'text-papel decoration-papel/40' : 'text-grafite decoration-grafite/40',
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
