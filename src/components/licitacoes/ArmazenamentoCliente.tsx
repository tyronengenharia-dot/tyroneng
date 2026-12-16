'use client'

// 1.041 · Partes do navegador da guarda de documentos: pedir e parar a guarda (aba Documentos),
// e a limpeza e o limite da tela Armazenamento. A remoção usa a regra do bucket (só a gestão).
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Archive, HardDrive, RefreshCw, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import {
  BUCKET_LICITACOES, LIMITES, ROTA_ARMAZENAMENTO, formatarBytes, type IdSugestao, type LinhaGuardada, type Sugestao,
} from '@/lib/licitacaoArmazenamento'
import { STATUS } from '@/lib/licitacaoPainel'

const botao = 'inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800 disabled:opacity-50'
const quando = (t: string | null) => t ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(t)) : null

interface ResultadoGuarda { novos: number; bytes: number; iguais: number; retirados: number; erros: string[] }

/** Cartão no topo da aba Documentos: guardar, atualizar agora ou parar de guardar. */
export function GuardaDocumentos({ chave, guardando, verificadaEm, erro, arquivos, bytes }: {
  chave: string; guardando: boolean; verificadaEm: string | null; erro: string | null; arquivos: number; bytes: number
}) {
  const router = useRouter()
  const [estado, setEstado] = useState<'pronto' | 'guardando' | 'parando'>('pronto')
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)

  async function guardar() {
    setEstado('guardando'); setAviso(null)
    try {
      const r = await fetch('/api/licitacoes/guardar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chave }) })
      const corpo = await r.json().catch(() => ({})) as Partial<ResultadoGuarda> & { erro?: string }
      if (!r.ok) setAviso({ tipo: 'erro', texto: corpo.erro ?? 'Não foi possível guardar os documentos.' })
      else {
        const partes = [corpo.novos ? `${corpo.novos} ${corpo.novos === 1 ? 'documento guardado' : 'documentos guardados'} (${formatarBytes(corpo.bytes ?? 0)})` : 'Nenhum documento novo',
          corpo.retirados ? `${corpo.retirados} marcado(s) como substituído(s)` : '']
        setAviso({ tipo: corpo.erros?.length ? 'erro' : 'ok', texto: partes.filter(Boolean).join(' · ') + (corpo.erros?.length ? `. Falhas: ${corpo.erros.join('; ')}` : '.') })
      }
    } catch { setAviso({ tipo: 'erro', texto: 'A conexão caiu durante a guarda. Tente de novo.' }) }
    setEstado('pronto'); router.refresh()
  }
  async function parar() {
    if (!confirm('Parar de guardar os documentos novos desta licitação? As cópias já guardadas continuam; para apagá-las, use a tela Armazenamento.')) return
    setEstado('parando'); setAviso(null)
    const { error } = await supabase.from('licitacao_guardas').delete().eq('chave', chave)
    setEstado('pronto')
    if (error) setAviso({ tipo: 'erro', texto: 'Não foi possível parar a guarda.' })
    else router.refresh()
  }

  return <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="max-w-2xl">
        <h2 className="flex items-center gap-2 font-semibold"><Archive className="h-4 w-4 text-zinc-400" />
          {guardando ? 'Documentos guardados pela Central' : 'Guardar documentos desta licitação'}</h2>
        {guardando
          ? <p className="mt-1 text-sm text-zinc-400">{arquivos} {arquivos === 1 ? 'arquivo' : 'arquivos'} · {formatarBytes(bytes)}
            {verificadaEm && <> · última verificação em {quando(verificadaEm)}</>}. A coleta diária guarda os documentos novos e mantém as versões que o órgão trocar.</p>
          : <p className="mt-1 text-sm text-zinc-400">A Central guarda uma cópia dos documentos e de cada versão nova, mesmo que o PNCP troque ou apague o arquivo. Ocupa espaço no armazenamento{arquivos ? ` (já há ${arquivos} ${arquivos === 1 ? 'cópia' : 'cópias'}, ${formatarBytes(bytes)})` : ''}.</p>}
        {guardando && erro && <p className="mt-1 text-xs text-amber-300">Na última verificação: {erro}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {guardando
          ? <>
            <button type="button" className={botao} onClick={guardar} disabled={estado !== 'pronto'}>
              <RefreshCw className={`h-4 w-4 ${estado === 'guardando' ? 'animate-spin' : ''}`} /> {estado === 'guardando' ? 'Verificando…' : 'Atualizar agora'}</button>
            <button type="button" className={botao} onClick={parar} disabled={estado !== 'pronto'}>Parar de guardar</button>
          </>
          : <button type="button" onClick={guardar} disabled={estado !== 'pronto'}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-white hover:bg-[#ff6d39] disabled:opacity-60">
            <Archive className="h-4 w-4" /> {estado === 'guardando' ? 'Baixando do PNCP…' : 'Guardar documentos'}</button>}
        <Link href={ROTA_ARMAZENAMENTO} className={`${botao} border-transparent text-zinc-400`}><HardDrive className="h-4 w-4" /> Espaço usado</Link>
      </div>
    </div>
    {aviso && <p role={aviso.tipo === 'erro' ? 'alert' : 'status'} className={`mt-3 text-sm ${aviso.tipo === 'erro' ? 'text-amber-200' : 'text-emerald-300'}`}>{aviso.texto}</p>}
  </section>
}

const LOTE = 100
const lotes = <T,>(lista: T[]) => Array.from({ length: Math.ceil(lista.length / LOTE) }, (_, i) => lista.slice(i * LOTE, i * LOTE + LOTE))

/**
 * Apaga as cópias das licitações escolhidas: primeiro os arquivos do bucket, depois os registros.
 * `somenteSubstituidas` apaga só as versões antigas; senão, apaga tudo e para a guarda (para a coleta
 * não baixar de novo).
 */
async function apagarCopias(chaves: string[], somenteSubstituidas: boolean) {
  let arquivos = 0, bytes = 0
  for (const parte of lotes(chaves)) {
    let consulta = supabase.from('licitacao_documentos_guardados').select('id,caminho,bytes').in('chave', parte)
    if (somenteSubstituidas) consulta = consulta.not('retirado_em', 'is', null)
    const { data, error } = await consulta
    if (error) throw new Error('Não foi possível ler as cópias.')
    const copias = (data ?? []) as { id: number; caminho: string; bytes: number }[]
    for (const grupo of lotes(copias)) {
      const removidos = await supabase.storage.from(BUCKET_LICITACOES).remove(grupo.map(c => c.caminho))
      if (removidos.error) throw new Error(`Falha ao apagar arquivos: ${removidos.error.message}`)
      const apagados = await supabase.from('licitacao_documentos_guardados').delete().in('id', grupo.map(c => c.id))
      if (apagados.error) throw new Error('Os arquivos foram apagados, mas o registro não. Tente de novo para concluir.')
      arquivos += grupo.length; bytes += grupo.reduce((s, c) => s + Number(c.bytes), 0)
    }
    if (!somenteSubstituidas) {
      const parou = await supabase.from('licitacao_guardas').delete().in('chave', parte)
      if (parou.error) throw new Error('As cópias foram apagadas, mas a guarda continua ativa.')
    }
  }
  return { arquivos, bytes }
}

/** Sugestões e lista de licitações guardadas, com seleção e limpeza em lote. */
export function LimpezaArmazenamento({ linhas, sugestoes }: { linhas: LinhaGuardada[]; sugestoes: Sugestao[] }) {
  const router = useRouter()
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set())
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const ordenadas = useMemo(() => [...linhas].sort((a, b) => Number(b.bytes) - Number(a.bytes)), [linhas])
  const bytesSelecionados = ordenadas.filter(l => selecionadas.has(l.chave)).reduce((s, l) => s + Number(l.bytes), 0)

  async function executar(chaves: string[], somenteSubstituidas: boolean, pergunta: string) {
    if (!chaves.length || !confirm(pergunta)) return
    setOcupado(true); setAviso(null)
    try {
      const r = await apagarCopias(chaves, somenteSubstituidas)
      setAviso({ tipo: 'ok', texto: `${r.arquivos} ${r.arquivos === 1 ? 'arquivo apagado' : 'arquivos apagados'}; ${formatarBytes(r.bytes)} liberados.` })
      setSelecionadas(new Set())
    } catch (e) { setAviso({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Falha na limpeza.' }) }
    setOcupado(false); router.refresh()
  }
  const limparSugestao = (s: Sugestao) => executar(s.chaves, s.id === 'substituidas',
    s.id === 'substituidas'
      ? `Apagar ${formatarBytes(s.bytes)} de versões substituídas em ${s.chaves.length} licitação(ões)? O PNCP não tem mais esses arquivos: não há como recuperar.`
      : `Apagar todos os documentos guardados de ${s.chaves.length} licitação(ões) (${formatarBytes(s.bytes)}) e parar de guardá-las? Não há como desfazer; os documentos em vigor continuam no PNCP.`)
  const revisar = (id: IdSugestao) => setSelecionadas(new Set(sugestoes.find(s => s.id === id)?.chaves ?? []))
  const alternar = (chave: string) => setSelecionadas(atual => {
    const nova = new Set(atual)
    if (nova.has(chave)) nova.delete(chave); else nova.add(chave)
    return nova
  })

  return <div className="space-y-5">
    {aviso && <p role={aviso.tipo === 'erro' ? 'alert' : 'status'} className={`rounded-lg border p-3 text-sm ${aviso.tipo === 'erro' ? 'border-amber-900 bg-amber-950/50 text-amber-200' : 'border-emerald-900 bg-emerald-950/40 text-emerald-200'}`}>{aviso.texto}</p>}
    <section aria-labelledby="titulo-sugestoes">
      <h2 id="titulo-sugestoes" className="mb-3 font-semibold">Sugestões para liberar espaço</h2>
      {!sugestoes.length
        ? <p className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 text-sm text-zinc-400">Nada a sugerir agora: não há licitação perdida, encerrada sem participação ou com versões substituídas guardadas.</p>
        : <div className="grid gap-3 md:grid-cols-3">{sugestoes.map(s => <div key={s.id} className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-2xl font-semibold text-zinc-50">{formatarBytes(s.bytes)}</p>
          <p className="font-medium">{s.titulo}</p>
          <p className="mb-3 flex-1 text-xs text-zinc-400">{s.descricao} {s.chaves.length} {s.chaves.length === 1 ? 'licitação' : 'licitações'}.</p>
          <div className="flex gap-2">
            <button type="button" className={botao} onClick={() => revisar(s.id)} disabled={ocupado}>Revisar</button>
            <button type="button" className={`${botao} border-red-900 text-red-200 hover:border-red-700 hover:bg-red-950`} onClick={() => limparSugestao(s)} disabled={ocupado}>
              <Trash2 className="h-4 w-4" /> Apagar</button>
          </div>
        </div>)}</div>}
    </section>

    <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5" aria-labelledby="titulo-lista">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-lista" className="font-semibold">Licitações com documentos guardados ({ordenadas.length})</h2>
        {selecionadas.size > 0 && <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-300">{selecionadas.size} {selecionadas.size === 1 ? 'selecionada' : 'selecionadas'} · {formatarBytes(bytesSelecionados)}</span>
          <button type="button" className={`${botao} border-red-900 text-red-200 hover:border-red-700 hover:bg-red-950`} disabled={ocupado}
            onClick={() => executar([...selecionadas], false, `Apagar todos os documentos guardados de ${selecionadas.size} licitação(ões) (${formatarBytes(bytesSelecionados)}) e parar de guardá-las? Não há como desfazer.`)}>
            <Trash2 className="h-4 w-4" /> {ocupado ? 'Apagando…' : 'Apagar documentos'}</button>
          <button type="button" className={botao} onClick={() => setSelecionadas(new Set())} disabled={ocupado}>Limpar seleção</button>
        </div>}
      </div>
      {!ordenadas.length
        ? <p className="text-sm text-zinc-500">Nenhuma licitação com documentos guardados. Para guardar, abra uma oportunidade, aba Documentos, e clique em &quot;Guardar documentos&quot;.</p>
        : <div className="overflow-x-auto"><table className="w-full min-w-[46rem] text-sm">
          <thead><tr className="border-b border-zinc-800 text-left text-xs text-zinc-500">
            <th className="w-8 py-2"><span className="sr-only">Selecionar</span></th>
            <th className="py-2 pr-3 font-normal">Licitação</th><th className="py-2 pr-3 font-normal">Prazo</th>
            <th className="py-2 pr-3 font-normal">Situação</th><th className="py-2 pr-3 text-right font-normal">Arquivos</th>
            <th className="py-2 pr-3 text-right font-normal">Espaço</th></tr></thead>
          <tbody>{ordenadas.map(l => <tr key={l.chave} className={`border-b border-zinc-800/60 ${selecionadas.has(l.chave) ? 'bg-zinc-800/50' : ''}`}>
            <td className="py-2 align-top"><input type="checkbox" checked={selecionadas.has(l.chave)} onChange={() => alternar(l.chave)}
              aria-label={`Selecionar ${l.objeto ?? l.chave}`} className="h-4 w-4 accent-[#FF5A1F]" /></td>
            <td className="py-2 pr-3 align-top"><Link className="line-clamp-2 text-zinc-100 hover:underline"
              href={`/admin/licitacao/monitoramento/oportunidade?${new URLSearchParams({ chave: l.chave, aba: 'documentos' })}`}>{l.objeto ?? l.chave}</Link>
              <span className="block text-xs text-zinc-500">{l.orgao ?? 'Órgão não informado'}{l.guardando ? ' · guardando' : ' · guarda parada'}</span></td>
            <td className="py-2 pr-3 align-top text-zinc-300">{l.encerramento_em ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(l.encerramento_em)) : '—'}</td>
            <td className="py-2 pr-3 align-top text-zinc-300">{l.status ? STATUS[l.status as keyof typeof STATUS]?.rotulo ?? l.status : <span className="text-zinc-500">Fora de Minhas licitações</span>}</td>
            <td className="py-2 pr-3 text-right align-top text-zinc-300">{l.arquivos}{l.substituidos > 0 && <span className="block text-xs text-zinc-500">{l.substituidos} substituída(s)</span>}</td>
            <td className="py-2 pr-3 text-right align-top font-medium text-zinc-100">{formatarBytes(l.bytes)}</td>
          </tr>)}</tbody></table></div>}
    </section>
  </div>
}

/** Arquivos no bucket da Central sem registro (por exemplo, guarda interrompida): podem ser apagados sem perda. */
export function LimparOrfaos({ caminhos, bytes }: { caminhos: string[]; bytes: number }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  async function limpar() {
    setOcupado(true); setErro('')
    for (const grupo of lotes(caminhos)) {
      const { error } = await supabase.storage.from(BUCKET_LICITACOES).remove(grupo)
      if (error) { setErro(`Falha ao apagar: ${error.message}`); break }
    }
    setOcupado(false); router.refresh()
  }
  return <div className="flex flex-wrap items-center gap-3">
    <button type="button" className={botao} onClick={limpar} disabled={ocupado}><Trash2 className="h-4 w-4" /> {ocupado ? 'Apagando…' : `Apagar ${formatarBytes(bytes)} sem registro`}</button>
    {erro && <span role="alert" className="text-xs text-red-300">{erro}</span>}
  </div>
}

/** Limite de espaço (só o admin muda; a regra do banco também barra os outros). */
export function LimiteArmazenamento({ atual }: { atual: number }) {
  const router = useRouter()
  const [valor, setValor] = useState(String(atual))
  const [estado, setEstado] = useState<'pronto' | 'salvando' | 'erro' | 'ok'>('pronto')
  const opcoes = LIMITES.some(l => l.bytes === atual) ? LIMITES : [{ bytes: atual, rotulo: formatarBytes(atual) }, ...LIMITES]
  async function salvar() {
    setEstado('salvando')
    const { data, error } = await supabase.from('licitacao_armazenamento').update({ limite_bytes: Number(valor) }).eq('id', 1).select('id')
    setEstado(error || !data?.length ? 'erro' : 'ok')
    router.refresh()
  }
  return <div className="flex flex-wrap items-center gap-2 text-sm">
    <label htmlFor="limite" className="text-zinc-400">Limite de espaço</label>
    <select id="limite" value={valor} onChange={e => { setValor(e.target.value); setEstado('pronto') }}
      className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-zinc-100">
      {opcoes.map(o => <option key={o.bytes} value={o.bytes}>{o.rotulo}</option>)}
    </select>
    <button type="button" className={botao} onClick={salvar} disabled={estado === 'salvando' || Number(valor) === atual}>Salvar</button>
    {estado === 'ok' && <span role="status" className="text-xs text-emerald-300">Limite salvo.</span>}
    {estado === 'erro' && <span role="alert" className="text-xs text-red-300">Não foi possível salvar (só o admin pode mudar o limite).</span>}
  </div>
}
