'use client'
// 2.087 · Falha inesperada ao montar uma tela da Central (Next 16: `retry` lê os dados de novo no servidor).
// A barra de módulos (layout) continua visível. No servidor o erro vem sem a mensagem original; o código
// (digest) acha o registro correspondente nos logs.
import { useEffect } from 'react'
import Link from 'next/link'
import { TriangleAlert } from 'lucide-react'

export default function ErroCentral({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error('Falha ao abrir a tela da Central', error) }, [error])
  const codigo = error instanceof Error ? (error as Error & { digest?: string }).digest ?? '' : ''
  return <div className="mx-auto max-w-xl p-4 sm:p-10">
    <div role="alert" className="space-y-3 rounded-xl border border-red-900 bg-red-950/60 p-5 text-sm text-red-100">
      <h1 className="flex items-center gap-2 text-lg font-semibold"><TriangleAlert aria-hidden className="h-5 w-5" /> Esta tela não abriu</h1>
      <p>Pode ser uma falha passageira na conexão ou na leitura do banco. Abrir a tela não altera nenhum dado.</p>
      {codigo && <p className="text-xs text-red-300">Código para o suporte: {codigo}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" onClick={() => retry()}
          className="rounded-lg bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-[#141619] hover:brightness-110">Tentar de novo</button>
        <Link href="/admin/licitacao" className="rounded-lg border border-red-800 px-4 py-2 text-sm text-red-100 hover:bg-red-900">Ir para o Painel</Link>
      </div>
    </div>
  </div>
}
