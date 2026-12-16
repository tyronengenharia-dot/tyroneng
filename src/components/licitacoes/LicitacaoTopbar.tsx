'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Licitacao, LicitacaoStatus } from '@/types/licitacao'
import { STATUS_CONFIG } from '@/lib/licitacaoUtils'
import { paginaOportunidade } from '@/lib/licitacaoOportunidades'
import { ETAPAS, FASES, ehEtapa, rotuloEtapa, diasNaEtapa, type Etapa, type Fase } from '@/lib/licitacaoKanban'

interface Props {
  lic: Licitacao
  onStatusChange: (status: LicitacaoStatus) => void
  /** 2.069 · Move de etapa (licitacao_mover); devolve a mensagem de erro, ou null quando deu certo. */
  onEtapaChange: (para: Etapa, motivo: string | null) => Promise<string | null>
  onEdit: () => void
}

export function LicitacaoTopbar({ lic, onStatusChange, onEtapaChange, onEdit }: Props) {
  const sc = STATUS_CONFIG[lic.status]
  // Com a 0051 a etapa manda; sem ela (coluna ausente), fica o seletor antigo de situação.
  const etapa = ehEtapa(lic.etapa) ? lic.etapa : null
  const [erro, setErro] = useState<string | null>(null)
  const [movendo, setMovendo] = useState(false)
  const [descarte, setDescarte] = useState<string | null>(null)
  const dias = diasNaEtapa(lic.etapaDesde ?? null)

  async function mover(para: Etapa, motivo: string | null) {
    setMovendo(true); setErro(null)
    const e = await onEtapaChange(para, motivo)
    setMovendo(false); setErro(e)
    if (!e) setDescarte(null)
  }

  return (
    <div className="flex flex-col gap-2 px-7 py-4 border-b border-zinc-800 bg-zinc-900 flex-shrink-0">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-zinc-100">{lic.titulo}</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {lic.orgao}
            {lic.oportunidadeChave && <>{lic.orgao ? ' · ' : ''}<Link className="text-[#FF8A5B] hover:underline"
              href={paginaOportunidade(lic.oportunidadeChave)}>
              Ver a oportunidade de origem →</Link></>}
            {etapa && dias !== null && <>{lic.orgao || lic.oportunidadeChave ? ' · ' : ''}{dias === 0 ? 'nesta etapa desde hoje' : `${dias} ${dias === 1 ? 'dia' : 'dias'} nesta etapa`}</>}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span title="Situação" className={`text-xs font-medium px-3 py-1.5 rounded-full border ${sc.bg} ${sc.color} ${sc.border}`}>
            {sc.label}
          </span>

          {etapa
            ? <>
              <label htmlFor="etapa-licitacao" className="sr-only">Etapa no Kanban</label>
              <select id="etapa-licitacao" value={etapa} disabled={movendo}
                onChange={e => { const para = e.target.value as Etapa; if (para === 'descartada') setDescarte(''); else mover(para, null) }}
                className="bg-zinc-800 border border-zinc-700 text-xs text-zinc-300 rounded-lg px-3 py-1.5 outline-none focus:border-blue-500/50 transition-colors cursor-pointer disabled:opacity-50">
                {(Object.keys(FASES) as Fase[]).map(f => <optgroup key={f} label={FASES[f]}>
                  {ETAPAS.filter(x => x.fase === f).map(x => <option key={x.id} value={x.id}>{x.rotulo}</option>)}</optgroup>)}
              </select>
              <Link href={`/admin/licitacao/monitoramento/kanban?todas=1`} className="text-xs text-zinc-400 hover:text-white">Kanban →</Link>
            </>
            : <select
              value={lic.status}
              onChange={e => onStatusChange(e.target.value as LicitacaoStatus)}
              className="bg-zinc-800 border border-zinc-700 text-xs text-zinc-300 rounded-lg px-3 py-1.5 outline-none focus:border-blue-500/50 transition-colors cursor-pointer"
            >
              {(Object.entries(STATUS_CONFIG) as [LicitacaoStatus, { label: string }][]).map(
                ([key, { label }]) => (
                  <option key={key} value={key}>{label}</option>
                )
              )}
            </select>}

          <button
            onClick={onEdit}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-4 py-1.5 rounded-lg transition-colors"
          >
            Editar
          </button>
        </div>
      </div>

      {descarte !== null && <form className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 p-3"
        onSubmit={e => { e.preventDefault(); mover('descartada', descarte) }}>
        <label htmlFor="motivo-descarte" className="text-xs text-zinc-300">Motivo do descarte</label>
        <input id="motivo-descarte" autoFocus required minLength={3} maxLength={1000} value={descarte}
          onChange={e => setDescarte(e.target.value)} placeholder="Ex.: fora da nossa região de atuação"
          className="min-w-64 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100 outline-none focus:border-[#FF5A1F]/60" />
        <button type="submit" disabled={movendo || descarte.trim().length < 3}
          className="rounded bg-red-600 px-3 py-1 text-xs text-white disabled:opacity-40">Descartar</button>
        <button type="button" onClick={() => setDescarte(null)} className="px-2 py-1 text-xs text-zinc-400 hover:text-white">Cancelar</button>
      </form>}
      <p aria-live="polite" className="text-xs text-red-400 empty:hidden">{erro ?? ''}</p>
      {etapa && <p className="sr-only">Etapa atual: {rotuloEtapa(etapa)}</p>}
    </div>
  )
}
