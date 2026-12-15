// 1.039 · Alterações de certames (suspensão, revogação, anulação, reabertura, retificação) com o
// ato oficial do PNCP. Sem estado nem efeitos: serve ao dashboard (servidor) e ao monitor (cliente).

import Link from 'next/link'
import { paginaOportunidade } from '@/lib/licitacaoOportunidades'

export type TipoEvento = 'suspensão' | 'revogação' | 'anulação' | 'reabertura' | 'retificação'
export interface MudancaEvento { campo: string; anterior: string | number; novo: string | number }
export interface DocumentoAto { acao: string; tipo: string | null; titulo: string | null; url: string | null }
export interface EventoLicitacao {
  id: number
  chave: string
  fonte: string
  tipo: TipoEvento
  mudancas: MudancaEvento[]
  ocorrido_em: string
  ato: { data?: string; tipo?: string; justificativa?: string | null; sistema?: string | null; documentos?: DocumentoAto[] } | null
  ato_consultado_em: string | null
  favorito: boolean
  objeto: string | null
  orgao: string | null
  localidade: string | null
  modalidade: string | null
  situacao: string | null
  encerramento_em: string | null
  link: string | null
}

export const TIPOS_EVENTO: TipoEvento[] = ['suspensão', 'revogação', 'anulação', 'reabertura', 'retificação']
const ROTULO: Record<TipoEvento, string> = {
  'suspensão': 'Suspensa', 'revogação': 'Revogada', 'anulação': 'Anulada', 'reabertura': 'Reaberta', 'retificação': 'Retificada',
}
const COR: Record<TipoEvento, string> = {
  'suspensão': 'bg-amber-950 text-amber-200 border-amber-800',
  'revogação': 'bg-red-950 text-red-200 border-red-800',
  'anulação': 'bg-red-950 text-red-200 border-red-800',
  'reabertura': 'bg-emerald-950 text-emerald-200 border-emerald-800',
  'retificação': 'bg-sky-950 text-sky-200 border-sky-800',
}
const BARRA: Record<TipoEvento, string> = {
  'suspensão': 'bg-amber-400', 'revogação': 'bg-red-400', 'anulação': 'bg-red-300', 'reabertura': 'bg-emerald-400', 'retificação': 'bg-sky-400',
}
const CAMPO: Record<string, string> = {
  situacao: 'Situação', prazo: 'Prazo de propostas', abertura: 'Abertura', valor: 'Valor estimado', objeto: 'Objeto',
}
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' })
const diaHora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Data do PNCP (Brasília, sem fuso) ou instante ISO, para leitura. */
export function quandoLegivel(texto: string | null | undefined) {
  if (!texto) return '—'
  const semFuso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(texto)
  const t = Date.parse(semFuso ? texto + '-03:00' : /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto + 'T12:00:00-03:00' : texto)
  if (Number.isNaN(t)) return texto
  return (/^\d{4}-\d{2}-\d{2}$/.test(texto) ? dia : diaHora).format(t)
}

function valorLegivel(campo: string, valor: string | number) {
  if (campo === 'valor') return typeof valor === 'number' ? moeda.format(valor) : String(valor)
  if (campo === 'prazo' || campo === 'abertura') return quandoLegivel(String(valor))
  return String(valor)
}

/** Uma linha por campo alterado: "Prazo de propostas: 10/12/2026 10:00 → 17/12/2026 10:00". */
export function resumoMudancas(mudancas: MudancaEvento[]) {
  return mudancas.map(m => `${CAMPO[m.campo] ?? m.campo}: ${valorLegivel(m.campo, m.anterior)} → ${valorLegivel(m.campo, m.novo)}`)
}

/** Selo curto para a linha de um certame (monitor). */
export function SeloEvento({ evento }: { evento: Pick<EventoLicitacao, 'tipo' | 'ocorrido_em' | 'mudancas' | 'ato'> }) {
  const titulo = [...resumoMudancas(evento.mudancas), evento.ato?.justificativa ? `Ato: ${evento.ato.justificativa}` : '']
    .filter(Boolean).join('\n')
  return <span title={titulo} className={`mr-2 inline-block rounded border px-2 py-0.5 font-medium ${COR[evento.tipo]}`}>
    {ROTULO[evento.tipo]} em {dia.format(Date.parse(evento.ocorrido_em))}
  </span>
}

export function Ato({ evento }: { evento: EventoLicitacao }) {
  if (evento.fonte !== 'PNCP' && !evento.ato) return null
  if (!evento.ato_consultado_em) return <p className="text-xs text-zinc-500">Ato oficial ainda não consultado no PNCP.</p>
  if (!evento.ato?.data) return <p className="text-xs text-zinc-500">O histórico do PNCP não traz ato para esta alteração.</p>
  const { ato } = evento
  return <div className="space-y-1 rounded border border-zinc-800 bg-zinc-950 p-2 text-xs text-zinc-300">
    <p><span className="text-zinc-400">{ato.tipo} publicada em {quandoLegivel(ato.data)}{ato.sistema ? ` por ${ato.sistema}` : ''}</span></p>
    {ato.justificativa && <blockquote className="border-l-2 border-zinc-600 pl-2 italic">{ato.justificativa}</blockquote>}
    {!!ato.documentos?.length && <ul className="space-y-0.5">{ato.documentos.map((d, i) => <li key={i}>
      {d.acao} de {d.tipo ?? 'documento'}{d.titulo ? ': ' : ''}
      {d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-blue-300 hover:underline">{d.titulo ?? 'abrir'} ↗</a> : d.titulo}
    </li>)}</ul>}
  </div>
}

/** Painel do dashboard: contagem por tipo e lista com favoritos primeiro. */
/** `linkTipo` (2.048): link de Oportunidades com as alteradas no período, de um tipo ou (null) de qualquer um. */
export function PainelAlteracoes({ eventos, dias, linkTipo }: {
  eventos: EventoLicitacao[]; dias: number; linkTipo?: (tipo: TipoEvento | null) => string
}) {
  const contagem = TIPOS_EVENTO.map(tipo => ({ tipo, n: eventos.filter(e => e.tipo === tipo).length }))
  const maior = Math.max(1, ...contagem.map(c => c.n))
  return <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5" aria-labelledby="alteracoes-recentes">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="alteracoes-recentes" className="font-semibold">Alterações nos últimos {dias} dias</h2>
      {linkTipo && eventos.length > 0 && <Link href={linkTipo(null)} className="text-xs text-blue-300 hover:underline">Ver as oportunidades alteradas →</Link>}
    </div>
    <p className="mb-3 text-xs text-zinc-400">Suspensões, revogações, reaberturas e retificações publicadas nas fontes. Favoritos aparecem primeiro.</p>
    {!eventos.length ? <p className="text-sm text-zinc-400">Nenhuma alteração registrada com estes filtros.</p> : <>
      <div className="mb-4 grid gap-2 sm:grid-cols-5">{contagem.map(({ tipo, n }) => <div key={tipo} className="text-sm">
        <span className="flex justify-between">{linkTipo && n > 0
          ? <Link href={linkTipo(tipo)} className="hover:underline" title={`Oportunidades com ${tipo} nos últimos ${dias} dias`}>{ROTULO[tipo]}</Link>
          : <span>{ROTULO[tipo]}</span>}<strong>{n}</strong></span>
        <span className="mt-1 block h-1 rounded bg-zinc-800"><span className={`block h-full rounded ${BARRA[tipo]}`} style={{ width: `${100 * n / maior}%` }} /></span>
      </div>)}</div>
      <ul className="space-y-3">{eventos.map(e => <li key={e.id} className="space-y-2 rounded-lg border border-zinc-800 p-3">
        <p className="text-xs text-zinc-400">
          <span className={`mr-2 inline-block rounded border px-2 py-0.5 font-medium ${COR[e.tipo]}`}>{ROTULO[e.tipo]}</span>
          {e.favorito && <span className="mr-2 text-amber-300" aria-label="Favorito">★ Favorito</span>}
          {quandoLegivel(e.ocorrido_em)} · {e.orgao ?? 'Órgão não informado'}{e.localidade ? ` · ${e.localidade}` : ''} · {e.fonte}
        </p>
        <h3 className="text-sm font-medium">
          <Link href={paginaOportunidade(e.chave, 'historico')} className="hover:underline">{e.objeto ?? 'Objeto não informado'}</Link>
          {e.link && <a href={e.link} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs font-normal text-blue-300 hover:underline">edital ↗</a>}</h3>
        <ul className="text-xs text-zinc-300">{resumoMudancas(e.mudancas).map(linha => <li key={linha}>{linha}</li>)}</ul>
        <Ato evento={e} />
      </li>)}</ul>
    </>}
  </section>
}
