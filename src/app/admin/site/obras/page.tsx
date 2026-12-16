'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Eye, ExternalLink, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { classeBotao } from '@/components/obras-do-site/comum'
import { Miniatura } from '@/components/obras-do-site/Fotos'
import { PainelPublicacao } from '@/components/obras-do-site/PainelPublicacao'
import { UsoFotos } from '@/components/obras-do-site/UsoFotos'
import { Btn, EmptyState, Input, LoadingSpinner, Modal, Select } from '@/components/ui'
import { EMPRESA } from '@/content/empresa'
import { TIPOS_OBRA_SITE, faltaParaPublicar, type ObraSite, type TipoObraSite } from '@/lib/siteObras'
import { cn } from '@/lib/utils'
import { gatilhoConfigurado } from './acoes'
import {
  criarObraSite,
  lerEstadoSite,
  listarObrasSite,
  reordenarObrasSite,
  usoFotosSite,
  type EstadoSite,
  type UsoFotosSite,
} from '@/services/siteObrasService'

// Obras do site (6.01): o portfólio de tyronengenharia.com/obras. Só admin.
// A ordem daqui é a do site; a primeira obra publicada é o destaque da home.

function NovaObra({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<TipoObraSite>('Residencial')
  const [salvando, setSalvando] = useState(false)

  async function criar() {
    if (nome.trim().length < 2) {
      toast.error('Dê um nome à obra')
      return
    }
    setSalvando(true)
    const r = await criarObraSite(nome, tipo)
    setSalvando(false)
    if ('erro' in r) {
      toast.error(r.erro)
      return
    }
    router.push(`/admin/site/obras/${r.id}`)
  }

  return (
    <Modal
      title="Nova obra no site"
      subtitle="Começa como rascunho: só vai ao site quando você publicar"
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn variant="primary" size="md" onClick={criar} disabled={salvando}>
            {salvando ? 'Criando...' : 'Criar e abrir'}
          </Btn>
        </>
      }
    >
      <Input
        label="Nome no site"
        required
        placeholder="Ex.: Casa Joá, Apartamento Leblon, Clínica Ipanema"
        value={nome}
        maxLength={80}
        onChange={e => setNome(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && criar()}
        autoFocus
      />
      <Select
        label="Tipo"
        value={tipo}
        onChange={e => setTipo(e.target.value as TipoObraSite)}
        options={TIPOS_OBRA_SITE.map(t => ({ value: t, label: t }))}
      />
      <p className="text-xs leading-relaxed text-white/40">
        Só obra real, com autorização do cliente para mostrar o nome, as fotos e os números.
      </p>
    </Modal>
  )
}

export default function ObrasDoSitePage() {
  const [lista, setLista] = useState<ObraSite[]>([])
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'sem-migracao' | 'erro'>('carregando')
  const [erro, setErro] = useState('')
  const [site, setSite] = useState<EstadoSite | null>(null)
  const [gatilho, setGatilho] = useState<boolean | null>(null)
  const [uso, setUso] = useState<UsoFotosSite | null>(null)
  const [nova, setNova] = useState(false)
  const [movendo, setMovendo] = useState(false)

  const aplicar = useCallback(
    (r: Awaited<ReturnType<typeof listarObrasSite>>, e: EstadoSite | null, u: UsoFotosSite | null) => {
      if (!r.ok) {
        setEstado(r.semMigracao ? 'sem-migracao' : 'erro')
        setErro(r.erro)
        return
      }
      setLista(r.dados)
      setSite(e)
      setUso(u)
      setEstado('ok')
    },
    [],
  )

  /** Lê de novo a lista, o estado do site e o espaço (depois de mover, publicar ou limpar). */
  const carregar = useCallback(async () => {
    const [r, e, u] = await Promise.all([listarObrasSite(), lerEstadoSite(), usoFotosSite()])
    aplicar(r, e, u)
  }, [aplicar])

  useEffect(() => {
    let ativo = true
    ;(async () => {
      const [r, e, u, g] = await Promise.all([listarObrasSite(), lerEstadoSite(), usoFotosSite(), gatilhoConfigurado()])
      if (!ativo) return
      setGatilho(g)
      aplicar(r, e, u)
    })()
    return () => {
      ativo = false
    }
  }, [aplicar])

  async function mover(i: number, delta: -1 | 1) {
    const j = i + delta
    if (j < 0 || j >= lista.length || movendo) return
    const reordenada = [...lista]
    ;[reordenada[i], reordenada[j]] = [reordenada[j], reordenada[i]]
    setLista(reordenada)
    setMovendo(true)
    const falha = await reordenarObrasSite(reordenada.map(o => o.id))
    setMovendo(false)
    if (falha) toast.error(falha)
    await carregar()
  }

  const publicadas = lista.filter(o => o.publicada)
  const destaque = publicadas[0]?.id

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Obras do site</h1>
          <p className="text-sm text-gray-400">
            O portfólio de {EMPRESA.url.replace('https://', '')}/obras. A ordem daqui é a do site, e a primeira obra publicada
            é o destaque da home.
          </p>
        </div>
        {estado === 'ok' && (
          <Btn variant="primary" size="md" onClick={() => setNova(true)}>
            <Plus size={15} /> Nova obra
          </Btn>
        )}
      </div>

      {estado === 'carregando' && <LoadingSpinner />}
      {estado === 'sem-migracao' && (
        <p className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-sm text-amber-200/80">
          Para usar, aplique <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/0069_site_obras.sql</code> no
          SQL Editor do Supabase.
        </p>
      )}
      {estado === 'erro' && <p className="text-sm text-red-300">Não foi possível carregar as obras do site. {erro}</p>}

      {estado === 'ok' && (
        <>
          <PainelPublicacao estado={site} gatilho={gatilho} publicadas={publicadas.map(o => o.nome)} onPublicado={carregar} />

          {lista.length === 0 ? (
            <EmptyState message='Nenhuma obra ainda. Clique em "Nova obra" para começar.' />
          ) : (
            <ul className="space-y-3">
              {lista.map((o, i) => {
                const falta = o.publicada ? [] : faltaParaPublicar(o)
                return (
                  <li
                    key={o.id}
                    className={cn(
                      'flex flex-wrap items-center gap-4 rounded-2xl border bg-[#111] p-4',
                      o.publicada ? 'border-white/[0.08]' : 'border-dashed border-white/[0.12]',
                    )}
                  >
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => mover(i, -1)}
                        disabled={i === 0 || movendo}
                        aria-label={`Subir ${o.nome} na lista`}
                        className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-20"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => mover(i, 1)}
                        disabled={i === lista.length - 1 || movendo}
                        aria-label={`Descer ${o.nome} na lista`}
                        className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-20"
                      >
                        <ArrowDown size={14} />
                      </button>
                    </div>

                    <Link href={`/admin/site/obras/${o.id}`} className="shrink-0" tabIndex={-1} aria-hidden="true">
                      {o.capa ? (
                        <Miniatura foto={o.capa} proporcao="4 / 3" sizes="120px" className="w-28" />
                      ) : (
                        <div className="flex aspect-[4/3] w-28 items-center justify-center rounded-lg border border-dashed border-white/10 text-[11px] text-white/30">
                          sem capa
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/site/obras/${o.id}`}
                          className="truncate text-base font-semibold text-white hover:underline"
                        >
                          {o.nome}
                        </Link>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-medium',
                            o.publicada ? 'bg-green-500/15 text-green-300' : 'bg-white/10 text-white/60',
                          )}
                        >
                          {o.publicada ? 'Publicada' : 'Rascunho'}
                        </span>
                        {o.id === destaque && (
                          <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[11px] font-medium text-orange-300">
                            Destaque da home
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-white/45">
                        {[o.tipo, o.categoria, o.cidade, o.ano].filter(Boolean).join(' · ')}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-white/30">/obras/{o.slug}</p>
                      {falta.length > 0 && (
                        <p className="mt-1 text-xs text-amber-200/70">
                          Para publicar falta: {falta.slice(0, 4).join(', ')}
                          {falta.length > 4 && ` e mais ${falta.length - 4}`}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <a href={`/obras/previa/${o.id}`} target="_blank" rel="noopener" className={classeBotao()}>
                        <Eye size={13} /> Prévia
                      </a>
                      {o.publicada && (
                        <a
                          href={`${EMPRESA.url}/obras/${o.slug}`}
                          target="_blank"
                          rel="noopener"
                          title="Página no ar (muda depois de publicar)"
                          className={classeBotao()}
                        >
                          <ExternalLink size={13} /> No site
                        </a>
                      )}
                      <Link href={`/admin/site/obras/${o.id}`} className={classeBotao('primary')}>
                        Editar
                      </Link>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          <UsoFotos uso={uso} estado={site} onLimpo={carregar} />
        </>
      )}

      {nova && <NovaObra onClose={() => setNova(false)} />}
    </div>
  )
}
