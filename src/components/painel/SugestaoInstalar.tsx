'use client'

import { useEffect, useState } from 'react'
import { Share, X } from 'lucide-react'

// Sugere instalar o painel na tela inicial (é um aplicativo web: PWA).
// Android/Chrome: botão que abre o pedido do próprio navegador.
// iPhone/Safari: instrução (o Safari não tem pedido automático).
// Some se já estiver instalado ou se a pessoa fechar (lembrado no aparelho).

type PedidoInstalacao = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

const CHAVE = 'obra-aberta:instalar-fechado'

export function SugestaoInstalar() {
  const [pedido, setPedido] = useState<PedidoInstalacao | null>(null)
  const [ios, setIos] = useState(false)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    const instalado =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    if (instalado || localStorage.getItem(CHAVE)) return

    const ua = navigator.userAgent
    const ehIos = /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)
    let timer: ReturnType<typeof setTimeout> | undefined
    if (ehIos) {
      timer = setTimeout(() => {
        setIos(true)
        setVisivel(true)
      }, 2500)
    }

    const aoPedir = (e: Event) => {
      e.preventDefault()
      setPedido(e as PedidoInstalacao)
      setVisivel(true)
    }
    window.addEventListener('beforeinstallprompt', aoPedir)
    return () => {
      window.removeEventListener('beforeinstallprompt', aoPedir)
      if (timer) clearTimeout(timer)
    }
  }, [])

  function fechar() {
    localStorage.setItem(CHAVE, '1')
    setVisivel(false)
  }

  async function instalar() {
    if (!pedido) return
    await pedido.prompt()
    await pedido.userChoice
    fechar()
  }

  if (!visivel || (!pedido && !ios)) return null

  return (
    <div
      role="dialog"
      aria-label="Instalar o Obra Aberta"
      className="fixed inset-x-3 bottom-[calc(74px+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md bg-grafite p-4 text-papel shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] ring-1 ring-papel/10 md:bottom-6 md:right-6 md:left-auto print:hidden"
    >
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- ícone pequeno local */}
        <img src="/painel/icone-192.png" alt="" width={44} height={44} className="size-11 flex-none" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">Tenha a obra na tela inicial</p>
          {ios ? (
            <p className="mt-1 text-[13px] leading-relaxed text-texto-escuro-3">
              Toque em <Share aria-label="Compartilhar" className="inline size-4 -translate-y-0.5" strokeWidth={1.6} /> e
              depois em <strong className="font-medium text-papel">Adicionar à Tela de Início</strong>.
            </p>
          ) : (
            <p className="mt-1 text-[13px] leading-relaxed text-texto-escuro-3">
              Abre como aplicativo, sem barra do navegador. Não ocupa espaço.
            </p>
          )}
          {!ios && (
            <button
              onClick={instalar}
              className="mt-3 h-10 bg-papel px-5 text-[12px] font-medium uppercase tracking-[0.16em] text-grafite hover:bg-branco"
            >
              Instalar
            </button>
          )}
        </div>
        <button onClick={fechar} aria-label="Fechar" className="-m-2 flex size-11 flex-none items-center justify-center text-texto-escuro-2 hover:text-papel">
          <X aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  )
}
