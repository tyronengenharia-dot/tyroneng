'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { Container } from '@/components/brand/Container'
import { EMPRESA, enderecoEmUmaLinha } from '@/content/empresa'
import { CTA_ORCAMENTO, MENU, PAINEL_NO_AR } from '@/content/navegacao'
import { cn } from '@/lib/utils'

function ativo(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + '/')
}

// Páginas que abrem com foto escura em tela cheia: o cabeçalho começa
// transparente, com logo branco, e fica sólido ao rolar.
const comFotoNoTopo = (p: string) => p === '/' || /^\/obras\/[^/]+$/.test(p)

const ITENS = [
  ...MENU.flatMap(item => ('filhos' in item ? item.filhos : [item])),
  { href: CTA_ORCAMENTO.href, rotulo: 'Contato' },
]

// 2ª revisão de 11/12/2026: cabeçalho mínimo (logo · orçamento · Menu) e menu em
// tela cheia, como em sites de alto padrão. O menu é um diálogo modal: Esc fecha,
// o foco fica preso dentro dele e volta ao botão ao fechar.
export function SiteHeader() {
  const pathname = usePathname()
  const [aberto, setAberto] = useState(false)
  const [rolou, setRolou] = useState(false)
  // some ao rolar para baixo e volta ao rolar para cima: a tela fica para o conteúdo
  const [oculto, setOculto] = useState(false)
  const idMenu = useId()
  const botaoRef = useRef<HTMLButtonElement>(null)
  const painelRef = useRef<HTMLDivElement>(null)

  // Fecha o menu ao navegar (ajuste durante o render, sem efeito)
  const [rotaAnterior, setRotaAnterior] = useState(pathname)
  if (rotaAnterior !== pathname) {
    setRotaAnterior(pathname)
    setAberto(false)
  }

  useEffect(() => {
    let anterior = window.scrollY
    function rolagem() {
      const y = window.scrollY
      setRolou(y > 24)
      if (Math.abs(y - anterior) > 6) {
        setOculto(y > anterior && y > 320)
        anterior = y
      }
    }
    rolagem()
    window.addEventListener('scroll', rolagem, { passive: true })
    return () => window.removeEventListener('scroll', rolagem)
  }, [])

  useEffect(() => {
    if (!aberto) return
    const raiz = document.documentElement
    const antes = raiz.style.overflow
    raiz.style.overflow = 'hidden'
    const botao = botaoRef.current
    painelRef.current?.querySelector<HTMLElement>('[data-primeiro]')?.focus()

    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAberto(false)
        return
      }
      if (e.key !== 'Tab' || !painelRef.current) return
      const focaveis = painelRef.current.querySelectorAll<HTMLElement>('a[href], button')
      const primeiro = focaveis[0]
      const ultimo = focaveis[focaveis.length - 1]
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener('keydown', tecla)
    return () => {
      raiz.style.overflow = antes
      document.removeEventListener('keydown', tecla)
      botao?.focus()
    }
  }, [aberto])

  const escuro = comFotoNoTopo(pathname) && !rolou
  const foco = escuro
    ? 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-papel'
    : 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-grafite'
  const textoLink = 'whitespace-nowrap text-[13px] font-medium uppercase tracking-[0.18em]'

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 transition-[background-color,border-color,color,transform] duration-500',
          oculto && !aberto && '-translate-y-full focus-within:translate-y-0',
          escuro
            ? 'border-b border-transparent bg-transparent text-papel'
            : 'border-b border-concreto bg-papel/95 text-grafite backdrop-blur supports-[backdrop-filter]:bg-papel/85',
        )}
      >
        <Container className="flex h-[84px] items-center justify-between gap-6">
          <Link href="/" className={cn('flex-none', foco)} aria-label="Tyron Engenharia: página inicial">
            <Image
              src={escuro ? '/brand/tyron-logo-branco-240.png' : '/brand/tyron-logo-preto-240.png'} unoptimized
              alt=""
              width={67}
              height={56}
              loading="eager"
              fetchPriority="high"
              className="h-12 w-auto md:h-14"
            />
          </Link>

          <div className="flex items-center gap-10">
            <Link
              href={CTA_ORCAMENTO.href}
              className={cn(
                textoLink,
                'hidden min-h-11 items-center underline decoration-1 underline-offset-[7px] transition-colors md:flex',
                escuro ? 'decoration-papel/40 hover:decoration-papel' : 'decoration-grafite/30 hover:decoration-sinal',
                foco,
              )}
            >
              {CTA_ORCAMENTO.rotulo}
            </Link>
            <button
              ref={botaoRef}
              type="button"
              aria-expanded={aberto}
              aria-controls={idMenu}
              aria-haspopup="dialog"
              onClick={() => setAberto(true)}
              className={cn('group -mr-2 flex min-h-11 items-center gap-4 px-2', textoLink, foco)}
            >
              Menu
              <span aria-hidden="true" className="flex w-7 flex-col items-end gap-[7px]">
                <span className="h-px w-7 bg-current" />
                <span className="h-px w-4 bg-current transition-[width] duration-300 group-hover:w-7" />
              </span>
            </button>
          </div>
        </Container>
      </header>

      {/* Fora do <header>: o backdrop-blur dele prenderia o position: fixed */}
      <div
        id={idMenu}
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        hidden={!aberto}
        className="grao fixed inset-0 z-50 overflow-y-auto bg-noite text-papel"
      >
        <Container className="relative flex min-h-full flex-col">
          <div className="flex h-[84px] flex-none items-center justify-between">
            <Image
              src="/brand/tyron-logo-branco-240.png" unoptimized
              alt=""
              width={67}
              height={56}
              className="h-12 w-auto md:h-14"
            />
            <button
              type="button"
              data-primeiro
              onClick={() => setAberto(false)}
              className={cn(
                '-mr-2 flex min-h-11 items-center gap-4 px-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-papel',
                textoLink,
              )}
            >
              Fechar
              <span aria-hidden="true" className="relative block size-7">
                <span className="absolute left-0 top-1/2 h-px w-7 rotate-45 bg-current" />
                <span className="absolute left-0 top-1/2 h-px w-7 -rotate-45 bg-current" />
              </span>
            </button>
          </div>

          <div className="grid flex-1 gap-14 py-12 lg:grid-cols-[1.4fr_0.6fr] lg:items-end lg:py-16">
            <nav aria-label="Principal">
              <ul>
                {ITENS.map((item, i) => (
                  <li key={item.href} className="menu-item" style={{ animationDelay: `${80 + i * 55}ms` }}>
                    <Link
                      href={item.href}
                      aria-current={ativo(pathname, item.href) ? 'page' : undefined}
                      className="group flex items-baseline gap-6 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-papel"
                    >
                      <span className="sobrelinha w-8 flex-none text-[11px] text-texto-escuro-2">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={cn(
                          'text-[clamp(34px,4.6vw,64px)] font-extralight leading-[1.1] tracking-[-0.03em] transition-[color,transform] duration-500 group-hover:translate-x-3 group-hover:text-papel',
                          ativo(pathname, item.href) ? 'text-papel' : 'text-papel/55',
                        )}
                      >
                        {item.rotulo}
                      </span>
                    </Link>
                  </li>
                ))}
                {PAINEL_NO_AR && (
                  <li className="mt-6">
                    <Link href="/painel" className="sobrelinha text-texto-escuro-2 hover:text-papel">
                      Área do cliente
                    </Link>
                  </li>
                )}
              </ul>
            </nav>

            <div className="menu-item space-y-8 font-light text-texto-escuro-3" style={{ animationDelay: '500ms' }}>
              <div>
                <p className="sobrelinha text-[11px] text-texto-escuro-2">Contato</p>
                <p className="mt-3">
                  <a href={EMPRESA.whatsapp} className="hover:text-papel">
                    WhatsApp {EMPRESA.telefone}
                  </a>
                </p>
                <p className="mt-1">
                  <a href={`mailto:${EMPRESA.email}`} className="hover:text-papel">
                    {EMPRESA.email}
                  </a>
                </p>
                <p className="mt-1">
                  <a href={EMPRESA.instagram.url} className="hover:text-papel">
                    {EMPRESA.instagram.usuario}
                  </a>
                </p>
              </div>
              <div>
                <p className="sobrelinha text-[11px] text-texto-escuro-2">Escritório</p>
                <p className="mt-3 max-w-[18em]">{enderecoEmUmaLinha()}</p>
              </div>
            </div>
          </div>
        </Container>
      </div>
    </>
  )
}
