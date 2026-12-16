'use client'

// 2.067 · Tarefas de uma licitação de Minhas licitações: o que fazer, quem faz e até quando.
// 2.072 · Prazos internos são tarefas marcadas (0059), sugeridas a partir da entrega e da sessão.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { comNovaTentativa } from '@/lib/licitacaoSessao'
import { faltaEstrutura } from '@/lib/licitacaoLeituras'
import {
  LIMITE_TITULO_TAREFA, MARCOS, hojeBrasilia, mensagemErroTarefas, nomeResponsavel, ordenarTarefas, prazoTarefa, resumoTarefas,
  sugerirPrazos, validarTarefa, type Marco, type MembroEquipe, type SituacaoPrazo, type TarefaLinha,
} from '@/lib/licitacaoTarefas'

interface Dados { tarefas: TarefaLinha[]; equipe: MembroEquipe[]; aviso: string | null; repetir: boolean; comMarco: boolean }
const COLUNAS = 'id,titulo,responsavel,vence_em,concluida_em,concluida_por,criada_por,criada_em'

async function carregar(licitacaoId: string): Promise<Dados> {
  // 2.087 · Leituras derrubadas pela trava de login são repetidas; falha de verdade não vira lista vazia.
  const ler = (colunas: string) => comNovaTentativa(() => supabase.from('licitacao_tarefas').select(colunas).eq('licitacao_id', licitacaoId).limit(500))
  const [primeira, e] = await Promise.all([ler(`${COLUNAS},marco`), comNovaTentativa(() => supabase.rpc('licitacao_equipe'))])
  // Sem a 0059 não há a coluna da marca: as tarefas seguem, sem prazos internos.
  const comMarco = !(primeira.error && /marco/.test(primeira.error.message ?? ''))
  const t = comMarco ? primeira : await ler(COLUNAS)
  return {
    tarefas: (t.error ? [] : t.data ?? []) as unknown as TarefaLinha[],
    equipe: (e.error ? [] : e.data ?? []) as MembroEquipe[],
    aviso: !t.error ? null : faltaEstrutura(t.error) ? mensagemErroTarefas(t.error) : 'Não foi possível carregar as tarefas.',
    repetir: !!t.error && !faltaEstrutura(t.error),
    comMarco,
  }
}
const NOME_MARCO = new Map(MARCOS.map(m => [m.id, m.titulo]))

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
interface SugestaoEditavel { marco: Marco; titulo: string; venceEm: string; incluir: boolean; ajustadoParaHoje: boolean; explica: string }

/** isAdmin vem da página (uma só leitura do papel): ler a sessão em vários componentes ao mesmo tempo disputa a trava do Supabase. */
export function TarefasLicitacao({ licitacaoId, meuId, isAdmin = false, datas }: {
  licitacaoId: string; meuId: string | null; isAdmin?: boolean
  /** Entrega da proposta e sessão pública, para sugerir os prazos internos. */
  datas?: { entrega: string | null; disputa: string | null }
}) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [recarga, setRecarga] = useState(0)
  const [novo, setNovo] = useState<Rascunho>(VAZIO)
  const [editando, setEditando] = useState<(Rascunho & { id: number }) | null>(null)
  const [apagando, setApagando] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null)
  const [sugestoes, setSugestoes] = useState<SugestaoEditavel[] | null>(null)
  const [respPrazos, setRespPrazos] = useState('')

  useEffect(() => {
    let vivo = true
    carregar(licitacaoId).then(d => { if (vivo) setDados(d) })
    return () => { vivo = false }
  }, [licitacaoId, recarga])

  const [atual, setAtual] = useState(licitacaoId)
  if (atual !== licitacaoId) {
    setAtual(licitacaoId); setDados(null); setNovo(VAZIO); setEditando(null); setApagando(null); setMensagem(null); setSugestoes(null)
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

  const marcosFaltando = MARCOS.filter(m => !(dados?.tarefas ?? []).some(t => t.marco === m.id))
  function abrirSugestoes() {
    const lista = sugerirPrazos({ data_entrega: datas?.entrega ?? null, data_disputa: datas?.disputa ?? null }, hoje, (dados?.tarefas ?? []).map(t => t.marco))
    setSugestoes(lista.map(p => ({ marco: p.marco, titulo: p.titulo, venceEm: p.venceEm ?? '', incluir: true, ajustadoParaHoje: p.ajustadoParaHoje, explica: p.explica })))
    setRespPrazos(meuId && equipe.has(meuId) ? meuId : ''); setMensagem(null)
  }
  async function criarPrazos() {
    const escolhidos = (sugestoes ?? []).filter(p => p.incluir)
    if (!escolhidos.length) { setMensagem({ texto: 'Marque ao menos um prazo.', erro: true }); return }
    const feito = await executar(() => supabase.from('licitacao_tarefas').insert(escolhidos.map(p => ({
      licitacao_id: licitacaoId, titulo: p.titulo, marco: p.marco, vence_em: p.venceEm || null, responsavel: respPrazos || null,
    }))).select('id'), `${escolhidos.length} ${escolhidos.length === 1 ? 'prazo interno criado' : 'prazos internos criados'}.`)
    if (feito) setSugestoes(null)
  }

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
          <p className={`break-words text-sm ${t.concluida_em ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>
            {t.marco && <span title={NOME_MARCO.get(t.marco)} className="mr-2 rounded border border-sky-500/40 px-1.5 py-0.5 align-middle text-[10px] font-medium uppercase tracking-wide text-sky-300 no-underline">Prazo interno</span>}
            {t.titulo}</p>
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
        ? <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">{dados.aviso}
          {dados.repetir && <button type="button" onClick={() => { setDados(null); setRecarga(x => x + 1) }}
            className="ml-2 font-medium text-amber-100 underline hover:no-underline">Tentar de novo</button>}</p>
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
      {dados && !dados.aviso && dados.comMarco && !sugestoes && marcosFaltando.length > 0 && <p className="text-xs text-zinc-400">
        <button type="button" onClick={abrirSugestoes} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-zinc-200 hover:border-[#FF5A1F]/60 hover:text-white">
          {marcosFaltando.length === MARCOS.length ? 'Sugerir prazos internos' : `Sugerir os ${marcosFaltando.length} prazos internos que faltam`}</button>
        <span className="ml-2">Esclarecimento, decisão, documentação, orçamento e revisão, contados da entrega e da sessão.</span></p>}
      {sugestoes && <fieldset className="space-y-2 rounded-lg border border-zinc-700 p-3">
        <legend className="px-1 text-xs font-medium text-zinc-200">Prazos internos sugeridos</legend>
        <p className="text-[11px] text-zinc-400">{datas?.entrega || datas?.disputa
          ? 'Datas contadas em dias úteis antes da entrega da proposta e da sessão. Sábados e domingos são pulados, feriados não: confira o calendário e o edital.'
          : 'Esta licitação não tem data de entrega nem de sessão: preencha as datas à mão ou cadastre as datas da licitação antes.'}</p>
        <ul className="space-y-1.5">{sugestoes.map((p, i) => <li key={p.marco} className="flex flex-wrap items-center gap-2 text-xs">
          <input id={`prazo-${p.marco}`} type="checkbox" checked={p.incluir} className="h-4 w-4 accent-[#FF5A1F]"
            onChange={e => setSugestoes(sugestoes.map((x, j) => j === i ? { ...x, incluir: e.target.checked } : x))} />
          <label htmlFor={`prazo-${p.marco}`} className="min-w-56 flex-1 text-zinc-200">{p.titulo}
            <span className="block text-[11px] text-zinc-500">{p.explica}{p.ajustadoParaHoje && ' A data calculada já passou: ficou para hoje.'}</span></label>
          <label htmlFor={`prazo-data-${p.marco}`} className="sr-only">Vencimento: {p.titulo}</label>
          <input id={`prazo-data-${p.marco}`} type="date" value={p.venceEm} disabled={!p.incluir} className={CAMPO}
            onChange={e => setSugestoes(sugestoes.map((x, j) => j === i ? { ...x, venceEm: e.target.value } : x))} />
        </li>)}</ul>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <label htmlFor="prazos-resp" className="text-xs text-zinc-400">Responsável</label>
          <select id="prazos-resp" value={respPrazos} onChange={e => setRespPrazos(e.target.value)} className={CAMPO}>{opcoesResponsavel}</select>
          <button type="button" onClick={criarPrazos} disabled={ocupado} className="rounded-lg bg-[#FF5A1F] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#e14d17] disabled:opacity-40">
            Criar {sugestoes.filter(p => p.incluir).length} {sugestoes.filter(p => p.incluir).length === 1 ? 'prazo' : 'prazos'}</button>
          <button type="button" onClick={() => setSugestoes(null)} className="px-2 py-1 text-xs text-zinc-400 hover:text-white">Cancelar</button>
        </div>
      </fieldset>}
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
