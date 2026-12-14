import Link from 'next/link'
import { Archive, Download, ExternalLink, Eye, FileText, FileX } from 'lucide-react'
import {
  buscarDocumentosPncp, dataPncpLegivel, enderecoCopia, enderecoDocumento, mostrarVisualizar, rotuloExtensao,
  type DocumentoOficial, type DocumentosPncp,
} from '@/lib/licitacaoDocumentos'
import { formatarBytes } from '@/lib/licitacaoArmazenamento'
import type { CopiaGuardada } from '@/lib/licitacaoGuarda'
import { GuardaDocumentos } from './ArmazenamentoCliente'

const cartao = 'rounded-xl border border-zinc-800 bg-zinc-900 p-5'
const link = 'text-blue-300 hover:underline'
const botao = 'inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800'
const curto = (t: string | null) => t ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(t)) : null

/** Espera enquanto o PNCP responde (a aba abre na hora; a lista chega depois). */
export function DocumentosCarregando() {
  return <section className={cartao} aria-busy="true">
    <h2 className="mb-1 font-semibold">Documentos em vigor</h2>
    <p className="text-sm text-zinc-400">Buscando os documentos no PNCP…</p>
    <div className="mt-4 space-y-2">{[0, 1].map(i => <div key={i} className="h-14 animate-pulse rounded-lg bg-zinc-800/60" />)}</div>
  </section>
}

export interface Guarda { ativa: boolean; verificadaEm: string | null; erro: string | null }

/**
 * 2.059 e 1.041 · Documentos oficiais lidos do PNCP (em vigor para ver e baixar; substituídos com as
 * datas) e as cópias guardadas pela Central, que preservam as versões que o PNCP apaga.
 * `guarda` nulo: a migração 0047 não está no banco e a guarda não aparece.
 */
export async function DocumentosOficiais({ chave, pncp, fontes, linkFonte, linkHistorico, copias, guarda }: {
  chave: string; pncp: string | null; fontes: string[]; linkFonte: string | null; linkHistorico: string
  copias: CopiaGuardada[]; guarda: Guarda | null
}) {
  const naFonte = linkFonte && <a href={linkFonte} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 text-sm ${link}`}>
    Edital na fonte oficial <ExternalLink className="h-3.5 w-3.5" /></a>
  if (!pncp) return <section className={cartao}>
    <h2 className="mb-1 font-semibold">Documentos</h2>
    <p className="mb-3 text-sm text-zinc-400">Esta oportunidade veio de {fontes.join(' e ')} e não tem registro no PNCP, de onde a Central lê e guarda os arquivos. Os documentos estão na fonte.</p>
    {naFonte}
  </section>

  // Cópia mais recente de cada documento; as demais são versões anteriores.
  const recentes = new Map<number, CopiaGuardada>()
  for (const c of [...copias].sort((a, b) => a.guardado_em.localeCompare(b.guardado_em))) recentes.set(c.sequencial, c)
  const bytes = copias.reduce((s, c) => s + Number(c.bytes), 0)
  const cartaoGuarda = guarda && <GuardaDocumentos chave={chave} guardando={guarda.ativa} verificadaEm={guarda.verificadaEm}
    erro={guarda.erro} arquivos={copias.length} bytes={bytes} />

  let docs: DocumentosPncp | null = null, falha = ''
  try { docs = await buscarDocumentosPncp(pncp, AbortSignal.timeout(20_000)) } catch (e) { falha = e instanceof Error ? e.message : 'falha na consulta' }
  const mostradas = new Set<number>()
  const copiaDe = (d: DocumentoOficial) => { const c = recentes.get(d.sequencial); if (c) mostradas.add(c.id); return c }
  const linhasVigor = docs?.emVigor.map(d => <Linha key={d.sequencial} doc={d} chave={chave} copia={copiaDe(d)} />)
  const linhasRetirados = docs?.retirados.map(d => <Linha key={d.sequencial} doc={d} chave={chave} copia={copiaDe(d)} />)
  const anteriores = copias.filter(c => !mostradas.has(c.id)).sort((a, b) => b.guardado_em.localeCompare(a.guardado_em))

  return <div className="space-y-5">
    {cartaoGuarda}
    {!docs
      ? <section className={cartao}>
        <h2 className="mb-1 font-semibold">Documentos</h2>
        <p role="alert" className="mb-3 text-sm text-amber-200">Não foi possível ler os documentos do PNCP agora ({falha}). Recarregue a página em instantes{copias.length ? '; as cópias guardadas estão abaixo' : ''}.</p>
        {naFonte}
      </section>
      : <>
        <section className={cartao}>
          <h2 className="mb-1 font-semibold">Documentos em vigor{docs.emVigor.length ? ` (${docs.emVigor.length})` : ''}</h2>
          <p className="mb-3 text-xs text-zinc-400">Lidos agora do PNCP. PDF e imagens abrem no navegador; os demais formatos (ZIP, DOCX, XLSX…) são baixados.</p>
          {!docs.emVigor.length
            ? <p className="text-sm text-zinc-500">O PNCP ainda não tem documentos em vigor para esta contratação.</p>
            : <ul className="space-y-2">{linhasVigor}</ul>}
        </section>
        {docs.retirados.length > 0 && <section className={cartao}>
          <h2 className="mb-1 font-semibold">Substituídos ou retirados ({docs.retirados.length})</h2>
          <p className="mb-3 text-xs text-zinc-400">O PNCP deixa de oferecer o arquivo quando o órgão o substitui ou retira; só abre o que a Central guardou antes da troca. A justificativa, quando publicada, está no <Link href={linkHistorico} className={link}>Histórico</Link>.</p>
          <ul className="space-y-2">{linhasRetirados}</ul>
        </section>}
      </>}
    {anteriores.length > 0 && <section className={cartao}>
      <h2 className="mb-1 font-semibold">{docs ? 'Versões anteriores guardadas' : 'Cópias guardadas'} ({anteriores.length})</h2>
      <p className="mb-3 text-xs text-zinc-400">Cópias feitas pela Central{docs ? ' de versões que o órgão trocou depois' : ''}.</p>
      <ul className="space-y-2">{anteriores.map(c => <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-800 p-3">
        <Archive className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm text-zinc-200">{c.nome_arquivo}</p>
          <p className="text-xs text-zinc-500">{[c.tipo, formatarBytes(c.bytes), `guardada em ${curto(c.guardado_em)}`, c.retirado_em && `substituída em ${curto(c.retirado_em)}`].filter(Boolean).join(' · ')}</p>
        </div>
        <BotoesCopia copia={c} />
      </li>)}</ul>
    </section>}
  </div>
}

function BotoesCopia({ copia }: { copia: CopiaGuardada }) {
  return <div className="flex gap-2">
    {mostrarVisualizar(copia.nome_arquivo) && <a className={botao} href={enderecoCopia(copia.id)} target="_blank" rel="noopener noreferrer">
      <Eye className="h-3.5 w-3.5" /> Visualizar</a>}
    <a className={botao} href={enderecoCopia(copia.id, true)}><Download className="h-3.5 w-3.5" /> Baixar</a>
  </div>
}

function Linha({ doc, chave, copia }: { doc: DocumentoOficial; chave: string; copia?: CopiaGuardada }) {
  const datas = [
    doc.incluidoEm && `publicado em ${dataPncpLegivel(doc.incluidoEm)}`,
    doc.retificadoEm && `dados corrigidos em ${dataPncpLegivel(doc.retificadoEm)}`,
    !doc.emVigor && (doc.excluidoEm ? `retirado em ${dataPncpLegivel(doc.excluidoEm)}` : 'data da retirada não informada'),
  ].filter(Boolean).join(' · ')
  const Icone = doc.emVigor ? FileText : FileX
  const apagado = !doc.emVigor && !copia
  return <li className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${apagado ? 'border-zinc-800/60 opacity-80' : 'border-zinc-800'}`}>
    <Icone className={`h-5 w-5 shrink-0 ${doc.emVigor ? 'text-zinc-300' : 'text-zinc-500'}`} aria-hidden />
    <div className="min-w-0 flex-1">
      <p className={`break-words text-sm ${doc.emVigor ? 'text-zinc-100' : 'text-zinc-400'} ${apagado ? 'line-through decoration-zinc-600' : ''}`}>{doc.titulo}</p>
      <p className="text-xs text-zinc-500">{[doc.tipo, rotuloExtensao(doc.titulo), datas].filter(Boolean).join(' · ')}</p>
      {copia && <p className="mt-1 inline-flex items-center gap-1 rounded border border-emerald-900 bg-emerald-950/60 px-1.5 py-0.5 text-[11px] text-emerald-200">
        <Archive className="h-3 w-3" /> Cópia guardada em {curto(copia.guardado_em)} · {formatarBytes(copia.bytes)}</p>}
    </div>
    {doc.emVigor
      ? <div className="flex gap-2">
        {mostrarVisualizar(doc.titulo) && <a className={botao} href={copia ? enderecoCopia(copia.id) : enderecoDocumento(chave, doc.sequencial)} target="_blank" rel="noopener noreferrer">
          <Eye className="h-3.5 w-3.5" /> Visualizar</a>}
        <a className={botao} href={copia ? enderecoCopia(copia.id, true) : enderecoDocumento(chave, doc.sequencial, true)} download>
          <Download className="h-3.5 w-3.5" /> Baixar</a>
      </div>
      : copia && <BotoesCopia copia={copia} />}
  </li>
}
