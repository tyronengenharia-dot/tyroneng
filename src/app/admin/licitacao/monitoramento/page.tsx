'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { ColetaPncp } from '@/lib/pncp'

const termosEngenharia = 'obras, engenharia, reforma, construção, pavimentação, drenagem, saneamento, urbanização, infraestrutura, manutenção predial, instalações elétricas, instalações hidráulicas'
const filtrosIniciais = { cidade: '', orgao: '', termos: termosEngenharia, minimo: '' }
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
})
const campo = 'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100'
const botao = 'rounded-lg border border-zinc-700 px-3 py-2 text-sm hover:bg-zinc-800 disabled:opacity-50'

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

function dataBrasilia(texto?: string) {
  if (!texto) return NaN
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(texto) ? texto : texto + '-03:00')
}

function formatarData(texto?: string) {
  const data = dataBrasilia(texto)
  return Number.isFinite(data) ? dataHora.format(data) : '—'
}

export default function MonitoramentoPage() {
  const [coleta, setColeta] = useState<ColetaPncp>()
  const [filtros, setFiltros] = useState(filtrosIniciais)
  const [favoritos, setFavoritos] = useState<string[]>([])
  const [somenteFavoritos, setSomenteFavoritos] = useState(false)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [tentativa, setTentativa] = useState(0)
  const [agora, setAgora] = useState(0)

  useEffect(() => {
    try {
      const salvos = JSON.parse(localStorage.getItem('tyron-pncp-filtros') ?? '{}')
      const ids = JSON.parse(localStorage.getItem('tyron-pncp-favoritos') ?? '[]')
      // Lê preferências do navegador depois da hidratação.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFiltros({
        cidade: typeof salvos?.cidade === 'string' ? salvos.cidade : filtrosIniciais.cidade,
        orgao: typeof salvos?.orgao === 'string' ? salvos.orgao : filtrosIniciais.orgao,
        termos: typeof salvos?.termos === 'string' ? salvos.termos : filtrosIniciais.termos,
        minimo: typeof salvos?.minimo === 'string' ? salvos.minimo : filtrosIniciais.minimo,
      })
      if (Array.isArray(ids)) setFavoritos(ids.filter(id => typeof id === 'string'))
    } catch {
      // O painel permanece utilizável se o armazenamento local estiver indisponível.
    }
  }, [])

  useEffect(() => {
    const abort = new AbortController()
    fetch('/api/monitoramento-pncp', { signal: abort.signal })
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
        if (!abort.signal.aborted) setCarregando(false)
      })
    return () => abort.abort()
  }, [tentativa])

  function alterarFiltro(chave: keyof typeof filtros, valor: string) {
    const novos = { ...filtros, [chave]: valor }
    setFiltros(novos)
    try { localStorage.setItem('tyron-pncp-filtros', JSON.stringify(novos)) } catch {}
  }

  function alternarFavorito(id: string) {
    const novos = favoritos.includes(id) ? favoritos.filter(item => item !== id) : [...favoritos, id]
    setFavoritos(novos)
    try { localStorage.setItem('tyron-pncp-favoritos', JSON.stringify(novos)) } catch {}
  }

  const termos = filtros.termos.split(',').map(normalizar).filter(Boolean)
  const cidades = filtros.cidade.split(',').map(normalizar).filter(Boolean)
  const orgaos = filtros.orgao.split(',').map(normalizar).filter(Boolean)
  const resultados = (coleta?.oportunidades ?? []).filter(item =>
    dataBrasilia(item.prazo) > agora &&
    (!somenteFavoritos || favoritos.includes(item.id)) &&
    (!cidades.length || cidades.some(cidade => normalizar(item.municipio).includes(cidade))) &&
    (!orgaos.length || orgaos.some(orgao =>
      normalizar(item.orgao).includes(orgao) || orgao.replace(/\D/g, '') === item.cnpj)) &&
    (!termos.length || termos.some(termo => normalizar(item.objeto).includes(termo))) &&
    (!Number(filtros.minimo) || (item.valor ?? 0) >= Number(filtros.minimo))
  )

  return (
    <main className="min-h-full bg-black p-4 text-zinc-100 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <Link href="/admin/licitacao" className="text-sm text-blue-300 hover:underline">← Licitações</Link>
          <h1 className="mt-3 text-2xl font-semibold">Monitoramento de licitações</h1>
          <p className="mt-1 text-sm text-zinc-400">PNCP · Rio de Janeiro · Propostas abertas com prazo nos próximos 90 dias</p>
          <Link href="/admin/licitacao/monitoramento/dashboard" className="mr-4 text-sm text-blue-300 hover:underline">Dashboard de licitações →</Link>
          <Link href="/admin/licitacao/monitoramento/catalogo" className="text-sm text-blue-300 hover:underline">Catálogo e fontes de coleta →</Link>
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
          <p className="text-xs text-zinc-400 sm:text-right">Filtros e favoritos salvos neste navegador.</p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-sm text-zinc-300">
            {carregando ? 'Consultando oportunidades…' : coleta && `${resultados.length} oportunidades · Coleta de ${formatarData(coleta.atualizada)}`}
          </p>
          <button className={botao} disabled={carregando} onClick={() => {
            setCarregando(true)
            setTentativa(numero => numero + 1)
          }}>Recarregar</button>
        </div>

        {erro && <p role="alert" className="rounded-lg border border-red-900 bg-red-950 p-4 text-sm text-red-200">{erro}</p>}
        {coleta && !resultados.length && <p className="rounded-lg border border-zinc-800 p-5 text-sm text-zinc-400">Nenhuma oportunidade com os filtros atuais.</p>}
        <ul className="space-y-3">
          {resultados.map(item => (
            <li key={item.id} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <p className="text-xs text-zinc-400">Unidade compradora: {item.municipio} · {item.orgao} · {item.modalidade}</p>
              <h2 className="text-sm font-medium">{item.objeto}</h2>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-300">
                <span>{item.valor === null ? 'Valor indisponível' : moeda.format(item.valor)}</span>
                <span>Publicação {formatarData(item.publicada)}</span>
                <span>Abertura {formatarData(item.abertura)}</span>
                <strong>Prazo {formatarData(item.prazo)}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <a href={item.link} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-300 hover:underline">Abrir edital no PNCP ↗</a>
                <button className={botao} aria-pressed={favoritos.includes(item.id)} onClick={() => alternarFavorito(item.id)}>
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

