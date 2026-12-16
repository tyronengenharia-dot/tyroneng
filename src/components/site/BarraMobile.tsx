import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { EMPRESA } from '@/content/empresa'
import { CTA_ORCAMENTO } from '@/content/navegacao'

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-sinal'
const texto = 'text-[13px] font-medium uppercase tracking-[0.16em]'

// Barra fixa no rodapé da tela, só no celular (brief 6.2). Revisão de
// 11/12/2026: neutra (noite + papel), sem bloco laranja.
export function BarraMobile() {
  return (
    <nav
      aria-label="Contato rápido"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t border-linha-escura bg-noite pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <a href={EMPRESA.whatsapp} className={`flex h-14 items-center justify-center gap-2 text-papel ${texto} ${foco}`}>
        <MessageCircle aria-hidden="true" className="size-[18px]" strokeWidth={1.4} />
        WhatsApp
      </a>
      <Link
        href={CTA_ORCAMENTO.href}
        className={`flex h-14 items-center justify-center bg-papel text-grafite ${texto} ${foco}`}
      >
        Orçamento
      </Link>
    </nav>
  )
}
