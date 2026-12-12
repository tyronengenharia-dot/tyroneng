'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'

// 1.033 · Dispara /api/coletas/sincronizar e mostra o andamento lendo
// licitacao_coletas_situacao a cada 3 s enquanto a coleta roda.

interface Andamento { paginas: number | null; lidos: number | null }

export function BotaoSincronizar({ fonte }: { fonte: string }) {
  const router = useRouter()
  const [rodando, setRodando] = useState(false)
  const [inicio, setInicio] = useState(0)
  const [agora, setAgora] = useState(0)
  const [andamento, setAndamento] = useState<Andamento>()
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>()

  useEffect(() => {
    if (!rodando) return
    let ativo = true
    const ler = async () => {
      const { data } = await supabase.from('licitacao_coletas_situacao')
        .select('pendente_paginas,pendente_lidos').eq('fonte', fonte).maybeSingle()
      if (ativo && data) setAndamento({ paginas: data.pendente_paginas, lidos: data.pendente_lidos })
      if (ativo) setAgora(Date.now())
    }
    const intervalo = setInterval(ler, 3000)
    return () => { ativo = false; clearInterval(intervalo) }
  }, [rodando, fonte])

  async function sincronizar() {
    setRodando(true)
    setInicio(Date.now())
    setAgora(Date.now())
    setAndamento(undefined)
    setMensagem(undefined)
    try {
      const resposta = await fetch('/api/coletas/sincronizar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fonte }),
      })
      const dados = await resposta.json().catch(() => ({}))
      setMensagem({ texto: dados.mensagem ?? dados.erro ?? `Falha HTTP ${resposta.status}.`, erro: !resposta.ok })
    } catch {
      setMensagem({ texto: 'A conexão caiu antes da resposta. A coleta pode ter continuado; confira a situação.', erro: true })
    } finally {
      setRodando(false)
      router.refresh()
    }
  }

  const segundos = Math.max(0, Math.round((agora - inicio) / 1000))
  return <div className="space-y-1 pt-1">
    <button type="button" onClick={sincronizar} disabled={rodando}
      className="rounded bg-zinc-800 px-3 py-1 text-xs text-zinc-100 hover:bg-zinc-700 disabled:opacity-60">
      {rodando ? 'Sincronizando…' : 'Sincronizar agora'}
    </button>
    {rodando && <p role="status" className="text-xs text-zinc-300">
      {segundos} s{andamento?.paginas ? ` · ${andamento.paginas} páginas, ${andamento.lidos?.toLocaleString('pt-BR')} registros confirmados` : ''}.
      Pode levar até 5 minutos. Se a página for fechada, o que já foi confirmado fica salvo e a próxima tentativa continua de onde parou.
    </p>}
    {mensagem && <p role={mensagem.erro ? 'alert' : 'status'} className={`text-xs ${mensagem.erro ? 'text-red-300' : 'text-emerald-300'}`}>{mensagem.texto}</p>}
  </div>
}
