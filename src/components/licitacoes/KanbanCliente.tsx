'use client'

// 2.069, 2.070, 2.038 · Quadro do Kanban. Arrastar e soltar entre colunas, ou "Mover para…" em cada
// cartão (teclado e leitor de tela). A tela muda na hora; se o banco recusar (outra pessoa moveu antes,
// falta de permissão), volta e diz por quê. Descartar pede o motivo.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { CalendarClock, ListChecks, ListTodo, Star, User } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'
import type { FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import {
  ETAPAS, FASES, acaoDeMover, diasNaEtapa, idCartao, mensagemErroMover, rotuloEtapa, type Cartao, type Etapa, type Fase,
} from '@/lib/licitacaoKanban'

const COR_FASE: Record<Fase, string> = {
  entrada: 'bg-zinc-400', analise: 'bg-sky-400', preparacao: 'bg-amber-400', disputa: 'bg-violet-400', resultado: 'bg-emerald-400',
}
const reais = (v: number | null) => v === null ? null
  : v >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
    : v >= 1e3 ? `R$ ${Math.round(v / 1e3).toLocaleString('pt-BR')} mil` : `R$ ${Math.round(v).toLocaleString('pt-BR')}`
const data = (texto: string | null) => {
  if (!texto) return null
  const d = /^\d{4}-\d{2}-\d{2}$/.test(texto) ? new Date(texto + 'T12:00:00Z') : new Date(texto)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })
}

export function KanbanCliente({ cartoes: iniciais, totais, filtro, podeMover }: {
  cartoes: Cartao[]; totais: { nova: number; favoritada: number }; filtro: FiltroLicitacoes; podeMover: boolean
}) {
  const router = useRouter()
  const [cartoes, setCartoes] = useState(iniciais)
  // Depois de mover, o servidor manda o quadro atualizado: ele substitui o estado local.
  const [recebidos, setRecebidos] = useState(iniciais)
  if (recebidos !== iniciais) { setRecebidos(iniciais); setCartoes(iniciais) }
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [alvo, setAlvo] = useState<Etapa | null>(null)
  const [descarte, setDescarte] = useState<{ cartao: Cartao } | null>(null)
  const arrastando = useRef<string | null>(null)

  const porEtapa = useMemo(() => {
    const m = new Map<Etapa, Cartao[]>(ETAPAS.map(e => [e.id, []]))
    for (const c of cartoes) m.get(c.etapa)?.push(c)
    return m
  }, [cartoes])

  async function mover(c: Cartao, para: Etapa, motivo?: string) {
    const acao = acaoDeMover(c, para)
    if (acao.tipo === 'nada' || !podeMover) return
    if (acao.tipo === 'mover' && acao.pedeMotivo && !motivo) { setDescarte({ cartao: c }); return }
    const antes = cartoes
    setOcupado(idCartao(c)); setAviso(null)
    setCartoes(cs => cs.map(x => idCartao(x) === idCartao(c) ? { ...x, etapa: para } as Cartao : x))
    let erro: { code?: string; message?: string } | null = null
    if (acao.tipo === 'favoritar' || acao.tipo === 'desfavoritar') {
      const r = acao.tipo === 'favoritar'
        ? await supabase.from('licitacao_favoritos').upsert({ chave: acao.chave, origem: 'sistema' }, { onConflict: 'usuario_id,chave', ignoreDuplicates: true })
        : await supabase.from('licitacao_favoritos').delete().eq('chave', acao.chave)
      erro = r.error
    } else if (acao.tipo === 'levar') {
      const r = await supabase.rpc('licitacao_levar_oportunidade', { p_chave: acao.chave })
      erro = r.error ?? (r.data?.id ? null : { message: 'sem cadastro' })
      // Levada entra em "Em análise"; se o destino é outro, move em seguida.
      if (!erro && acao.para !== 'em_analise') {
        const m = await supabase.rpc('licitacao_mover', { p_id: String(r.data.id), p_de: 'em_analise', p_para: acao.para })
        erro = m.error
      }
    } else if (acao.tipo === 'mover') {
      const r = await supabase.rpc('licitacao_mover', { p_id: acao.id, p_de: acao.de, p_para: acao.para, p_motivo: motivo ?? null })
      erro = r.error
    }
    setOcupado(null)
    if (erro) {
      setCartoes(antes)
      setAviso({ texto: mensagemErroMover(erro), erro: true })
      if (erro.code === 'PT409' || erro.code === '40001') router.refresh()
      return
    }
    setAviso({ texto: `"${c.titulo.slice(0, 80)}" foi para ${rotuloEtapa(para)}.`, erro: false })
    router.refresh()
  }

  function soltar(e: DragEvent<HTMLElement>, para: Etapa) {
    e.preventDefault(); setAlvo(null)
    const c = cartoes.find(x => idCartao(x) === (arrastando.current ?? e.dataTransfer.getData('text/plain')))
    arrastando.current = null
    if (c) void mover(c, para)
  }
  function confirmarDescarte(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const motivo = String(new FormData(e.currentTarget).get('motivo') ?? '').trim()
    if (!descarte || motivo.length < 3) return
    const c = descarte.cartao
    setDescarte(null)
    void mover(c, 'descartada', motivo)
  }

  return <div className="space-y-3">
    <p aria-live="polite" className={`mx-auto min-h-5 max-w-7xl text-sm ${aviso?.erro ? 'text-red-300' : 'text-zinc-400'}`}>{aviso?.texto ?? ''}</p>
    {/* contain: o quadro rola por dentro e não alarga a página (o admin é um flex que cresce com o conteúdo). */}
    <div className="overflow-x-auto pb-3 [contain:inline-size]" role="region" aria-label="Quadro de etapas" tabIndex={0}>
      <ol className="flex min-w-max gap-3">
        {ETAPAS.map(etapa => {
          const lista = porEtapa.get(etapa.id) ?? []
          const total = etapa.id === 'nova' || etapa.id === 'favoritada' ? Math.max(totais[etapa.id], lista.length) : lista.length
          return <li key={etapa.id} aria-labelledby={`coluna-${etapa.id}`}
            onDragOver={e => { if (podeMover) { e.preventDefault(); setAlvo(etapa.id) } }} onDragLeave={() => setAlvo(a => a === etapa.id ? null : a)}
            onDrop={e => soltar(e, etapa.id)}
            className={`flex w-72 shrink-0 flex-col rounded-xl border bg-zinc-900 ${alvo === etapa.id ? 'border-zinc-400' : 'border-zinc-800'}`}>
            <div className="border-b border-zinc-800 px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-500">
                <span className={`h-2 w-2 rounded-full ${COR_FASE[etapa.fase]}`} aria-hidden />{FASES[etapa.fase]}</p>
              <h2 id={`coluna-${etapa.id}`} className="mt-0.5 flex items-baseline justify-between gap-2 text-sm font-semibold text-zinc-100">
                {etapa.rotulo}<span className="text-xs font-normal tabular-nums text-zinc-400">{total.toLocaleString('pt-BR')}</span></h2>
            </div>
            <ul className="flex max-h-[calc(100vh-16rem)] min-h-24 flex-col gap-2 overflow-y-auto p-2">
              {lista.map(c => <li key={idCartao(c)}>
                <CartaoKanban c={c} ocupado={ocupado === idCartao(c)} podeMover={podeMover}
                  arrastar={e => { arrastando.current = idCartao(c); e.dataTransfer.setData('text/plain', idCartao(c)); e.dataTransfer.effectAllowed = 'move' }}
                  mover={para => mover(c, para)} />
              </li>)}
              {!lista.length && <li className="px-1 py-3 text-center text-xs text-zinc-600">Nenhuma</li>}
            </ul>
            {(etapa.id === 'nova' || etapa.id === 'favoritada') && total > lista.length && <Link
              href={linkOportunidades(etapa.id === 'favoritada' ? { ...filtro, favoritos: true } : filtro)}
              className="border-t border-zinc-800 px-3 py-2 text-xs text-blue-300 hover:underline">
              Mais {(total - lista.length).toLocaleString('pt-BR')} na lista →</Link>}
          </li>
        })}
      </ol>
    </div>

    {descarte && <div role="dialog" aria-modal="true" aria-labelledby="descarte-titulo" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={confirmarDescarte} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-700 bg-zinc-900 p-5">
        <h2 id="descarte-titulo" className="text-base font-semibold">Descartar licitação</h2>
        <p className="text-sm text-zinc-400">{descarte.cartao.titulo}</p>
        <label className="block space-y-1 text-xs text-zinc-400">Motivo do descarte (fica no histórico)
          <textarea name="motivo" required minLength={3} maxLength={1000} rows={3} autoFocus
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            placeholder="Ex.: fora da capacidade técnica, prazo curto, valor baixo" /></label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setDescarte(null)} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800">Cancelar</button>
          <button type="submit" className="rounded-lg bg-[#FF5A1F] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#ff6d39]">Descartar</button>
        </div>
      </form>
    </div>}
  </div>
}

function CartaoKanban({ c, ocupado, podeMover, arrastar, mover }: {
  c: Cartao; ocupado: boolean; podeMover: boolean; arrastar: (e: DragEvent<HTMLElement>) => void; mover: (para: Etapa) => void
}) {
  const href = c.tipo === 'registro' ? `/admin/licitacao/minhas?id=${encodeURIComponent(c.id)}`
    : `/admin/licitacao/monitoramento/oportunidade?chave=${encodeURIComponent(c.chave)}`
  const dias = c.tipo === 'registro' ? diasNaEtapa(c.etapaDesde) : null
  const prazo = c.tipo === 'registro' ? data(c.entrega) ?? data(c.disputa) : data(c.prazo)
  return <article draggable={podeMover && !ocupado} onDragStart={arrastar} aria-busy={ocupado}
    className={`space-y-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs ${podeMover ? 'cursor-grab active:cursor-grabbing' : ''} ${ocupado ? 'opacity-60' : ''}`}>
    <Link href={href} className="line-clamp-3 text-sm font-medium leading-snug text-zinc-100 hover:underline">{c.titulo}</Link>
    {c.orgao && <p className="truncate text-zinc-400">{c.orgao}</p>}
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-zinc-400">
      {reais(c.valor) && <span className="tabular-nums text-zinc-300">{reais(c.valor)}</span>}
      {prazo && <span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" aria-hidden />
        {c.tipo === 'registro' ? (c.entrega ? 'Entrega' : 'Disputa') : 'Prazo'} {prazo}</span>}
      {c.tipo === 'oportunidade' && c.municipio && <span className="truncate">{c.municipio}</span>}
      {c.tipo === 'registro' && c.pendencias > 0 && <span className="inline-flex items-center gap-1 text-amber-300"><ListChecks className="h-3 w-3" aria-hidden />
        {c.pendencias} {c.pendencias === 1 ? 'pendência' : 'pendências'}</span>}
      {c.tipo === 'registro' && !!c.tarefas?.abertas && <span className={`inline-flex items-center gap-1 ${c.tarefas.atrasadas ? 'text-red-300' : 'text-zinc-300'}`}>
        <ListTodo className="h-3 w-3" aria-hidden />{c.tarefas.abertas} {c.tarefas.abertas === 1 ? 'tarefa' : 'tarefas'}
        {c.tarefas.atrasadas > 0 && `, ${c.tarefas.atrasadas} ${c.tarefas.atrasadas === 1 ? 'atrasada' : 'atrasadas'}`}</span>}
      {c.tipo === 'registro' && c.responsavel && <span className="inline-flex items-center gap-1"><User className="h-3 w-3" aria-hidden />{c.responsavel}</span>}
      {c.tipo === 'oportunidade' && c.etapa === 'favoritada' && <span className="inline-flex items-center gap-1 text-amber-300"><Star className="h-3 w-3" aria-hidden />sua favorita</span>}
    </div>
    <div className="flex items-center justify-between gap-2 border-t border-zinc-800 pt-2">
      <span className="text-zinc-500">{c.tipo === 'oportunidade' ? 'Fora de Minhas licitações'
        : dias === null ? '' : dias === 0 ? 'Nesta etapa desde hoje' : `${dias} ${dias === 1 ? 'dia' : 'dias'} nesta etapa`}</span>
      {podeMover && <select aria-label={`Mover "${c.titulo.slice(0, 60)}" para`} value="" disabled={ocupado}
        onChange={e => { if (e.target.value) mover(e.target.value as Etapa) }}
        className="max-w-32 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs text-zinc-300">
        <option value="">Mover para…</option>
        {(Object.keys(FASES) as Fase[]).map(f => <optgroup key={f} label={FASES[f]}>
          {ETAPAS.filter(e => e.fase === f && e.id !== c.etapa).map(e => <option key={e.id} value={e.id}>{e.rotulo}</option>)}</optgroup>)}
      </select>}
    </div>
  </article>
}
