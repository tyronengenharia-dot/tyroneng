import { Obra } from '@/types'
import { Badge } from '@/components/ui'
import { fmtCurrency, fmtDateShort } from '@/lib/utils'
import { EXPLICA_CRITERIO, type CriterioAvanco, type ValorDaObra } from '@/lib/indicadoresObra'
import Link from 'next/link'

type Props = {
  obra: Obra
  /** Valor da obra: contrato (Venda + aditivos fechados), Venda em aberto ou estimado. null = carregando. */
  valor: ValorDaObra | null
  /** null = carregando ou falhou a leitura. */
  custoReal: number | null
  custoPlano: number | null
  /** Avanço físico ponderado (src/lib/indicadoresObra.ts). null = carregando. */
  avanco: { pct: number; criterio: CriterioAvanco } | null
  /** Abre a exportação do cronograma em PDF. Sem etapas, o botão fica desligado. */
  onPdf?: () => void
}

function rotuloValor(v: ValorDaObra | null): { rotulo: string; detalhe: string } {
  if (!v) return { rotulo: 'Contratado', detalhe: '' }
  switch (v.tipo) {
    case 'contrato':
      return {
        rotulo: 'Contratado',
        detalhe: v.aditivos > 0 ? `Venda + ${v.aditivos} aditivo${v.aditivos > 1 ? 's' : ''}` : 'Venda fechada',
      }
    case 'venda_aberta':
      return { rotulo: 'Venda em aberto', detalhe: 'ainda não fechada' }
    case 'estimado':
      return { rotulo: 'Valor estimado', detalhe: 'do cadastro; sem Venda ainda' }
    case 'nenhum':
      return { rotulo: 'Contratado', detalhe: 'sem Venda nem valor no cadastro' }
  }
}

export function ObraHeader({ obra, valor, custoReal, custoPlano, avanco, onPdf }: Props) {
  const { rotulo, detalhe } = rotuloValor(valor)
  const valorNum = valor && valor.tipo !== 'nenhum' ? valor.valor : null
  const pct = avanco ? Math.round(avanco.pct) : 0
  const semEtapas = avanco?.criterio === 'sem_etapas'

  return (
    <div className="bg-[#0d0d0d] border border-white/[0.08] rounded-2xl p-6 mb-5">
      {/* Top row */}
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Badge value={obra.status} />
            <span className="text-xs text-white/20 font-mono">#{obra.id.slice(0, 8)}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white leading-tight">
            {obra.name}
          </h1>
          <div className="flex items-center gap-3 mt-1.5 text-sm text-white/40">
            <span>{obra.client}</span>
            <span className="text-white/10">·</span>
            <span>{obra.location}</span>
            <span className="text-white/10">·</span>
            <span>{obra.start_date ? `Início ${fmtDateShort(obra.start_date)}` : 'Sem data de início'}</span>
            {obra.end_date && (
              <>
                <span className="text-white/10">·</span>
                <span className="text-amber-400">Prazo {fmtDateShort(obra.end_date)}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex gap-2 shrink-0">
          <Link
            href={`/admin/obras/${obra.id}/editar`}
            className="px-4 py-2 text-sm font-medium bg-white text-black rounded-xl hover:bg-white/90 transition-colors"
          >
            Editar
          </Link>
          <button
            type="button"
            onClick={onPdf}
            disabled={!onPdf}
            title={onPdf ? 'Gerar o PDF do cronograma físico-financeiro' : 'Cadastre as etapas na aba Planejamento para gerar o PDF'}
            className="px-4 py-2 text-sm font-medium bg-white/5 text-white/60 border border-white/10 rounded-xl hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/5"
          >
            Cronograma PDF
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3 pt-5 border-t border-white/[0.06]">
        <div>
          <p className="text-[11px] text-white/30 font-medium mb-1">{rotulo}</p>
          <p className="text-base font-semibold font-mono text-white">{valorNum == null ? '—' : fmtCurrency(valorNum)}</p>
          {detalhe && (
            <p className={`text-[10px] mt-0.5 ${valor?.tipo === 'contrato' ? 'text-white/25' : 'text-amber-400/70'}`}>{detalhe}</p>
          )}
        </div>
        <div>
          <p className="text-[11px] text-white/30 font-medium mb-1">Custo Planejado</p>
          <p className="text-base font-semibold font-mono text-amber-400">{custoPlano == null ? '—' : fmtCurrency(custoPlano)}</p>
        </div>
        <div>
          <p className="text-[11px] text-white/30 font-medium mb-1">Custo Real</p>
          <p className="text-base font-semibold font-mono text-blue-400">{custoReal == null ? '—' : fmtCurrency(custoReal)}</p>
        </div>
        <div title={avanco ? EXPLICA_CRITERIO[avanco.criterio] : undefined}>
          <p className="text-[11px] text-white/30 font-medium mb-1">Avanço Físico</p>
          <div className="flex items-center gap-2">
            <p className="text-base font-semibold text-green-400">{!avanco || semEtapas ? '—' : `${pct}%`}</p>
            <div className="flex-1 bg-white/5 rounded-full h-1.5 overflow-hidden">
              <div
                className="h-full bg-green-500 rounded-full transition-all"
                style={{ width: `${semEtapas ? 0 : pct}%` }}
              />
            </div>
          </div>
          {avanco && avanco.criterio !== 'duracao' && (
            <p className="text-[10px] mt-0.5 text-amber-400/70">
              {semEtapas ? 'sem etapas no cronograma' : 'média simples: etapas sem duração'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
