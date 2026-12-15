'use client'
// 2.087 · Aviso de leitura incompleta nas telas da Central, com "Tentar de novo" (lê tudo de novo no servidor).
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RotateCw } from 'lucide-react'
import { fraseFalhaLeitura } from '@/lib/licitacaoLeituras'

export function AvisoLeitura({ partes, className = '' }: { partes: string[]; className?: string }) {
  const router = useRouter()
  const [recarregando, iniciar] = useTransition()
  if (!partes.length) return null
  return <div role="alert" className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-900 bg-amber-950 p-3 text-sm text-amber-200 ${className}`}>
    <p>{fraseFalhaLeitura(partes)}</p>
    <button type="button" onClick={() => iniciar(() => router.refresh())} disabled={recarregando}
      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-900 disabled:opacity-60">
      <RotateCw aria-hidden className={`h-3.5 w-3.5 ${recarregando ? 'animate-spin motion-reduce:animate-none' : ''}`} />
      {recarregando ? 'Lendo de novo…' : 'Tentar de novo'}
    </button>
  </div>
}
