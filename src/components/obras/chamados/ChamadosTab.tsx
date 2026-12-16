'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabaseClient'
import { Btn, LoadingSpinner } from '@/components/ui'
import { cn } from '@/lib/utils'
import { responderComoEquipe } from '@/app/admin/obras/[id]/acoesChamados'
import { LIMITE_TEXTO, ROTULO_STATUS_EQUIPE, ROTULO_TIPO, type StatusChamado, type TipoChamado } from '@/lib/painel/chamados'

// Aba "Chamados" da obra (item 5.09, migration 0071). O cliente abre no painel
// (/painel/obra/<id>/chamados); a equipe lê aqui (RLS: só leitura) e responde por
// chamado_equipe_responder, que grava a mensagem como "Equipe Tyron" e avisa o
// cliente. Nada se edita nem se apaga.

type Props = { obra_id: string }

type Mensagem = { id: string; autor: 'cliente' | 'equipe'; autor_nome: string; autor_email: string | null; texto: string; criada_em: string }
type Chamado = {
  id: string
  numero: number
  tipo: TipoChamado
  assunto: string
  status: StatusChamado
  aberto_por_nome: string
  aberto_por_email: string
  criado_em: string
  atualizado_em: string
  resolvido_em: string | null
  mensagens: Mensagem[]
}

const COR: Record<StatusChamado, string> = {
  aberto: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  respondido: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  resolvido: 'bg-green-500/10 text-green-400 border-green-500/20',
}

function quando(ts: string | null) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
}

export function ChamadosTab({ obra_id }: Props) {
  const [carregando, setCarregando] = useState(true)
  const [semMigracao, setSemMigracao] = useState(false)
  const [chamados, setChamados] = useState<Chamado[]>([])
  const [filtro, setFiltro] = useState<'ativos' | 'todos'>('ativos')
  const [aberto, setAberto] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from('obra_chamados')
      .select('id, numero, tipo, assunto, status, aberto_por_nome, aberto_por_email, criado_em, atualizado_em, resolvido_em, mensagens:obra_chamado_mensagens(id, autor, autor_nome, autor_email, texto, criada_em)')
      .eq('obra_id', obra_id)
      .order('atualizado_em', { ascending: false })
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') setSemMigracao(true)
      else toast.error('Não foi possível ler os chamados')
      setCarregando(false)
      return
    }
    const lista = ((data ?? []) as Chamado[]).map(c => ({ ...c, mensagens: [...c.mensagens].sort((a, b) => a.criada_em.localeCompare(b.criada_em)) }))
    setChamados(lista)
    setAberto(atual => atual ?? lista.find(c => c.status === 'aberto')?.id ?? null)
    setCarregando(false)
  }, [obra_id])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial da aba (busca no banco e preenche o estado)
    carregar()
  }, [carregar])

  if (carregando) return <LoadingSpinner />
  if (semMigracao) {
    return (
      <p className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 text-sm text-white/50">
        Os chamados do cliente precisam da migration <code className="text-white/80">0071_obra_chamados.sql</code>. Aplique no SQL Editor do Supabase.
      </p>
    )
  }

  const aguardando = chamados.filter(c => c.status === 'aberto').length
  const visiveis = filtro === 'ativos' ? chamados.filter(c => c.status !== 'resolvido') : chamados

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
        <div>
          <p className="text-sm font-semibold text-white">Chamados do cliente</p>
          <p className="mt-0.5 max-w-2xl text-xs text-white/35">
            Dúvidas, pedidos e problemas abertos pelo cliente no painel. A resposta aparece para ele como “Equipe Tyron”, chega por e-mail e no
            celular, e fica registrada. Nada se edita nem se apaga.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {aguardando > 0 && (
            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
              {aguardando} aguardando a equipe
            </span>
          )}
          <div className="flex rounded-lg border border-white/10 p-0.5 text-xs">
            {(['ativos', 'todos'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                className={cn('rounded-md px-2.5 py-1', filtro === f ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/70')}
              >
                {f === 'ativos' ? 'Em andamento' : `Todos (${chamados.length})`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!visiveis.length && (
        <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-white/35">
          {chamados.length ? 'Nenhum chamado em andamento.' : 'O cliente ainda não abriu nenhum chamado. Ele abre em Chamados, no painel da obra.'}
        </p>
      )}

      <ul className="space-y-3">
        {visiveis.map(c => (
          <ItemChamado key={c.id} c={c} aberto={aberto === c.id} onAbrir={() => setAberto(a => (a === c.id ? null : c.id))} onGravado={carregar} />
        ))}
      </ul>
    </section>
  )
}

function ItemChamado({ c, aberto, onAbrir, onGravado }: { c: Chamado; aberto: boolean; onAbrir: () => void; onGravado: () => Promise<void> }) {
  const [texto, setTexto] = useState('')
  const [gravando, setGravando] = useState(false)
  const ultima = c.mensagens[c.mensagens.length - 1]

  async function gravar(status: StatusChamado | null) {
    setGravando(true)
    const r = await responderComoEquipe(c.id, texto, status)
    setGravando(false)
    if (!r.ok) return toast.error(r.erro)
    setTexto('')
    toast.success(
      texto.trim()
        ? r.avisado
          ? 'Resposta enviada e cliente avisado'
          : 'Resposta gravada (o cliente desligou os avisos ou não tem mais acesso)'
        : `Chamado marcado como ${ROTULO_STATUS_EQUIPE[r.status].toLowerCase()}`,
    )
    await onGravado()
  }

  return (
    <li className={cn('rounded-2xl border bg-white/[0.02]', c.status === 'aberto' ? 'border-amber-500/25' : 'border-white/[0.08]')}>
      <button onClick={onAbrir} className="flex w-full flex-wrap items-start justify-between gap-3 p-4 text-left" aria-expanded={aberto}>
        <div className="min-w-0">
          <p className="text-[11px] font-mono uppercase tracking-wider text-white/35">
            Nº {c.numero} · {ROTULO_TIPO[c.tipo]} · {c.aberto_por_nome} · {quando(c.criado_em)}
          </p>
          <p className="mt-1 text-sm font-semibold text-white">{c.assunto}</p>
          {!aberto && ultima && (
            <p className="mt-1 truncate text-xs text-white/40">
              {ultima.autor === 'equipe' ? 'Equipe: ' : ''}
              {ultima.texto}
            </p>
          )}
        </div>
        <span className={cn('rounded-full border px-2.5 py-0.5 text-xs font-semibold', COR[c.status])}>{ROTULO_STATUS_EQUIPE[c.status]}</span>
      </button>

      {aberto && (
        <div className="border-t border-white/[0.06] p-4">
          <ol className="space-y-3">
            {c.mensagens.map(m => (
              <li key={m.id} className={cn('rounded-xl p-3 text-sm', m.autor === 'equipe' ? 'ml-6 border border-orange-500/20 bg-orange-500/[0.06]' : 'mr-6 bg-white/[0.04]')}>
                <p className="text-[11px] text-white/40">
                  {m.autor === 'equipe' ? `Equipe Tyron${m.autor_email ? ` (${m.autor_email})` : ''}` : m.autor_nome} · {quando(m.criada_em)}
                </p>
                <p className="mt-1 whitespace-pre-line text-white/85">{m.texto}</p>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11px] text-white/30">Aberto por {c.aberto_por_email}{c.resolvido_em ? ` · resolvido em ${quando(c.resolvido_em)}` : ''}</p>

          <textarea
            value={texto}
            onChange={e => setTexto(e.target.value)}
            rows={3}
            maxLength={LIMITE_TEXTO}
            placeholder="Resposta para o cliente (ele vê como “Equipe Tyron”)"
            className="mt-4 block w-full resize-y rounded-xl border border-white/10 bg-black/30 p-3 text-sm text-white outline-none placeholder:text-white/25 focus:border-white/30"
          />
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {c.status !== 'resolvido' && !texto.trim() && (
              <Btn disabled={gravando} onClick={() => gravar('resolvido')}>
                Marcar resolvido
              </Btn>
            )}
            {c.status === 'resolvido' && !texto.trim() && (
              <Btn disabled={gravando} onClick={() => gravar('aberto')}>
                Reabrir
              </Btn>
            )}
            <Btn disabled={gravando || !texto.trim()} onClick={() => gravar('resolvido')}>
              Responder e resolver
            </Btn>
            <Btn variant="primary" disabled={gravando || !texto.trim()} onClick={() => gravar(null)}>
              {gravando ? 'Enviando…' : 'Responder'}
            </Btn>
          </div>
        </div>
      )}
    </li>
  )
}
