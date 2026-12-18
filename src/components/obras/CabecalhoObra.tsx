'use client'

import Link from 'next/link'
import { useSyncExternalStore, type ReactNode } from 'react'
import { CalendarClock, FileDown, Pencil } from 'lucide-react'
import { Badge } from '@/components/ui'
import { cn } from '@/lib/utils'
import { EXPLICA_CRITERIO, type CriterioAvanco } from '@/lib/indicadoresObra'
import { hojeISO } from '@/lib/painel/calculos'
import { prazoDaObra, type TomDoPrazo } from '@/lib/prazoObra'
import type { Obra } from '@/types'

// Topo compacto da obra (OB1.06 do PLANO.obras.md, A4), com o menu novo: uma linha com nome,
// situação, cliente e local, o prazo em dias e o avanço físico, mais "+ Novo" (OB1.07),
// Cronograma PDF e Editar.
// Sem o #id. Contratado, Custo Planejado e Custo Real foram para o Painel (Resumo › Painel).
// A página fixa este topo junto com as áreas (ObraNav) ao rolar.

type Props = {
  obra: Obra
  /** Avanço físico ponderado (src/lib/indicadoresObra.ts). null = carregando. */
  avanco: { pct: number; criterio: CriterioAvanco } | null
  /** Abre a exportação do cronograma em PDF. Sem etapas, o botão fica desligado. */
  onPdf?: () => void
  /** O "+ Novo" das ações rápidas (OB1.07, MenuNovo.tsx), antes dos outros botões. */
  novo?: ReactNode
}

const TOM: Record<TomDoPrazo, string> = {
  neutro: 'text-texto-escuro-2',
  alerta: 'text-atencao-escuro',
  atraso: 'text-atraso-escuro',
}

const foco = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sinal'
const botao = cn(
  'flex h-8 items-center gap-2 border border-linha-escura px-3 text-[13px] text-texto-escuro-3 transition-colors hover:bg-grafite hover:text-papel',
  foco,
)

export function CabecalhoObra({ obra, avanco, onPdf, novo }: Props) {
  const hoje = useHoje()
  const prazo = hoje ? prazoDaObra(obra, hoje) : null
  const semEtapas = avanco?.criterio === 'sem_etapas'
  const pct = avanco && !semEtapas ? Math.round(avanco.pct) : null
  const local = [obra.client, obra.location].filter(Boolean).join(' · ')

  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
        <h1 className="truncate text-xl font-semibold tracking-tight text-papel" title={obra.name}>
          {obra.name}
        </h1>
        <span className="flex-shrink-0">
          <Badge value={obra.status} />
        </span>
        {/* Cliente e local ficam com a sobra da linha (flex-1 parte do zero): o nome não é cortado
            por eles. E só aparecem se a sobra der para ler (7rem): a 1280 px, com o nome longo da
            Pavimentação, sobrava um toco ("P."). */}
        {local && (
          <div className="@container hidden min-w-0 flex-1 xl:block">
            <p className="hidden truncate text-[13px] text-texto-escuro-2 @min-[7rem]:block" title={local}>
              {local}
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-shrink-0 items-center gap-4 text-[13px] xl:gap-5">
        {prazo && (
          <span className={cn('flex items-center gap-1.5 whitespace-nowrap', TOM[prazo.tom])} title={prazo.detalhe}>
            <CalendarClock size={15} strokeWidth={1.75} aria-hidden="true" />
            {prazo.texto}
          </span>
        )}

        <span
          className="flex items-center gap-2 whitespace-nowrap"
          title={avanco ? EXPLICA_CRITERIO[avanco.criterio] : undefined}
        >
          <span className="text-texto-escuro-2">Avanço</span>
          <span className="font-mono text-papel">{pct == null ? '—' : `${pct}%`}</span>
          <span aria-hidden="true" className="block h-1 w-14 bg-grafite-2">
            <span className="block h-full bg-ok-escuro" style={{ width: `${pct ?? 0}%` }} />
          </span>
        </span>

        <div className="flex items-center gap-2">
          {novo}
          <button
            type="button"
            onClick={onPdf}
            disabled={!onPdf}
            title={onPdf ? 'Gerar o PDF do cronograma físico-financeiro' : 'Cadastre as etapas no Cronograma para gerar o PDF'}
            className={cn(botao, 'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent')}
          >
            <FileDown size={15} strokeWidth={1.75} aria-hidden="true" />
            {/* Rótulo só a partir de 1536 px: abaixo disso o espaço vai para o nome da obra. */}
            <span className="hidden 2xl:inline">Cronograma PDF</span>
            <span className="sr-only 2xl:hidden">Cronograma PDF</span>
          </button>
          {/* Como o PDF: rótulo só a partir de 1536 px. O "+ Novo" (OB1.07) tomou o espaço dele. */}
          <Link href={`/admin/obras/${obra.id}/editar`} title="Editar a obra" className={botao}>
            <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden 2xl:inline">Editar</span>
            <span className="sr-only 2xl:hidden">Editar</span>
          </Link>
        </div>
      </div>
    </header>
  )
}

/** Avisa a cada minuto; o React só desenha de novo se o dia mudou. */
function assinarRelogio(aviso: () => void) {
  const relogio = setInterval(aviso, 60_000)
  return () => clearInterval(relogio)
}

/** Hoje ('AAAA-MM-DD', fuso do Rio), que vira sozinho à meia-noite. No servidor, null. */
function useHoje(): string | null {
  return useSyncExternalStore(assinarRelogio, () => hojeISO(), () => null)
}
