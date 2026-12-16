'use client'

// 2.066, 2.071 · Histórico e notas de uma licitação de Minhas licitações: movimentações de etapa (quem,
// quando, de onde para onde e motivo) e notas ou decisões da equipe, com autoria.
import { useEffect, useState } from 'react'
import { ArrowRightLeft, Gavel, StickyNote } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { comNovaTentativa } from '@/lib/licitacaoSessao'
import { faltaEstrutura, listaFalada, partesComFalha } from '@/lib/licitacaoLeituras'
import {
  LIMITE_NOTA, TIPOS_NOTA, formatarQuando, mensagemErroNotas, montarHistorico, validarNota,
  type ItemHistorico, type MovimentacaoLinha, type NotaLinha, type TipoNota,
} from '@/lib/licitacaoHistorico'

interface Dados { itens: ItemHistorico[]; aviso: string | null; erro: string | null }

async function carregar(licitacaoId: string, meuId: string | null): Promise<Dados> {
  const [m, n] = await Promise.all([
    comNovaTentativa(() => supabase.from('licitacao_movimentacoes').select('id,de,para,motivo,autor,em').eq('licitacao_id', licitacaoId)
      .order('em', { ascending: false }).limit(300)),
    comNovaTentativa(() => supabase.from('licitacao_notas').select('id,tipo,texto,autor,criada_em,editada_em').eq('licitacao_id', licitacaoId)
      .order('criada_em', { ascending: false }).limit(300)),
  ])
  const falhas = partesComFalha([['as mudanças de etapa', m, true], ['as notas', n, true]])
  const movimentacoes = (m.error ? [] : m.data ?? []) as MovimentacaoLinha[]
  const notas = (n.error ? [] : n.data ?? []) as NotaLinha[]
  const ids = [...new Set([...movimentacoes.map(x => x.autor), ...notas.map(x => x.autor)].filter((x): x is string => !!x && x !== meuId))]
  const nomes = new Map<string, string>()
  if (ids.length) {
    const r = await comNovaTentativa(() => supabase.rpc('licitacao_autores', { p_ids: ids }))
    for (const a of (r.data ?? []) as { autor: string; nome: string }[]) nomes.set(a.autor, a.nome)
  }
  return {
    itens: montarHistorico(movimentacoes, notas, nomes, meuId),
    // Sem a 0053 (notas) ou a 0051 (etapas) a parte some com aviso da migração; outra falha é dita, com "Tentar de novo".
    aviso: n.error && faltaEstrutura(n.error) ? mensagemErroNotas(n.error) : null,
    erro: falhas.length ? `Não foi possível ler ${listaFalada(falhas)}.` : null,
  }
}

export function HistoricoLicitacao({ licitacaoId, meuId, versao, isAdmin = false }: { licitacaoId: string; meuId: string | null; versao: number; isAdmin?: boolean }) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [recarga, setRecarga] = useState(0)
  const [texto, setTexto] = useState('')
  const [tipo, setTipo] = useState<TipoNota>('nota')
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null)
  const [editando, setEditando] = useState<{ id: number; texto: string; tipo: TipoNota } | null>(null)
  const [apagando, setApagando] = useState<number | null>(null)

  useEffect(() => {
    let vivo = true
    carregar(licitacaoId, meuId).then(d => { if (vivo) setDados(d) })
    return () => { vivo = false }
  }, [licitacaoId, meuId, versao, recarga])

  // Trocar de licitação limpa o rascunho e as ações abertas.
  const [atual, setAtual] = useState(licitacaoId)
  if (atual !== licitacaoId) {
    setAtual(licitacaoId); setDados(null); setTexto(''); setTipo('nota'); setEditando(null); setApagando(null); setMensagem(null)
  }

  async function salvar() {
    const v = validarNota(texto)
    if (!v.ok) { setMensagem({ texto: v.erro, erro: true }); return }
    setSalvando(true); setMensagem(null)
    const { error } = await supabase.from('licitacao_notas').insert({ licitacao_id: licitacaoId, tipo, texto: v.texto })
    setSalvando(false)
    if (error) { setMensagem({ texto: mensagemErroNotas(error), erro: true }); return }
    setTexto(''); setTipo('nota'); setMensagem({ texto: `${TIPOS_NOTA[tipo]} salva.`, erro: false }); setRecarga(x => x + 1)
  }

  async function salvarEdicao() {
    if (!editando) return
    const v = validarNota(editando.texto)
    if (!v.ok) { setMensagem({ texto: v.erro, erro: true }); return }
    setSalvando(true); setMensagem(null)
    // Sem permissão, o banco não muda nada e não devolve linha (RLS).
    const { data, error } = await supabase.from('licitacao_notas').update({ texto: v.texto, tipo: editando.tipo }).eq('id', editando.id).select('id')
    setSalvando(false)
    if (error || !data?.length) { setMensagem({ texto: mensagemErroNotas(error ?? { code: '42501' }), erro: true }); return }
    setEditando(null); setMensagem({ texto: 'Nota alterada.', erro: false }); setRecarga(x => x + 1)
  }

  async function apagar(id: number) {
    setSalvando(true); setMensagem(null)
    const { data, error } = await supabase.from('licitacao_notas').delete().eq('id', id).select('id')
    setSalvando(false); setApagando(null)
    if (error || !data?.length) { setMensagem({ texto: mensagemErroNotas(error ?? { code: '42501' }), erro: true }); return }
    setMensagem({ texto: 'Nota apagada.', erro: false }); setRecarga(x => x + 1)
  }

  const itens = dados?.itens ?? []
  const totalNotas = itens.filter(i => i.tipo === 'nota').length
  const semNotas = !!dados?.aviso

  return <section aria-labelledby="historico-titulo" className="rounded-xl border border-zinc-800 bg-zinc-900">
    <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-800 px-5 py-3">
      <h2 id="historico-titulo" className="text-sm font-semibold text-zinc-100">Histórico e notas</h2>
      <p className="text-xs text-zinc-500">{dados ? `${itens.length - totalNotas} ${itens.length - totalNotas === 1 ? 'movimentação' : 'movimentações'} · ${totalNotas} ${totalNotas === 1 ? 'nota ou decisão' : 'notas e decisões'}` : 'Carregando…'}</p>
    </header>

    <div className="space-y-4 p-5">
      {semNotas
        ? <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">{dados?.aviso}</p>
        : <form className="space-y-2" onSubmit={e => { e.preventDefault(); salvar() }}>
          <fieldset className="flex items-center gap-4 text-xs text-zinc-300">
            <legend className="sr-only">Tipo do registro</legend>
            {(Object.keys(TIPOS_NOTA) as TipoNota[]).map(t => <label key={t} className="flex items-center gap-1.5">
              <input type="radio" name="tipo-nota" value={t} checked={tipo === t} onChange={() => setTipo(t)} className="accent-[#FF5A1F]" />
              {TIPOS_NOTA[t]}</label>)}
          </fieldset>
          <label htmlFor="nova-nota" className="sr-only">Texto da nota ou decisão</label>
          <textarea id="nova-nota" value={texto} onChange={e => setTexto(e.target.value)} maxLength={LIMITE_NOTA} rows={3}
            placeholder={tipo === 'decisao' ? 'Ex.: Vamos participar; teto de desconto 12%.' : 'Ex.: Visita técnica marcada para 18/12 às 10h.'}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-[#FF5A1F]/60" />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-zinc-600">{texto.length}/{LIMITE_NOTA}</span>
            <button type="submit" disabled={salvando || !texto.trim()}
              className="rounded-lg bg-[#FF5A1F] px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#e14d17] disabled:opacity-40">
              {salvando ? 'Salvando…' : `Salvar ${TIPOS_NOTA[tipo].toLowerCase()}`}</button>
          </div>
        </form>}

      <p aria-live="polite" className={`text-xs ${mensagem?.erro ? 'text-red-400' : 'text-emerald-400'}`}>{mensagem?.texto}</p>
      {dados?.erro && <p role="alert" className="text-xs text-red-400">{dados.erro}
        <button type="button" onClick={() => { setDados(null); setRecarga(x => x + 1) }}
          className="ml-2 font-medium text-red-200 underline hover:no-underline">Tentar de novo</button></p>}
      {dados && !itens.length && !dados.erro && <p className="text-xs text-zinc-500">Nada registrado ainda.</p>}

      <ol className="space-y-3">
        {itens.map(i => {
          const Icone = i.tipo === 'movimentacao' ? ArrowRightLeft : i.tipoNota === 'decisao' ? Gavel : StickyNote
          const emEdicao = i.tipo === 'nota' && editando?.id === i.id
          return <li key={i.chave} className="flex gap-3">
            <span aria-hidden className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${i.tipo === 'movimentacao'
              ? 'bg-sky-500/10 text-sky-400' : i.tipoNota === 'decisao' ? 'bg-amber-500/10 text-amber-400' : 'bg-zinc-800 text-zinc-300'}`}>
              <Icone className="h-3.5 w-3.5" /></span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[11px] text-zinc-500">
                <span className="font-medium text-zinc-300">{i.autor}</span>
                {' · '}<time dateTime={i.em}>{formatarQuando(i.em)}</time>
                {i.tipo === 'nota' && <> · {TIPOS_NOTA[i.tipoNota]}{i.editadaEm && <> · editada em {formatarQuando(i.editadaEm)}</>}</>}
              </p>
              {i.tipo === 'movimentacao'
                ? <p className="text-sm text-zinc-200">{i.texto}{i.motivo && <span className="block text-xs text-zinc-400">Motivo: {i.motivo}</span>}</p>
                : emEdicao && editando
                  ? <div className="space-y-2">
                    <label htmlFor={`editar-${i.id}`} className="sr-only">Editar nota</label>
                    <textarea id={`editar-${i.id}`} value={editando.texto} maxLength={LIMITE_NOTA} rows={3}
                      onChange={e => setEditando({ ...editando, texto: e.target.value })}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-[#FF5A1F]/60" />
                    <div className="flex items-center gap-2 text-xs">
                      <label className="sr-only" htmlFor={`tipo-${i.id}`}>Tipo</label>
                      <select id={`tipo-${i.id}`} value={editando.tipo} onChange={e => setEditando({ ...editando, tipo: e.target.value as TipoNota })}
                        className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-300">
                        {(Object.keys(TIPOS_NOTA) as TipoNota[]).map(t => <option key={t} value={t}>{TIPOS_NOTA[t]}</option>)}
                      </select>
                      <button type="button" onClick={salvarEdicao} disabled={salvando} className="rounded bg-[#FF5A1F] px-3 py-1 text-white disabled:opacity-40">Salvar</button>
                      <button type="button" onClick={() => setEditando(null)} className="px-2 py-1 text-zinc-400 hover:text-white">Cancelar</button>
                    </div>
                  </div>
                  : <p className="whitespace-pre-wrap break-words text-sm text-zinc-200">{i.texto}</p>}
              {i.tipo === 'nota' && !emEdicao && (i.deMim || isAdmin) && <div className="flex gap-3 text-[11px]">
                {i.deMim && <button type="button" onClick={() => { setEditando({ id: i.id, texto: i.texto, tipo: i.tipoNota }); setApagando(null) }}
                  className="text-zinc-400 hover:text-white">Editar</button>}
                {apagando === i.id
                  ? <><span className="text-zinc-400">Apagar esta nota?</span>
                    <button type="button" onClick={() => apagar(i.id)} disabled={salvando} className="text-red-400 hover:text-red-300">Sim, apagar</button>
                    <button type="button" onClick={() => setApagando(null)} className="text-zinc-400 hover:text-white">Não</button></>
                  : <button type="button" onClick={() => setApagando(i.id)} className="text-zinc-400 hover:text-red-400">Apagar</button>}
              </div>}
            </div>
          </li>
        })}
      </ol>
    </div>
  </section>
}
