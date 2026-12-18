'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { HandCoins, MessageSquareReply, NotebookPen, Plus, Ruler, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AcaoRapida, DefinicaoAcao } from './acoesRapidas'

// "+ Novo" do topo da obra (OB1.07 do PLANO.obras.md, A4): um botão que abre a lista das ações
// rápidas. Na linha do topo não cabem as 4 com rótulo (visto na OB1.06). Quem abre cada
// formulário é a página (FormulariosRapidos.tsx), fora do bloco fixo do topo.

const ICONE: Record<AcaoRapida, LucideIcon> = {
  diario: NotebookPen,
  pagamento: HandCoins,
  medicao: Ruler,
  decisao: MessageSquareReply,
}

type Props = {
  acoes: readonly DefinicaoAcao[]
  /** Por que a ação está desligada agora; null = pode usar. */
  motivo: (acao: AcaoRapida) => string | null
  onEscolher: (acao: AcaoRapida) => void
  /** Ao abrir a lista (a página confere as planilhas de novo). */
  onAbrir?: () => void
}

export function MenuNovo({ acoes, motivo, onEscolher, onAbrir }: Props) {
  const [aberto, setAberto] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const itens = useRef<(HTMLButtonElement | null)[]>([])
  const idMenu = useId()

  // Aberto: o foco vai para a 1ª ação, e um clique fora fecha.
  useEffect(() => {
    if (!aberto) return
    itens.current[0]?.focus()
    function fora(e: PointerEvent) {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto])

  function abrir() {
    onAbrir?.()
    setAberto(true)
  }

  function fechar() {
    setAberto(false)
    botao.current?.focus()
  }

  function escolher(acao: AcaoRapida) {
    if (motivo(acao)) return // desligada: o motivo já está escrito na linha
    fechar()
    onEscolher(acao)
  }

  // Teclado de menu (padrão WAI-ARIA): setas, Home e End andam; Esc fecha; Tab sai e fecha.
  function teclar(e: KeyboardEvent<HTMLDivElement>) {
    const lista = itens.current.filter((x): x is HTMLButtonElement => x !== null)
    const atual = lista.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const passo = e.key === 'ArrowDown' ? 1 : -1
      lista[(atual + passo + lista.length) % lista.length]?.focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      lista[e.key === 'Home' ? 0 : lista.length - 1]?.focus()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      fechar()
    } else if (e.key === 'Tab') {
      setAberto(false)
    }
  }

  return (
    <div ref={caixa} className="relative" onKeyDown={aberto ? teclar : undefined}>
      <button
        ref={botao}
        type="button"
        aria-haspopup="menu"
        title="Novo nesta obra: diário, pagamento, medição ou decisão"
        aria-expanded={aberto}
        aria-controls={aberto ? idMenu : undefined}
        onClick={() => (aberto ? setAberto(false) : abrir())}
        onKeyDown={e => {
          if (!aberto && e.key === 'ArrowDown') {
            e.preventDefault()
            abrir()
          }
        }}
        className="flex h-8 items-center gap-1.5 bg-sinal px-3 text-[13px] font-medium text-sobre-sinal transition-colors hover:bg-sinal/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sinal"
      >
        {/* Sem setinha, e abaixo de 1280 px só o "+": assim o topo cabe numa linha a 1024 px e o
            nome longo da obra cabe inteiro a 1280 (conferido com a Pavimentação). */}
        <Plus size={15} strokeWidth={2} aria-hidden="true" />
        <span className="hidden xl:inline">Novo</span>
        <span className="sr-only xl:hidden">Novo</span>
      </button>

      {aberto && (
        <div
          id={idMenu}
          role="menu"
          aria-label="Novo nesta obra"
          className="absolute right-0 top-full z-40 mt-2 w-80 border border-linha-escura bg-grafite py-1 shadow-2xl shadow-black/60"
        >
          {acoes.map((a, i) => {
            const Icone = ICONE[a.id]
            const porque = motivo(a.id)
            return (
              <button
                key={a.id}
                ref={el => {
                  itens.current[i] = el
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-disabled={porque ? true : undefined}
                onClick={() => escolher(a.id)}
                className={cn(
                  'flex w-full items-start gap-3 px-3 py-2.5 text-left outline-none transition-colors',
                  'hover:bg-grafite-2 focus-visible:bg-grafite-2 focus-visible:shadow-[inset_3px_0_0_var(--color-sinal)]',
                  porque && 'cursor-not-allowed',
                )}
              >
                <Icone
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={cn('mt-0.5 flex-shrink-0', porque ? 'text-chumbo' : 'text-sinal')}
                />
                <span className="min-w-0">
                  <span className={cn('block text-[13px]', porque ? 'text-texto-escuro-2' : 'text-papel')}>{a.nome}</span>
                  <span className={cn('block text-xs leading-snug', porque ? 'text-atencao-escuro' : 'text-texto-escuro-2')}>
                    {porque ?? a.detalhe}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
