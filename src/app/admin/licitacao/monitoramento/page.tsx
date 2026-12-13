'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import type { ColetaPncp } from '@/lib/pncp'
import { AvisoColetas, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { SeloEvento, type EventoLicitacao } from '@/components/licitacoes/EventosLicitacao'
import { filtroParaParams, lerFiltro, linkComFiltro } from '@/lib/licitacaoFiltros'
import {
  desfavoritar, favoritar, importarFavoritos, lerPreferencia, listarFavoritos, salvarPreferencia,
} from '@/services/licitacaoPreferenciasService'

const termosEngenharia = 'obras, engenharia, reforma, construção, pavimentação, drenagem, saneamento, urbanização, infraestrutura, manutenção predial, instalações elétricas, instalações hidráulicas'
const filtrosIniciais = { cidade: '', orgao: '', termos: termosEngenharia, minimo: '' }
type Filtros = typeof filtrosIniciais
const CONTEXTO = 'monitor_pncp'
// Chaves usadas antes do 2.052, quando tudo ficava só no navegador.
const LOCAL_FILTROS = 'tyron-pncp-filtros'
const LOCAL_FAVORITOS = 'tyron-pncp-favoritos'

function validarFiltros(valor: unknown): Filtros | null {
  if (!valor || typeof valor !== 'object') return null
  const v = valor as Record<string, unknown>
  const texto = (chave: keyof Filtros) => typeof v[chave] === 'string' ? (v[chave] as string).slice(0, 2000) : filtrosIniciais[chave]
  return { cidade: texto('cidade'), orgao: texto('orgao'), termos: texto('termos'), minimo: texto('minimo') }
}

function lerLocal(chave: string): unknown {
  try { return JSON.parse(localStorage.getItem(chave) ?? 'null') } catch { return null }
}

function apagarLocal(chave: string) {
  try { localStorage.removeItem(chave) } catch {}
}
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
})
const campo = 'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100'
const botao = 'rounded-lg border border-zinc-700 px-3 py-2 text-sm hover:bg-zinc-800 disabled:opacity-50'

function dataBrasilia(texto?: string | null) {
  if (!texto) return NaN
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(texto) ? texto : texto + '-03:00')
}

function dominio(endereco: string) {
  try { return new URL(endereco).hostname } catch { return 'link externo' }
}

function formatarData(texto?: string | null) {
  const data = dataBrasilia(texto)
  return Number.isFinite(data) ? dataHora.format(data) : '—'
}

export default function MonitoramentoPage() {
  const [coleta, setColeta] = useState<ColetaPncp & { coletas?: SituacaoColeta[]; eventos?: Record<string, Pick<EventoLicitacao, 'tipo' | 'ocorrido_em' | 'mudancas' | 'ato'>> }>()
  const [filtros, setFiltros] = useState(filtrosIniciais)
  const [favoritos, setFavoritos] = useState<string[]>([])
  const [somenteFavoritos, setSomenteFavoritos] = useState(false)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)
  // Consulta enviada ao servidor (parâmetros do filtro comum) e a que já respondeu.
  const [consultaAplicada, setConsultaAplicada] = useState<string | null>(null)
  const [respondida, setRespondida] = useState('')
  const [agora, setAgora] = useState(0)
  // Favoritos que existiam só neste navegador e aguardam confirmação de titularidade.
  const [favoritosLocais, setFavoritosLocais] = useState<string[]>([])
  const [aviso, setAviso] = useState('')
  const [contaCarregada, setContaCarregada] = useState(false)
  const salvarFiltrosEm = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let ativo = true
    Promise.all([listarFavoritos(), lerPreferencia(CONTEXTO)])
      .then(async ([daConta, preferencia]) => {
        if (!ativo) return
        setFavoritos(daConta)
        const salvos = validarFiltros(preferencia)
        if (salvos) {
          setFiltros(salvos)
        } else {
          // Primeira visita após o 2.052: filtros do navegador passam para a conta.
          const locais = validarFiltros(lerLocal(LOCAL_FILTROS))
          if (locais) {
            setFiltros(locais)
            await salvarPreferencia(CONTEXTO, locais)
          }
        }
        apagarLocal(LOCAL_FILTROS)
        const locais = lerLocal(LOCAL_FAVORITOS)
        const pendentes = Array.isArray(locais)
          ? [...new Set(locais.filter((id): id is string => typeof id === 'string' && !daConta.includes(id)))]
          : []
        if (pendentes.length) setFavoritosLocais(pendentes)
        else apagarLocal(LOCAL_FAVORITOS)
        setContaCarregada(true)
      })
      .catch(error => {
        if (ativo) setAviso(error instanceof Error ? error.message : 'Não foi possível carregar sua conta.')
      })
    return () => { ativo = false }
  }, [])

  // Os filtros da tela viram o filtro comum (2.006) e são aplicados no banco,
  // pelas mesmas regras do catálogo e do dashboard.
  const filtroDaTela = lerFiltro({ busca: filtros.termos, municipio: filtros.cidade, orgao: filtros.orgao, valorMin: filtros.minimo })
  const consulta = filtroParaParams(filtroDaTela).toString()
  const pronto = contaCarregada || aviso !== ''
  const chave = `${consultaAplicada}#${tentativa}`
  const carregando = consultaAplicada === null || respondida !== chave

  useEffect(() => {
    if (!pronto) return
    const espera = setTimeout(() => setConsultaAplicada(consulta), 400)
    return () => clearTimeout(espera)
  }, [consulta, pronto])

  useEffect(() => {
    if (consultaAplicada === null) return
    const abort = new AbortController()
    fetch('/api/monitoramento-pncp' + (consultaAplicada ? '?' + consultaAplicada : ''), { signal: abort.signal })
      .then(async resposta => {
        const dados = await resposta.json()
        if (!resposta.ok) throw new Error(dados.erro)
        setAgora(Date.now())
        setColeta(dados)
        setErro('')
      })
      .catch(error => {
        if (!abort.signal.aborted) setErro(error.message || 'Falha ao carregar o monitoramento.')
      })
      .finally(() => {
        if (!abort.signal.aborted) setRespondida(`${consultaAplicada}#${tentativa}`)
      })
    return () => abort.abort()
  }, [consultaAplicada, tentativa])

  function alterarFiltro(chave: keyof Filtros, valor: string) {
    const novos = { ...filtros, [chave]: valor }
    setFiltros(novos)
    // Grava na conta depois que a digitação para; não sobrescreve antes de ler o que já estava salvo.
    if (!contaCarregada) return
    clearTimeout(salvarFiltrosEm.current)
    salvarFiltrosEm.current = setTimeout(() => {
      salvarPreferencia(CONTEXTO, novos).catch(error => setAviso(error.message))
    }, 700)
  }

  function alternarFavorito(id: string) {
    const marcado = favoritos.includes(id)
    setFavoritos(atuais => marcado ? atuais.filter(item => item !== id) : [...atuais, id])
    ;(marcado ? desfavoritar(id) : favoritar(id)).catch(error => {
      setFavoritos(atuais => marcado ? [...atuais, id] : atuais.filter(item => item !== id))
      setAviso(error.message)
    })
  }

  async function decidirFavoritosLocais(importar: boolean) {
    try {
      if (importar) {
        await importarFavoritos(favoritosLocais)
        setFavoritos(atuais => [...new Set([...atuais, ...favoritosLocais])])
      }
      apagarLocal(LOCAL_FAVORITOS)
      setFavoritosLocais([])
    } catch (error) {
      setAviso(error instanceof Error ? error.message : 'Não foi possível importar os favoritos.')
    }
  }

  // Prazo vencido desde a consulta e favoritos ficam no navegador: desmarcar um favorito tem efeito imediato.
  const resultados = (coleta?.oportunidades ?? []).filter(item =>
    dataBrasilia(item.prazo) > agora && (!somenteFavoritos || favoritos.includes(item.id)))

  return (
    <main className="min-h-full bg-black p-4 text-zinc-100 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <Link href="/admin/licitacao" className="text-sm text-blue-300 hover:underline">← Licitações</Link>
          <h1 className="mt-3 text-2xl font-semibold">Monitoramento de licitações</h1>
          <p className="mt-1 text-sm text-zinc-400">PNCP · Rio de Janeiro · Propostas abertas com prazo nos próximos 90 dias</p>
          {/* Os mesmos filtros seguem para o dashboard e o catálogo, que cobrem todas as fontes e prazos. */}
          <Link href={linkComFiltro('/admin/licitacao/monitoramento/dashboard', filtroDaTela)} className="mr-4 text-sm text-blue-300 hover:underline">
            Dashboard {consulta ? 'com estes filtros' : 'de licitações'} →
          </Link>
          <Link href={linkComFiltro('/admin/licitacao/monitoramento/catalogo', filtroDaTela)} className="text-sm text-blue-300 hover:underline">
            Catálogo {consulta ? 'com estes filtros' : 'e fontes de coleta'} →
          </Link>
        </header>

        <section aria-label="Filtros" className="grid gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">Municípios da unidade compradora
            <input className={campo} placeholder="Separe por vírgulas" value={filtros.cidade}
              onChange={e => alterarFiltro('cidade', e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">Órgãos ou CNPJs
            <input className={campo} placeholder="Separe por vírgulas" value={filtros.orgao}
              onChange={e => alterarFiltro('orgao', e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">Palavras no objeto (qualquer uma)
            <textarea className={campo} rows={2} value={filtros.termos} onChange={e => alterarFiltro('termos', e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">Valor estimado mínimo (R$)
            <input className={campo} type="number" min="0" step="0.01" value={filtros.minimo}
              onChange={e => alterarFiltro('minimo', e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={somenteFavoritos} onChange={e => setSomenteFavoritos(e.target.checked)} />
            Apenas favoritos
          </label>
          <p className="text-xs text-zinc-400 sm:text-right">Filtros e favoritos salvos na sua conta.</p>
        </section>

        {coleta?.coletas && <AvisoColetas situacoes={coleta.coletas} fontes={['PNCP']} />}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-sm text-zinc-300">
            {carregando ? 'Consultando oportunidades…' : coleta && `${resultados.length} oportunidades · Coleta de ${formatarData(coleta.atualizada)}`}
          </p>
          <button className={botao} disabled={carregando} onClick={() => setTentativa(numero => numero + 1)}>Recarregar</button>
        </div>

        {favoritosLocais.length > 0 && (
          <section aria-label="Favoritos deste navegador" className="space-y-3 rounded-xl border border-blue-900 bg-blue-950/40 p-4 text-sm">
            <p>
              Este navegador guarda {favoritosLocais.length === 1 ? '1 favorito marcado' : `${favoritosLocais.length} favoritos marcados`} antes
              de os favoritos irem para a conta. Se foram marcados por você, importe-os; se o computador é compartilhado, descarte.
            </p>
            <div className="flex flex-wrap gap-2">
              <button className={botao} onClick={() => decidirFavoritosLocais(true)}>Importar para minha conta</button>
              <button className={botao} onClick={() => decidirFavoritosLocais(false)}>Descartar</button>
            </div>
          </section>
        )}
        {aviso && <p role="alert" className="rounded-lg border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">{aviso}</p>}
        {erro && <p role="alert" className="rounded-lg border border-red-900 bg-red-950 p-4 text-sm text-red-200">{erro}</p>}
        {coleta && !resultados.length && <p className="rounded-lg border border-zinc-800 p-5 text-sm text-zinc-400">Nenhuma oportunidade com os filtros atuais.</p>}
        <ul className="space-y-3">
          {resultados.map(item => (
            <li key={item.id} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <p className="text-xs text-zinc-400">
                {coleta?.eventos?.[item.id] && <SeloEvento evento={coleta.eventos[item.id]} />}
                {item.situacaoId != null && item.situacaoId !== 1 && (
                  <span className="mr-2 rounded bg-amber-950 px-2 py-0.5 font-medium text-amber-200">
                    {item.situacao ?? 'Situação ' + item.situacaoId}
                  </span>
                )}
                Unidade compradora: {item.municipio} · {item.orgao} · {item.modalidade}
              </p>
              <h2 className="text-sm font-medium">{item.objeto}</h2>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-300">
                <span>{item.valor === null ? 'Valor indisponível' : moeda.format(item.valor)}</span>
                <span>Publicação {formatarData(item.publicada)}</span>
                <span>Abertura {formatarData(item.abertura)}</span>
                <strong>Prazo {formatarData(item.prazo)}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <a href={item.link} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-300 hover:underline">Abrir edital no PNCP ↗</a>
                {item.plataforma && (
                  <a href={item.plataforma} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-300 hover:underline">
                    Sistema da disputa ({dominio(item.plataforma)}) ↗
                  </a>
                )}
                <button className={botao} disabled={!contaCarregada} aria-pressed={favoritos.includes(item.id)} onClick={() => alternarFavorito(item.id)}>
                  {favoritos.includes(item.id) ? 'Remover favorito' : 'Favoritar'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}

