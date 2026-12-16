'use client'

// 2.072 · Custos de participação de uma licitação de Minhas licitações (0059): o que foi gasto para
// participar e as garantias de proposta, que voltam. A equipe lança; quem lançou ou um admin corrige e apaga.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { comNovaTentativa } from '@/lib/licitacaoSessao'
import { faltaEstrutura } from '@/lib/licitacaoLeituras'
import { hojeBrasilia } from '@/lib/licitacaoTarefas'
import {
  CATEGORIAS_CUSTO, LIMITE_DESCRICAO_CUSTO, mensagemErroCustos, reais, resumoCustos, validarCusto, type CustoLinha,
} from '@/lib/licitacaoCustos'

interface Dados { custos: CustoLinha[]; aviso: string | null; repetir: boolean }
async function carregar(licitacaoId: string): Promise<Dados> {
  // 2.087 · Leitura derrubada pela trava de login é repetida; falha de verdade é dita, com "Tentar de novo".
  const r = await comNovaTentativa(() => supabase.from('licitacao_custos')
    .select('id,categoria,descricao,valor,data,devolvida_em,criado_por,criado_em,editado_em')
    .eq('licitacao_id', licitacaoId).order('data', { ascending: false }).order('id', { ascending: false }).limit(500))
  return {
    custos: (r.error ? [] : r.data ?? []) as CustoLinha[],
    aviso: !r.error ? null : faltaEstrutura(r.error) ? mensagemErroCustos(r.error) : 'Não foi possível carregar os custos.',
    repetir: !!r.error && !faltaEstrutura(r.error),
  }
}

const CAMPO = 'rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-[#FF5A1F]/60'
const NOME = new Map(CATEGORIAS_CUSTO.map(c => [c.id, c.rotulo]))
const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
interface Rascunho { categoria: string; descricao: string; valor: string; data: string }
const vazio = (hoje: string): Rascunho => ({ categoria: 'documentos', descricao: '', valor: '', data: hoje })
const paraTexto = (v: number | string) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function CustosLicitacao({ licitacaoId, meuId, isAdmin = false }: { licitacaoId: string; meuId: string | null; isAdmin?: boolean }) {
  const hoje = hojeBrasilia()
  const [dados, setDados] = useState<Dados | null>(null)
  const [recarga, setRecarga] = useState(0)
  const [novo, setNovo] = useState<Rascunho>(() => vazio(hoje))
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
    setAtual(licitacaoId); setDados(null); setNovo(vazio(hoje)); setEditando(null); setApagando(null); setMensagem(null)
  }

  const resumo = resumoCustos(dados?.custos ?? [])

  async function executar(acao: () => PromiseLike<{ data: unknown[] | null; error: { code?: string; message?: string } | null }>, ok: string) {
    setOcupado(true); setMensagem(null)
    const { data, error } = await acao()
    setOcupado(false)
    // Sem permissão, a regra de acesso não muda nada e não devolve linha.
    if (error || !data?.length) { setMensagem({ texto: mensagemErroCustos(error ?? { code: '42501' }), erro: true }); return false }
    setMensagem({ texto: ok, erro: false }); setRecarga(x => x + 1)
    return true
  }

  async function lancar() {
    const v = validarCusto(novo, hoje)
    if (!v.ok) { setMensagem({ texto: v.erro, erro: true }); return }
    if (await executar(() => supabase.from('licitacao_custos').insert({ licitacao_id: licitacaoId, ...v.custo }).select('id'), 'Custo lançado.'))
      setNovo({ ...vazio(hoje), categoria: novo.categoria })
  }
  async function salvarEdicao() {
    if (!editando) return
    const v = validarCusto(editando, hoje)
    if (!v.ok) { setMensagem({ texto: v.erro, erro: true }); return }
    if (await executar(() => supabase.from('licitacao_custos').update(v.custo).eq('id', editando.id).select('id'), 'Custo alterado.')) setEditando(null)
  }
  const devolver = (c: CustoLinha, devolvida: boolean) => executar(() => supabase.from('licitacao_custos')
    .update({ devolvida_em: devolvida ? hoje : null }).eq('id', c.id).select('id'), devolvida ? 'Garantia marcada como devolvida.' : 'Devolução desfeita.')
  async function apagar(id: number) {
    await executar(() => supabase.from('licitacao_custos').delete().eq('id', id).select('id'), 'Custo apagado.')
    setApagando(null)
  }

  const campos = (r: Rascunho, mudar: (r: Rascunho) => void, prefixo: string) => <>
    <label htmlFor={`${prefixo}-categoria`} className="sr-only">Categoria</label>
    <select id={`${prefixo}-categoria`} value={r.categoria} onChange={e => mudar({ ...r, categoria: e.target.value })} className={CAMPO}
      title={CATEGORIAS_CUSTO.find(c => c.id === r.categoria)?.exemplo}>
      {CATEGORIAS_CUSTO.map(c => <option key={c.id} value={c.id}>{c.rotulo}</option>)}
    </select>
    <label htmlFor={`${prefixo}-descricao`} className="sr-only">Descrição</label>
    <input id={`${prefixo}-descricao`} value={r.descricao} maxLength={LIMITE_DESCRICAO_CUSTO} required
      placeholder={CATEGORIAS_CUSTO.find(c => c.id === r.categoria)?.exemplo}
      onChange={e => mudar({ ...r, descricao: e.target.value })} className={`${CAMPO} min-w-56 flex-1 placeholder:text-zinc-600`} />
    <label htmlFor={`${prefixo}-valor`} className="sr-only">Valor em reais</label>
    <input id={`${prefixo}-valor`} inputMode="decimal" value={r.valor} placeholder="R$ 0,00" required
      onChange={e => mudar({ ...r, valor: e.target.value })} className={`${CAMPO} w-28 text-right tabular-nums placeholder:text-zinc-600`} />
    <label htmlFor={`${prefixo}-data`} className="sr-only">Data do custo</label>
    <input id={`${prefixo}-data`} type="date" max={hoje} value={r.data} required onChange={e => mudar({ ...r, data: e.target.value })} className={CAMPO} />
  </>

  function linha(c: CustoLinha) {
    const pode = c.criado_por === meuId || isAdmin
    if (editando?.id === c.id) return <li key={c.id} className="rounded-lg border border-zinc-700 bg-zinc-950/60 px-3 py-2">
      <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); salvarEdicao() }}>
        {campos(editando, r => setEditando({ ...editando, ...r }), `custo-${c.id}`)}
        <button type="submit" disabled={ocupado} className="rounded bg-[#FF5A1F] px-3 py-1 text-xs text-white disabled:opacity-40">Salvar</button>
        <button type="button" onClick={() => setEditando(null)} className="px-2 py-1 text-xs text-zinc-400 hover:text-white">Cancelar</button>
      </form>
    </li>
    return <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
      <span className="w-20 shrink-0 text-xs tabular-nums text-zinc-500">{dataBr(c.data)}</span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm text-zinc-100">{c.descricao}</span>
        <span className="block text-[11px] text-zinc-500">{NOME.get(c.categoria)}
          {c.categoria === 'garantia' && (c.devolvida_em ? ` · devolvida em ${dataBr(c.devolvida_em)}` : ' · a devolver')}
          {c.editado_em && ' · editado'}</span>
      </span>
      <strong className={`text-sm tabular-nums ${c.categoria === 'garantia' ? 'text-zinc-300' : 'text-white'}`}>{reais(Number(c.valor))}</strong>
      {pode && <span className="flex w-full flex-wrap justify-end gap-3 text-[11px] sm:w-auto">
        {c.categoria === 'garantia' && <button type="button" disabled={ocupado} onClick={() => devolver(c, !c.devolvida_em)} className="text-zinc-400 hover:text-white">
          {c.devolvida_em ? 'Desfazer devolução' : 'Marcar devolvida'}</button>}
        <button type="button" className="text-zinc-400 hover:text-white" onClick={() => {
          setEditando({ id: c.id, categoria: c.categoria, descricao: c.descricao, valor: paraTexto(c.valor), data: c.data }); setApagando(null) }}>Editar</button>
        {apagando === c.id
          ? <><span className="text-zinc-400">Apagar este custo?</span>
            <button type="button" onClick={() => apagar(c.id)} disabled={ocupado} className="text-red-400 hover:text-red-300">Sim, apagar</button>
            <button type="button" onClick={() => setApagando(null)} className="text-zinc-400 hover:text-white">Não</button></>
          : <button type="button" onClick={() => setApagando(c.id)} className="text-zinc-400 hover:text-red-400">Apagar</button>}
      </span>}
    </li>
  }

  const lista = dados?.custos ?? []
  return <section aria-labelledby="custos-titulo" className="rounded-xl border border-zinc-800 bg-zinc-900">
    <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-800 px-5 py-3">
      <h2 id="custos-titulo" className="text-sm font-semibold text-zinc-100">Custos de participação</h2>
      {dados && !dados.aviso && <p className="text-xs text-zinc-400">Gasto <strong className="tabular-nums text-white">{reais(resumo.gasto)}</strong>
        {resumo.garantias > 0 && <> · garantias a devolver <strong className="tabular-nums text-zinc-200">{reais(resumo.aDevolver)}</strong></>}</p>}
    </header>
    <div className="space-y-3 p-5">
      {!dados ? <p className="text-xs text-zinc-500">Carregando…</p> : dados.aviso
        ? <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">{dados.aviso}
          {dados.repetir && <button type="button" onClick={() => { setDados(null); setRecarga(x => x + 1) }}
            className="ml-2 font-medium text-amber-100 underline hover:no-underline">Tentar de novo</button>}</p>
        : <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); lancar() }}>
          {campos(novo, setNovo, 'novo-custo')}
          <button type="submit" disabled={ocupado || !novo.descricao.trim() || !novo.valor.trim()}
            className="rounded-lg bg-[#FF5A1F] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#e14d17] disabled:opacity-40">Lançar</button>
        </form>}
      <p aria-live="polite" className={`text-xs ${mensagem?.erro ? 'text-red-400' : 'text-emerald-400'}`}>{mensagem?.texto}</p>
      {dados && !dados.aviso && !lista.length && <p className="text-xs text-zinc-500">Nenhum custo lançado. Certidões, viagens, taxas de plataforma e garantias entram aqui.</p>}
      {resumo.porCategoria.length > 1 && <p className="text-[11px] text-zinc-500">
        {resumo.porCategoria.map(c => `${c.rotulo}: ${reais(c.valor)}`).join(' · ')}</p>}
      {!!lista.length && <ul className="space-y-2">{lista.map(linha)}</ul>}
      {resumo.garantias > 0 && <p className="text-[11px] text-zinc-500">Garantias não somam no gasto: voltam depois do resultado. Marque a devolução quando o dinheiro entrar.</p>}
    </div>
  </section>
}
