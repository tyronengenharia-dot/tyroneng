'use client'

// 2.037 · Partes da tela de oportunidades que precisam do navegador: favoritar, lembrar a
// última consulta na conta e importar favoritos que ficaram só no navegador (antes do 2.052).
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'
import {
  desfavoritar, favoritar, importarFavoritos, listarFavoritos, salvarPreferencia,
} from '@/services/licitacaoPreferenciasService'
import { CONTEXTO_OPORTUNIDADES } from '@/lib/licitacaoOportunidades'
import { BriefcaseBusiness as BriefcasePlus, Star } from 'lucide-react'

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
