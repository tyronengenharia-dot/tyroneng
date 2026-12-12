import Image from 'next/image'
import { Camera } from 'lucide-react'
import { cn } from '@/lib/utils'

export type StatusEtapaPreview = 'concluida' | 'andamento' | 'futura'
export type EtapaPreview = {
  nome: string
  inicioPct: number
  duracaoPct: number
  status: StatusEtapaPreview
}
export type KpiPreview = { label: string; valor: string }
/** Parte do painel em destaque (as outras ficam esmaecidas) — usado no site para contar o painel por capítulos */
export type RegiaoPainel = 'avanco' | 'financeiro' | 'cronograma' | 'diario' | 'documentos' | 'decisao'

export type PainelPreviewProps = {
  /** true no site público e na demonstração: mostra "EXEMPLO" */
  exemplo?: boolean
  /** texto do rótulo quando `exemplo` (padrão: "Painel do cliente · exemplo") */
  rotuloExemplo?: string
  /** sombra profunda + contorno sutil — só no hero (revisão de 11/12/2026; antes, sombra laranja) */
  destaque?: boolean
  atualizadoEm: string
  titulo: string
  subtitulo: string
  /** 0–100 */
  avancoPct: number
  /** varia conforme o modelo de contrato (brief 8.2) */
  kpis: [KpiPreview, KpiPreview, KpiPreview]
  etapas: EtapaPreview[]
  diario?: {
    titulo: string
    texto: string
    thumbUrl?: string
    thumbAlt?: string
  }
  documentos?: string[]
  /** "Aguardando sua decisão" (brief 8.4): alteração com impacto em custo e prazo */
  decisao?: { titulo: string; impacto: string }
  foco?: RegiaoPainel[]
  className?: string
}

const limitar = (n: number) => Math.min(100, Math.max(0, n))

// Mesmo componente no hero do site (exemplo), em /como-funciona (demo), na visão
// geral do portal (dados reais) e no admin ("ver como o cliente vê"). Brief 8.5.
export function PainelPreview(p: PainelPreviewProps) {
  const avanco = limitar(Math.round(p.avancoPct))
  const realce = (r: RegiaoPainel) =>
    cn('transition-opacity duration-700', !!p.foco?.length && !p.foco.includes(r) && 'opacity-20')

  return (
    <figure
      aria-label={p.exemplo ? 'Exemplo do painel do cliente' : 'Resumo da obra'}
      className={cn(
        'marca m-0 bg-grafite p-7 text-papel',
        p.destaque && 'shadow-[0_50px_100px_-30px_rgba(0,0,0,0.75)] ring-1 ring-papel/10',
        p.className,
      )}
    >
      <div className="flex flex-wrap justify-between gap-2 font-mono text-xs uppercase tracking-[0.08em] text-texto-escuro-2">
        <span>{p.exemplo ? (p.rotuloExemplo ?? 'Painel do cliente · exemplo') : 'Painel do cliente'}</span>
        <span>Atualizado {p.atualizadoEm}</span>
      </div>

      <div className="mt-4 text-[22px] font-bold leading-tight">{p.titulo}</div>
      <div className="mt-1.5 text-sm text-texto-escuro-2">{p.subtitulo}</div>

      <div className={cn('mt-5', realce('avanco'))}>
        <div className="flex justify-between font-mono text-[13px]">
          <span>Avanço físico</span>
          <span>{avanco}%</span>
        </div>
        <div
          className="mt-2 h-2.5 bg-linha-escura"
          role="progressbar"
          aria-valuenow={avanco}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Avanço físico"
        >
          <div className="h-full bg-sinal" style={{ width: `${avanco}%` }} />
        </div>
      </div>

      <dl
        className={cn('mt-5 grid grid-cols-3 gap-px border border-linha-escura bg-linha-escura', realce('financeiro'))}
      >
        {p.kpis.map(k => (
          <div key={k.label} className="bg-grafite p-3">
            <dt className="font-mono text-[11px] uppercase tracking-[0.08em] text-texto-escuro-2">{k.label}</dt>
            <dd className="m-0 mt-1.5 text-[17px] font-bold">{k.valor}</dd>
          </div>
        ))}
      </dl>

      <div className={realce('cronograma')}>
        <div className="mt-5 font-mono text-[11px] uppercase tracking-[0.08em] text-texto-escuro-2">Cronograma</div>
        <ul className="mt-2.5 space-y-2">
          {p.etapas.map(e => (
            <li key={e.nome} className="flex items-center gap-3">
              <span
                className={cn(
                  'w-[140px] flex-none truncate text-[13px]',
                  e.status === 'andamento' ? 'font-semibold text-papel' : 'text-areia',
                )}
              >
                {e.nome}
                <span className="sr-only">
                  {e.status === 'concluida'
                    ? ' (concluída)'
                    : e.status === 'andamento'
                      ? ' (em andamento)'
                      : ' (a iniciar)'}
                </span>
              </span>
              <div aria-hidden="true" className="relative h-2 flex-1 bg-grafite-2">
                <div
                  className={cn(
                    'absolute inset-y-0',
                    e.status === 'concluida' && 'bg-chumbo',
                    e.status === 'andamento' && 'bg-sinal',
                    e.status === 'futura' && 'border border-chumbo',
                  )}
                  style={{
                    left: `${limitar(e.inicioPct)}%`,
                    width: `${limitar(e.duracaoPct)}%`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      {p.diario && (
        <div className={cn('mt-5 flex items-start gap-3.5 border-t border-linha-escura pt-4', realce('diario'))}>
          {p.diario.thumbUrl ? (
            <Image
              src={p.diario.thumbUrl}
              alt={p.diario.thumbAlt ?? ''}
              width={60}
              height={60}
              className="size-[60px] flex-none object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex size-[60px] flex-none items-center justify-center bg-linha-escura text-chumbo"
            >
              <Camera size={22} strokeWidth={1.6} />
            </div>
          )}
          <div>
            <div className="text-sm font-semibold">{p.diario.titulo}</div>
            <div className="mt-1 text-sm leading-[1.45] text-texto-escuro-2">{p.diario.texto}</div>
          </div>
        </div>
      )}

      {p.documentos?.length ? (
        <ul className={cn('mt-4 flex flex-wrap gap-2 font-mono text-xs text-areia', realce('documentos'))}>
          {p.documentos.map(d => (
            <li key={d} className="border border-aco px-2.5 py-1.5">
              {d}
            </li>
          ))}
        </ul>
      ) : null}

      {p.decisao && (
        <div className={cn('mt-5 border-l-2 border-sinal bg-grafite-2 px-4 py-3.5', realce('decisao'))}>
          <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-texto-escuro-2">
            Aguardando sua decisão
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div>
              <div className="text-sm font-semibold">{p.decisao.titulo}</div>
              <div className="mt-0.5 font-mono text-xs text-areia">{p.decisao.impacto}</div>
            </div>
            {/* ilustração: no portal real são botões com confirmação */}
            <div aria-hidden="true" className="flex gap-2 font-mono text-xs">
              <span className="border border-aco px-2.5 py-1.5 text-areia">Recusar</span>
              <span className="bg-papel px-2.5 py-1.5 text-grafite">Aprovar</span>
            </div>
          </div>
        </div>
      )}
    </figure>
  )
}
