'use client'

// 2.067 · Tarefas de uma licitação de Minhas licitações: o que fazer, quem faz e até quando.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import {
  LIMITE_TITULO_TAREFA, hojeBrasilia, mensagemErroTarefas, nomeResponsavel, ordenarTarefas, prazoTarefa, resumoTarefas,
  validarTarefa, type MembroEquipe, type SituacaoPrazo, type TarefaLinha,
} from '@/lib/licitacaoTarefas'

interface Dados { tarefas: TarefaLinha[]; equipe: MembroEquipe[]; aviso: string | null }

async function carregar(licitacaoId: string): Promise<Dados> {
  const [t, e] = await Promise.all([
    supabase.from('licitacao_tarefas').select('id,titulo,responsavel,vence_em,concluida_em,concluida_por,criada_por,criada_em')
      .eq('licitacao_id', licitacaoId).limit(500),
    supabase.rpc('licitacao_equipe'),
  ])
  return {
    tarefas: (t.error ? [] : t.data ?? []) as TarefaLinha[],
    equipe: (e.error ? [] : e.data ?? []) as MembroEquipe[],
    aviso: t.error ? mensagemErroTarefas(t.error) : null,
  }
}

const COR_PRAZO: Record<SituacaoPrazo, string> = {
  atrasada: 'border-red-500/40 bg-red-500/10 text-red-300',
  hoje: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  breve: 'border-amber-500/20 text-amber-200',
  futura: 'border-zinc-700 text-zinc-400',
  sem_prazo: 'border-zinc-800 text-zinc-500',
  concluida: 'border-emerald-500/30 text-emerald-300',
}
const CAMPO = 'rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-[#FF5A1F]/60'

interface Rascunho { titulo: string; responsavel: string; venceEm: string }
const VAZIO: Rascunho = { titulo: '', responsavel: '', venceEm: '' }

/** isAdmin vem da página (uma só leitura do papel): ler a sessão em vários componentes ao mesmo tempo disputa a trava do Supabase. */
export function TarefasLicitacao({ licitacaoId, meuId, isAdmin = false }: { licitacaoId: string; meuId: string | null; isAdmin?: boolean }) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [recarga, setRecarga] = useState(0)
  const [novo, setNovo] = useState<Rascunho>(VAZIO)
  const [editando, setEditando] = useState<(Rascunho & { id: number }) | null>(null)
  const [apagando, setApagando] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null)

  useEffect(() => {
    let vivo = true
    carregar(licitacaoId).then(d => { if (vivo) setDados(d) })
    return () => { vivo = false }
  }, [licitacaoId, recarga])

  const [atual, setAtual] = useState(licitacaoId)
  if (atual !== licitacaoId) {
    setAtual(licitacaoId); setDados(null); setNovo(VAZIO); setEditando(null); setApagando(null); setMensagem(null)
  }

  const hoje = hojeBrasilia()
  const equipe = new Map((dados?.equipe ?? []).map(m => [m.usuario, m.nome]))
  const { abertas, concluidas } = ordenarTarefas(dados?.tarefas ?? [])
  const resumo = resumoTarefas(dados?.tarefas ?? [], hoje)

  async function executar(acao: () => PromiseLike<{ data: unknown[] | null; error: { code?: string; message?: string } | null }>, ok: string) {
    setOcupado(true); setMensagem(null)
    const { data, error } = await acao()
    setOcupado(false)
    // Sem permissão, a regra de acesso não muda nada e não devolve linha.
    if (error || !data?.length) { setMensagem({ texto: mensagemErroTarefas(error ?? { code: '42501' }), erro: true }); return false }
    setMensagem({ texto: ok, erro: false }); setRecarga(x => x + 1)
    return true
  }

  async function criar() {
    const v = validarTarefa(novo.titulo, novo.venceEm)
    if (!v.ok) { setMensagem({ texto: v.erro, erro: true }); return }
    const feito = await executar(() => supabase.from('licitacao_tarefas')
      .insert({ licitacao_id: licitacaoId, titulo: v.titulo, responsavel: novo.responsavel || null, vence_em: v.venceEm }).select('id'), 'Tarefa criada.')
    if (feito) setNovo(VAZIO)
  }

  async function salvarEdicao() {
    if (!editando) return
    const v = validarTarefa(editando.titulo, editando.venceEm)
    if (!v.ok) { setMensagem({ texto: v.erro, erro: true }); return }
    const feito = await executar(() => supabase.from('licitacao_tarefas')
      .update({ titulo: v.titulo, responsavel: editando.responsavel || null, vence_em: v.venceEm }).eq('id', editando.id).select('id'), 'Tarefa alterada.')
    if (feito) setEditando(null)
  }

  // O banco grava quem concluiu e quando; reabrir limpa os dois.
  const alternar = (t: TarefaLinha) => executar(() => supabase.from('licitacao_tarefas')
    .update({ concluida_em: t.concluida_em ? null : new Date().toISOString() }).eq('id', t.id).select('id'),
    t.concluida_em ? `"${t.titulo.slice(0, 60)}" reaberta.` : `"${t.titulo.slice(0, 60)}" concluída.`)

  async function apagar(id: number) {
    await executar(() => supabase.from('licitacao_tarefas').delete().eq('id', id).select('id'), 'Tarefa apagada.')
    setApagando(null)
  }

  const opcoesResponsavel = <>
    <option value="">Sem responsável</option>
    {meuId && equipe.has(meuId) && <option value={meuId}>Você</option>}
    {(dados?.equipe ?? []).filter(m => m.usuario !== meuId).map(m => <option key={m.usuario} value={m.usuario}>{m.nome}</option>)}
  </>

  function linha(t: TarefaLinha) {
    const prazo = prazoTarefa(t, hoje)
    const emEdicao = editando?.id === t.id
    const podeApagar = t.criada_por === meuId || isAdmin
    return <li key={t.id} className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
      <input type="checkbox" checked={!!t.concluida_em} disabled={ocupado} onChange={() => alternar(t)}
        aria-label={`${t.concluida_em ? 'Reabrir' : 'Concluir'}: ${t.titulo}`} className="mt-1 h-4 w-4 accent-[#FF5A1F]" />
      {emEdicao && editando
        ? <form className="flex flex-1 flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); salvarEdicao() }}>
          <label htmlFor={`tarefa-titulo-${t.id}`} className="sr-only">Tarefa</label>
          <input id={`tarefa-titulo-${t.id}`} value={editando.titulo} maxLength={LIMITE_TITULO_TAREFA} required
            onChange={e => setEditando({ ...editando, titulo: e.target.value })} className={`${CAMPO} min-w-56 flex-1`} />
          <label htmlFor={`tarefa-resp-${t.id}`} className="sr-only">Responsável</label>
          <select id={`tarefa-resp-${t.id}`} value={editando.responsavel} onChange={e => setEditando({ ...editando, responsavel: e.target.value })} className={CAMPO}>
            {opcoesResponsavel}
            {editando.responsavel && !equipe.has(editando.responsavel) && <option value={editando.responsavel}>Fora da equipe</option>}
          </select>
          <label htmlFor={`tarefa-prazo-${t.id}`} className="sr-only">Vencimento</label>
          <input id={`tarefa-prazo-${t.id}`} type="date" value={editando.venceEm} onChange={e => setEditando({ ...editando, venceEm: e.target.value })} className={CAMPO} />
          <button type="submit" disabled={ocupado} className="rounded bg-[#FF5A1F] px-3 py-1 text-xs text-white disabled:opacity-40">Salvar</button>
          <button type="button" onClick={() => setEditando(null)} className="px-2 py-1 text-xs text-zinc-400 hover:text-white">Cancelar</button>
        </form>
        : <div className="min-w-0 flex-1 space-y-1">
          <p className={`break-words text-sm ${t.concluida_em ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>{t.titulo}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
            <span className={`rounded-full border px-2 py-0.5 ${COR_PRAZO[prazo.situacao]}`}>{prazo.texto}</span>
            <span>{nomeResponsavel(t.responsavel, equipe, meuId)}</span>
            {t.concluida_em && <span>por {nomeResponsavel(t.concluida_por, equipe, meuId)} em {new Date(t.concluida_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span>}
            {!t.concluida_em && <button type="button" className="text-zinc-400 hover:text-white"
              onClick={() => { setEditando({ id: t.id, titulo: t.titulo, responsavel: t.responsavel ?? '', venceEm: t.vence_em ?? '' }); setApagando(null) }}>Editar</button>}
            {podeApagar && (apagando === t.id
              ? <><span className="text-zinc-400">Apagar esta tarefa?</span>
                <button type="button" onClick={() => apagar(t.id)} disabled={ocupado} className="text-red-400 hover:text-red-300">Sim, apagar</button>
                <button type="button" onClick={() => setApagando(null)} className="text-zinc-400 hover:text-white">Não</button></>
              : <button type="button" onClick={() => setApagando(t.id)} className="text-zinc-400 hover:text-red-400">Apagar</button>)}
          </p>
        </div>}
    </li>
  }

  return <section aria-labelledby="tarefas-titulo" className="rounded-xl border border-zinc-800 bg-zinc-900">
    <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-800 px-5 py-3">
      <h2 id="tarefas-titulo" className="text-sm font-semibold text-zinc-100">Tarefas</h2>
      <p className="text-xs text-zinc-500">{!dados ? 'Carregando…' : dados.aviso ? '' : `${resumo.abertas} ${resumo.abertas === 1 ? 'aberta' : 'abertas'}`
        + (resumo.atrasadas ? ` · ${resumo.atrasadas} ${resumo.atrasadas === 1 ? 'atrasada' : 'atrasadas'}` : '')
        + ` · ${resumo.concluidas} ${resumo.concluidas === 1 ? 'concluída' : 'concluídas'}`}</p>
    </header>
    <div className="space-y-3 p-5">
      {dados?.aviso
        ? <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">{dados.aviso}</p>
        : <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); criar() }}>
          <label htmlFor="nova-tarefa" className="sr-only">Nova tarefa</label>
          <input id="nova-tarefa" value={novo.titulo} maxLength={LIMITE_TITULO_TAREFA} placeholder="Ex.: Pedir certidão negativa de débitos"
            onChange={e => setNovo({ ...novo, titulo: e.target.value })} className={`${CAMPO} min-w-64 flex-1 placeholder:text-zinc-600`} />
          <label htmlFor="nova-tarefa-resp" className="sr-only">Responsável</label>
          <select id="nova-tarefa-resp" value={novo.responsavel} onChange={e => setNovo({ ...novo, responsavel: e.target.value })} className={CAMPO}>
            {opcoesResponsavel}
          </select>
          <label htmlFor="nova-tarefa-prazo" className="sr-only">Vencimento</label>
          <input id="nova-tarefa-prazo" type="date" min={hoje} value={novo.venceEm} onChange={e => setNovo({ ...novo, venceEm: e.target.value })} className={CAMPO} />
          <button type="submit" disabled={ocupado || !novo.titulo.trim()}
            className="rounded-lg bg-[#FF5A1F] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#e14d17] disabled:opacity-40">Adicionar</button>
        </form>}
      <p aria-live="polite" className={`text-xs ${mensagem?.erro ? 'text-red-400' : 'text-emerald-400'}`}>{mensagem?.texto}</p>
      {dados && !dados.aviso && !abertas.length && <p className="text-xs text-zinc-500">{concluidas.length ? 'Todas as tarefas foram concluídas.' : 'Nenhuma tarefa ainda.'}</p>}
      {!!abertas.length && <ul className="space-y-2">{abertas.map(linha)}</ul>}
      {!!concluidas.length && <details className="group">
        <summary className="cursor-pointer text-xs text-zinc-400 hover:text-white">Concluídas ({concluidas.length})</summary>
        <ul className="mt-2 space-y-2">{concluidas.map(linha)}</ul>
      </details>}
    </div>
  </section>
}
