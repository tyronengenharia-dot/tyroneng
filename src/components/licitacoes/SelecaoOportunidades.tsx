'use client'

// 2.053 · Selecionar várias oportunidades e favoritar (ou tirar das favoritas) de uma vez.
// A lista continua montada no servidor; estas peças só marcam as caixas e mostram a barra de ações.
// A seleção fica na aba do navegador, por pesquisa (licitacaoSelecao.ts).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Star, StarOff, X } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import {
  LIMITE_SELECAO, alternarChave, chaveArmazenada, emLotes, estadoDaPagina, lerSelecao, marcarVarias, podeSelecionarTodas,
  resumoFavoritar, resumoRemover, textoSelecionadas,
} from '@/lib/licitacaoSelecao'

interface Selecao {
  selecionadas: string[]
  marcadas: Set<string>
  chavesDaPagina: string[]
  alternar: (chave: string) => void
  marcarPagina: (marcar: boolean) => void
}
const Contexto = createContext<Selecao | null>(null)

// A seleção mora no sessionStorage; o React lê de lá (useSyncExternalStore) e é avisado a cada gravação.
const EVENTO = 'tyron-selecao'
function assinar(avisar: () => void) {
  window.addEventListener(EVENTO, avisar)
  window.addEventListener('storage', avisar)
  return () => { window.removeEventListener(EVENTO, avisar); window.removeEventListener('storage', avisar) }
}
function lerGuardada(chave: string): string | null {
  try { return sessionStorage.getItem(chave) } catch { return null }
}
function gravar(chave: string, selecao: string[]) {
  try {
    if (selecao.length) sessionStorage.setItem(chave, JSON.stringify(selecao))
    else sessionStorage.removeItem(chave)
  } catch { /* navegador sem armazenamento: a seleção não é guardada */ }
  window.dispatchEvent(new Event(EVENTO))
}

/** Envolve o resultado da pesquisa. `consulta` é a pesquisa sem vista, ordem e página. */
export function SelecaoOportunidades({ consulta, chavesDaPagina, total, filtroBanco, children }: {
  consulta: string; chavesDaPagina: string[]; total: number; filtroBanco: Record<string, unknown> & { favoritos?: boolean }; children: ReactNode
}) {
  const guardar = chaveArmazenada(consulta)
  // No servidor não há sessionStorage: a seleção começa vazia e aparece depois de montar.
  const texto = useSyncExternalStore(assinar, () => lerGuardada(guardar), () => null)
  const selecionadas = useMemo(() => lerSelecao(texto), [texto])
  const setSelecionadas = useCallback((mudar: (s: string[]) => string[]) => gravar(guardar, mudar(lerSelecao(lerGuardada(guardar)))), [guardar])

  const alternar = useCallback((chave: string) => setSelecionadas(s => alternarChave(s, chave)), [setSelecionadas])
  const marcarPagina = useCallback((marcar: boolean) => setSelecionadas(s => marcarVarias(s, chavesDaPagina, marcar)), [setSelecionadas, chavesDaPagina])
  const valor = useMemo<Selecao>(() => ({ selecionadas, marcadas: new Set(selecionadas), chavesDaPagina, alternar, marcarPagina }),
    [selecionadas, chavesDaPagina, alternar, marcarPagina])

  return <Contexto.Provider value={valor}>
    {children}
    <BarraSelecao total={total} filtroBanco={filtroBanco} limpar={() => setSelecionadas(() => [])}
      substituir={chaves => setSelecionadas(s => marcarVarias(s, chaves, true))} />
  </Contexto.Provider>
}

function useSelecao() {
  const s = useContext(Contexto)
  if (!s) throw new Error('SelecaoOportunidades ausente')
  return s
}

/** Caixa de cada oportunidade; `rotulo` é o objeto, para o leitor de tela saber qual é. */
export function CaixaSelecao({ chave, rotulo }: { chave: string; rotulo: string }) {
  const { marcadas, alternar, selecionadas } = useSelecao()
  const marcada = marcadas.has(chave)
  const cheia = !marcada && selecionadas.length >= LIMITE_SELECAO
  return <input type="checkbox" checked={marcada} disabled={cheia} onChange={() => alternar(chave)}
    aria-label={`Selecionar: ${rotulo.slice(0, 120)}`} title={cheia ? `Limite de ${LIMITE_SELECAO.toLocaleString('pt-BR')} selecionadas` : 'Selecionar'}
    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#FF5A1F]" />
}

/** Marca ou desmarca todas as oportunidades da página. `compacto`: só a caixa (cabeçalho da tabela). */
export function SelecionarPagina({ compacto = false }: { compacto?: boolean }) {
  const { selecionadas, chavesDaPagina, marcarPagina } = useSelecao()
  const estado = estadoDaPagina(selecionadas, chavesDaPagina)
  const caixa = useRef<HTMLInputElement>(null)
  useEffect(() => { if (caixa.current) caixa.current.indeterminate = estado === 'parte' }, [estado])
  const rotulo = estado === 'todas' ? 'Desmarcar as desta página' : `Selecionar as ${chavesDaPagina.length.toLocaleString('pt-BR')} desta página`
  const input = <input ref={caixa} type="checkbox" checked={estado === 'todas'} onChange={() => marcarPagina(estado !== 'todas')}
    aria-label={compacto ? rotulo : undefined} title={compacto ? rotulo : undefined} className="h-4 w-4 cursor-pointer accent-[#FF5A1F]" />
  if (compacto) return input
  return <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200">{input}{rotulo}</label>
}

const botao = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors disabled:cursor-wait disabled:opacity-60'

function BarraSelecao({ total, filtroBanco, limpar, substituir }: {
  total: number; filtroBanco: Record<string, unknown> & { favoritos?: boolean }; limpar: () => void; substituir: (chaves: string[]) => void
}) {
  const { selecionadas, chavesDaPagina } = useSelecao()
  const router = useRouter()
  const [ocupado, setOcupado] = useState<'' | 'favoritar' | 'remover' | 'todas'>('')
  const [avisoDado, setAvisoDado] = useState<{ texto: string; erro?: boolean; quantas: number } | null>(null)
  // O aviso vale para a seleção em que foi dado: mudou a seleção, some.
  const aviso = avisoDado && avisoDado.quantas === selecionadas.length ? avisoDado : null
  const setAviso = (a: { texto: string; erro?: boolean } | null) => setAvisoDado(a && { ...a, quantas: selecionadas.length })

  const naPagina = new Set(chavesDaPagina)
  const fora = selecionadas.filter(c => !naPagina.has(c)).length

  async function favoritarTodas() {
    setOcupado('favoritar'); setAviso(null)
    let novas = 0, jaEram = 0
    try {
      for (const lote of emLotes(selecionadas)) {
        const { data, error } = await supabase.from('licitacao_favoritos').select('chave').in('chave', lote)
        if (error) throw error
        const existentes = new Set((data ?? []).map(d => d.chave as string))
        const faltam = lote.filter(c => !existentes.has(c))
        if (faltam.length) {
          const { error: erro } = await supabase.from('licitacao_favoritos')
            .upsert(faltam.map(chave => ({ chave, origem: 'sistema' })), { onConflict: 'usuario_id,chave', ignoreDuplicates: true })
          if (erro) throw erro
        }
        novas += faltam.length; jaEram += existentes.size
      }
      setAviso({ texto: resumoFavoritar(novas, jaEram) })
    } catch {
      setAviso({ texto: `Não foi possível favoritar todas${novas ? ` (${novas.toLocaleString('pt-BR')} já foram)` : ''}. Tente de novo.`, erro: true })
    }
    setOcupado('')
    router.refresh()
  }

  async function removerTodas() {
    setOcupado('remover'); setAviso(null)
    let removidas = 0
    try {
      for (const lote of emLotes(selecionadas)) {
        const { data, error } = await supabase.from('licitacao_favoritos').delete().in('chave', lote).select('chave')
        if (error) throw error
        removidas += data?.length ?? 0
      }
      // Em "Só favoritas" elas saem da lista: a seleção sairia junto, invisível, então é limpa.
      if (filtroBanco.favoritos) { limpar(); setAvisoDado({ texto: resumoRemover(removidas, selecionadas.length), quantas: 0 }) }
      else setAviso({ texto: resumoRemover(removidas, selecionadas.length) })
    } catch {
      setAviso({ texto: `Não foi possível tirar todas das favoritas${removidas ? ` (${removidas.toLocaleString('pt-BR')} já saíram)` : ''}. Tente de novo.`, erro: true })
    }
    setOcupado('')
    router.refresh()
  }

  async function selecionarTodas() {
    setOcupado('todas'); setAviso(null)
    const { data, error } = await supabase.rpc('licitacao_oportunidades_filtradas', { p_filtro: filtroBanco })
      .select('chave').order('chave').limit(LIMITE_SELECAO)
    setOcupado('')
    if (error) { setAviso({ texto: 'Não foi possível selecionar todas. Tente de novo.', erro: true }); return }
    substituir(((data ?? []) as { chave: string }[]).map(d => d.chave))
  }

  // A região fica sempre na página, para o aviso ser lido mesmo quando a seleção some.
  return <div role="region" aria-label="Seleção" className={selecionadas.length || aviso ? 'sticky bottom-3 z-20' : ''}>
    {(selecionadas.length > 0 || aviso) && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-600 bg-zinc-900/95 p-3 text-sm shadow-lg shadow-black/40 backdrop-blur">
      {selecionadas.length > 0 && <>
        <strong className="mr-1 font-medium text-zinc-100">{textoSelecionadas(selecionadas.length, fora)}</strong>
        {podeSelecionarTodas(total, selecionadas.length) && total > chavesDaPagina.length &&
          <button type="button" onClick={selecionarTodas} disabled={!!ocupado} className="text-xs text-blue-300 hover:underline disabled:opacity-60">
            {ocupado === 'todas' ? 'Selecionando…' : `Selecionar as ${total.toLocaleString('pt-BR')} com estes filtros`}</button>}
        {total > LIMITE_SELECAO && selecionadas.length < LIMITE_SELECAO &&
          <span className="text-xs text-zinc-500">Para agir sobre mais de uma página de cada vez, refine os filtros até {LIMITE_SELECAO.toLocaleString('pt-BR')}.</span>}
        <span className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={favoritarTodas} disabled={!!ocupado}
            className={`${botao} border-amber-700 bg-amber-950/60 text-amber-200 hover:bg-amber-950`}>
            <Star className="h-3.5 w-3.5" /> {ocupado === 'favoritar' ? 'Favoritando…' : 'Favoritar'}</button>
          <button type="button" onClick={removerTodas} disabled={!!ocupado}
            className={`${botao} border-zinc-700 text-zinc-300 hover:bg-zinc-800`}>
            <StarOff className="h-3.5 w-3.5" /> {ocupado === 'remover' ? 'Removendo…' : 'Tirar das favoritas'}</button>
          <button type="button" onClick={limpar} disabled={!!ocupado}
            className={`${botao} border-zinc-800 text-zinc-400 hover:text-zinc-200`}>
            <X className="h-3.5 w-3.5" /> Limpar seleção</button>
        </span>
      </>}
      <p role={aviso?.erro ? 'alert' : 'status'} className={`w-full text-xs ${aviso?.erro ? 'text-red-300' : 'text-emerald-300'} ${aviso ? '' : 'sr-only'}`}>
        {aviso?.texto}</p>
    </div>}
  </div>
}
