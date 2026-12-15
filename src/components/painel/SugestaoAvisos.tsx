'use client'

import { useEffect, useState } from 'react'
import { BellRing, Loader2, X } from 'lucide-react'
import { ligar, suporte, testar } from '@/lib/painel/pushCliente'

// Convite discreto para ligar as notificações (item 5.06). Só aparece no app já
// instalado (antes disso quem aparece é a SugestaoInstalar), quando o aparelho
// aceita push e a pessoa ainda não respondeu ao pedido do navegador. Fechar é
// lembrado no aparelho; dá para ligar depois em Conta.

const CHAVE = 'obra-aberta:avisos-fechado'

export function SugestaoAvisos({ chave }: { chave: string | null }) {
  const [visivel, setVisivel] = useState(false)
  const [ligando, setLigando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!chave || localStorage.getItem(CHAVE)) return
    const instalado =
      window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    if (!instalado || suporte() !== 'ok' || Notification.permission !== 'default') return
    const t = setTimeout(() => setVisivel(true), 2500)
    return () => clearTimeout(t)
  }, [chave])

  function fechar() {
    localStorage.setItem(CHAVE, '1')
    setVisivel(false)
  }

  async function ativar() {
    setLigando(true)
    setErro(null)
    const r = await ligar(chave!).catch(() => ({ situacao: 'desligado' as const, erro: 'Não foi possível agora. Tente em Conta.' }))
    setLigando(false)
    if (r.erro) return setErro(r.erro)
    if (r.situacao === 'ligado') await testar().catch(() => {})
    fechar()
  }

  if (!visivel) return null

  return (
    <div
      role="dialog"
      aria-label="Ligar notificações"
      className="fixed inset-x-3 bottom-[calc(74px+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md bg-grafite p-4 text-papel shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] ring-1 ring-papel/10 md:bottom-6 md:right-6 md:left-auto print:hidden"
    >
      <div className="flex items-start gap-4">
        <span className="grid size-11 flex-none place-items-center bg-papel/10">
          <BellRing aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">Saiba na hora</p>
          <p className="mt-1 text-[13px] leading-relaxed text-texto-escuro-3">
            Receba um aviso neste celular quando houver uma decisão para você ou novidade no diário.
          </p>
          {erro && (
            <p role="alert" className="mt-2 text-[13px] text-atraso-escuro">
              {erro}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <button onClick={ativar} disabled={ligando} className="inline-flex min-h-11 items-center gap-2 bg-papel px-4 text-[12px] font-medium uppercase tracking-[0.14em] text-grafite disabled:opacity-60">
              {ligando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              Ligar avisos
            </button>
            <button onClick={fechar} className="min-h-11 px-3 text-[12px] uppercase tracking-[0.14em] text-texto-escuro-3 hover:text-papel">
              Agora não
            </button>
          </div>
        </div>
        <button onClick={fechar} aria-label="Fechar" className="-m-2 grid size-11 flex-none place-items-center text-texto-escuro-3 hover:text-papel">
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  )
}
