'use client'

// 2.037 · Partes da tela de oportunidades que precisam do navegador: favoritar, lembrar a
// última consulta na conta e importar favoritos que ficaram só no navegador (antes do 2.052).
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'
import {
  desfavoritar, favoritar, importarFavoritos, lerPreferencia, listarFavoritos, salvarPreferencia,
} from '@/services/licitacaoPreferenciasService'
import {
  CONTEXTO_OPORTUNIDADES, CONTEXTO_PESQUISAS, ROTA_OPORTUNIDADES, guardarPesquisa, lerPesquisas, removerPesquisa, type PesquisaSalva,
} from '@/lib/licitacaoOportunidades'
import { BookmarkPlus, BriefcaseBusiness as BriefcasePlus, Star, X } from 'lucide-react'

export function BotaoFavorito({ chave, inicial, compacto = false }: { chave: string; inicial: boolean; compacto?: boolean }) {
  const [marcado, setMarcado] = useState(inicial)
  const [erro, setErro] = useState('')
  async function alternar() {
    const antes = marcado
    setMarcado(!antes)
    setErro('')
    try { await (antes ? desfavoritar(chave) : favoritar(chave)) } catch (e) {
      setMarcado(antes)
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
    }
  }
  return <button type="button" onClick={alternar} aria-pressed={marcado} title={erro || (marcado ? 'Remover dos favoritos' : 'Favoritar')}
    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${marcado
      ? 'border-amber-700 bg-amber-950/60 text-amber-200 hover:bg-amber-950' : 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'}
      ${erro ? 'border-red-700' : ''}`}>
    <Star className={`h-3.5 w-3.5 ${marcado ? 'fill-amber-300 text-amber-300' : ''}`} />
    {!compacto && (marcado ? 'Favorita' : 'Favoritar')}
  </button>
}

/** Guarda a consulta aberta na conta: a tela abre nela na próxima visita. */
export function LembrarConsulta({ consulta }: { consulta: string }) {
  useEffect(() => {
    const espera = setTimeout(() => {
      salvarPreferencia(CONTEXTO_OPORTUNIDADES, { consulta }).catch(() => {})
    }, 500)
    return () => clearTimeout(espera)
  }, [consulta])
  return null
}

/** 2.047 · Registra que quem está logado abriu esta oportunidade (filtro "Ainda não abertas por mim").
 *  Antes da migração 0046 a função não existe e nada acontece. */
export function MarcarVista({ chave }: { chave: string }) {
  useEffect(() => {
    supabase.rpc('licitacao_marcar_vista', { p_chave: chave }).then(() => {}, () => {})
  }, [chave])
  return null
}

/** 2.051 · Pesquisas salvas com nome. Lê a lista guardada antes de gravar, para não apagar o que
 *  outra aba salvou. */
export function PesquisasSalvas({ iniciais, consulta }: { iniciais: PesquisaSalva[]; consulta: string }) {
  const router = useRouter()
  const [lista, setLista] = useState(iniciais)
  const [nome, setNome] = useState('')
  const [aberto, setAberto] = useState(false)
  const [estado, setEstado] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const atual = lista.find(p => p.consulta === consulta)

  async function alterar(mudar: (l: PesquisaSalva[]) => { lista: PesquisaSalva[] } | { erro: string }, sucesso: string) {
    setOcupado(true); setEstado(null)
    try {
      const guardada = lerPesquisas(await lerPreferencia(CONTEXTO_PESQUISAS))
      const r = mudar(guardada)
      if ('erro' in r) { setEstado({ tipo: 'erro', texto: r.erro }); return false }
      await salvarPreferencia(CONTEXTO_PESQUISAS, { lista: r.lista })
      setLista(r.lista); setEstado({ tipo: 'ok', texto: sucesso }); router.refresh()
      return true
    } catch {
      setEstado({ tipo: 'erro', texto: 'Não foi possível salvar. Tente de novo.' }); return false
    } finally { setOcupado(false) }
  }

  return <section aria-label="Pesquisas salvas" className="flex flex-wrap items-center gap-2 text-xs">
    <span className="text-zinc-500">Pesquisas salvas:</span>
    {!lista.length && <span className="text-zinc-600">nenhuma ainda</span>}
    {lista.map(p => <span key={p.nome} className={`inline-flex items-center rounded-full border ${p.consulta === consulta ? 'border-[#FF5A1F] text-zinc-100' : 'border-zinc-700 text-zinc-300'}`}>
      <Link href={`${ROTA_OPORTUNIDADES}?${p.consulta}`} aria-current={p.consulta === consulta || undefined} className="py-1 pl-3 pr-1.5 hover:text-white">{p.nome}</Link>
      <button type="button" disabled={ocupado} aria-label={`Apagar a pesquisa ${p.nome}`} title="Apagar"
        onClick={() => { if (confirm(`Apagar a pesquisa salva "${p.nome}"? A busca em si não é afetada.`)) alterar(l => ({ lista: removerPesquisa(l, p.nome) }), 'Pesquisa apagada.') }}
        className="rounded-full p-1 pr-2 text-zinc-500 hover:text-red-300"><X className="h-3 w-3" /></button>
    </span>)}
    {aberto
      ? <form className="inline-flex items-center gap-1.5" onSubmit={async e => {
          e.preventDefault()
          if (await alterar(l => guardarPesquisa(l, nome, consulta, new Date()), 'Pesquisa salva.')) { setAberto(false); setNome('') }
        }}>
          <input autoFocus value={nome} onChange={e => setNome(e.target.value)} maxLength={60} placeholder="Nome, ex.: Pavimentação Serrana"
            aria-label="Nome da pesquisa" className="w-56 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100" />
          <button disabled={ocupado} className="rounded-lg bg-[#FF5A1F] px-2.5 py-1 font-medium text-white disabled:opacity-60">Salvar</button>
          <button type="button" onClick={() => { setAberto(false); setEstado(null) }} className="px-1.5 py-1 text-zinc-400 hover:text-zinc-200">Cancelar</button>
        </form>
      : !atual && <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-zinc-600 px-3 py-1 text-zinc-300 hover:border-zinc-400 hover:text-white">
          <BookmarkPlus className="h-3.5 w-3.5" /> Salvar esta pesquisa</button>}
    {estado && <span role={estado.tipo === 'erro' ? 'alert' : 'status'} className={estado.tipo === 'erro' ? 'text-red-300' : 'text-emerald-300'}>{estado.texto}</span>}
  </section>
}

const LOCAL_FAVORITOS = 'tyron-pncp-favoritos'
const LOCAL_FILTROS = 'tyron-pncp-filtros'

function lerLocal(chave: string): unknown {
  try { return JSON.parse(localStorage.getItem(chave) ?? 'null') } catch { return null }
}
function apagarLocal(chave: string) {
  try { localStorage.removeItem(chave) } catch {}
}

/** Favoritos marcados antes de irem para a conta: importar (se foram marcados por quem usa) ou descartar. */
export function FavoritosDoNavegador() {
  const [pendentes, setPendentes] = useState<string[]>([])
  const [aviso, setAviso] = useState('')
  useEffect(() => {
    apagarLocal(LOCAL_FILTROS)
    const locais = lerLocal(LOCAL_FAVORITOS)
    if (!Array.isArray(locais) || !locais.length) { apagarLocal(LOCAL_FAVORITOS); return }
    let ativo = true
    listarFavoritos().then(daConta => {
      if (!ativo) return
      const faltam = [...new Set(locais.filter((id): id is string => typeof id === 'string' && !daConta.includes(id)))]
      if (faltam.length) setPendentes(faltam)
      else apagarLocal(LOCAL_FAVORITOS)
    }).catch(() => {})
    return () => { ativo = false }
  }, [])
  async function decidir(importar: boolean) {
    try {
      if (importar) await importarFavoritos(pendentes)
      apagarLocal(LOCAL_FAVORITOS)
      setPendentes([])
      if (importar) location.reload()
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Não foi possível importar os favoritos.')
    }
  }
  if (!pendentes.length) return null
  const botao = 'rounded-lg border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800'
  return <section aria-label="Favoritos deste navegador" className="space-y-3 rounded-xl border border-blue-900 bg-blue-950/40 p-4 text-sm">
    <p>Este navegador guarda {pendentes.length === 1 ? '1 favorito marcado' : `${pendentes.length} favoritos marcados`} antes de os
      favoritos irem para a conta. Se foram marcados por você, importe-os; se o computador é compartilhado, descarte.</p>
    <div className="flex flex-wrap gap-2">
      <button className={botao} onClick={() => decidir(true)}>Importar para minha conta</button>
      <button className={botao} onClick={() => decidir(false)}>Descartar</button>
    </div>
    {aviso && <p role="alert" className="text-amber-200">{aviso}</p>}
  </section>
}

/** 2.068 · Leva a oportunidade para Minhas licitações (uma única vez) e abre o cadastro. */
export function LevarParaMinhas({ chave }: { chave: string }) {
  const router = useRouter()
  const [estado, setEstado] = useState<'pronto' | 'levando' | 'erro'>('pronto')
  const [erro, setErro] = useState('')
  async function levar() {
    setEstado('levando')
    setErro('')
    const { data, error } = await supabase.rpc('licitacao_levar_oportunidade', { p_chave: chave })
    if (error || !data?.id) {
      setEstado('erro')
      setErro(error?.message.includes('licitacao_levar_oportunidade')
        ? 'Função ainda não instalada no banco (migração 0044).' : error?.message ?? 'Não foi possível levar a oportunidade.')
      return
    }
    router.push(`/admin/licitacao/minhas?id=${encodeURIComponent(data.id)}`)
  }
  return <div className="space-y-1">
    <button type="button" onClick={levar} disabled={estado === 'levando'}
      className="inline-flex items-center gap-2 rounded-lg bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-white hover:bg-[#ff6d39] disabled:opacity-60">
      <BriefcasePlus className="h-4 w-4" /> {estado === 'levando' ? 'Levando…' : 'Levar para Minhas licitações'}
    </button>
    {erro && <p role="alert" className="text-xs text-red-300">{erro}</p>}
  </div>
}
