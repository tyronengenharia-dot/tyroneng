import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { StatusChip } from '@/components/brand/StatusChip'
import { cn } from '@/lib/utils'
import { ROTULO_STATUS, type StatusGeral } from '@/lib/painel/calculos'

// Peças visuais do painel do cliente. Mesma linguagem do site: papel/grafite,
// títulos finos, rótulos em caixa alta espaçada, laranja só em traços.

export function Pagina({ children, className }: { children: React.ReactNode; className?: string }) {
  return <main className={cn('mx-auto max-w-[1200px] px-[clamp(20px,4vw,48px)]', className)}>{children}</main>
}

export function Cabecalho({ rotulo, titulo, children }: { rotulo: string; titulo: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="pb-8 pt-10 md:pb-12 md:pt-16">
      <p className="sobrelinha flex items-center gap-3 text-aco">
        <span aria-hidden="true" className="h-px w-8 bg-sinal" />
        {rotulo}
      </p>
      <h1 className="mt-4 text-[clamp(34px,4.4vw,60px)] font-extralight leading-[1.02] tracking-[-0.03em]">{titulo}</h1>
      {children && <div className="mt-4 max-w-2xl text-[15px] leading-relaxed text-aco">{children}</div>}
    </div>
  )
}

export function TituloSecao({ children, acao, superficie = 'claro' }: { children: React.ReactNode; acao?: { href: string; rotulo: string }; superficie?: 'claro' | 'escuro' }) {
  return (
    <div className="mb-4 flex min-h-11 items-center justify-between gap-4">
      <h2 className={cn('sobrelinha', superficie === 'escuro' ? 'text-texto-escuro-3' : 'text-aco')}>{children}</h2>
      {acao && (
        <Link
          href={acao.href}
          className={cn(
            'group inline-flex min-h-11 items-center gap-2 text-[12px] font-medium uppercase tracking-[0.14em]',
            superficie === 'escuro' ? 'text-papel' : 'text-grafite',
          )}
        >
          {acao.rotulo}
          <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" strokeWidth={1.5} />
        </Link>
      )}
    </div>
  )
}

export function Cartao({ children, className, escuro }: { children: React.ReactNode; className?: string; escuro?: boolean }) {
  return (
    <section className={cn(escuro ? 'bg-grafite text-papel' : 'bg-branco text-grafite ring-1 ring-concreto/70', 'p-6 md:p-8', className)}>
      {children}
    </section>
  )
}

export function Barra({
  valor,
  marca,
  superficie = 'claro',
  cor = 'sinal',
  rotulo,
}: {
  valor: number
  /** posição do "previsto hoje" (0–100) */
  marca?: number
  superficie?: 'claro' | 'escuro'
  cor?: 'sinal' | 'grafite' | 'ok'
  rotulo: string
}) {
  const v = Math.min(100, Math.max(0, valor))
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('relative h-1.5', superficie === 'escuro' ? 'bg-linha-escura' : 'bg-concreto')}
    >
      <div
        className={cn('h-full', cor === 'sinal' && 'bg-sinal', cor === 'grafite' && (superficie === 'escuro' ? 'bg-papel' : 'bg-grafite'), cor === 'ok' && 'bg-ok-escuro')}
        style={{ width: `${v}%` }}
      />
      {marca != null && (
        <span
          aria-hidden="true"
          title="Previsto para hoje"
          className={cn('absolute -top-1 h-3.5 w-px', superficie === 'escuro' ? 'bg-papel' : 'bg-grafite')}
          style={{ left: `${Math.min(100, Math.max(0, marca))}%` }}
        />
      )}
    </div>
  )
}

/** Anel de avanço físico. */
export function Anel({ valor, tamanho = 168, rotulo = 'Avanço físico' }: { valor: number; tamanho?: number; rotulo?: string }) {
  const v = Math.min(100, Math.max(0, valor))
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <div className="relative flex-none" style={{ width: tamanho, height: tamanho }}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="2.4" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--color-sinal)"
          strokeWidth="2.4"
          strokeDasharray={`${(v / 100) * c} ${c}`}
          strokeLinecap="butt"
          className="motion-safe:animate-[anel_1.6s_cubic-bezier(0.2,0.75,0.15,1)_both]"
          style={{ ['--anel-c' as string]: `${c}` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" role="img" aria-label={`${rotulo}: ${Math.round(v)}%`}>
        <span className="text-[clamp(34px,4vw,46px)] font-extralight leading-none tracking-[-0.04em]">
          {Math.round(v)}
          <span className="text-[0.45em] align-top">%</span>
        </span>
        <span className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] opacity-70">{rotulo}</span>
      </div>
    </div>
  )
}

export function ChipStatus({ status, superficie = 'claro' }: { status: StatusGeral; superficie?: 'claro' | 'escuro' }) {
  const mapa = { no_prazo: 'no_prazo', concluida: 'no_prazo', a_iniciar: 'atencao', planejamento: 'atencao', atencao: 'atencao', atrasada: 'atrasada' } as const
  return (
    <StatusChip status={mapa[status]} superficie={superficie}>
      {ROTULO_STATUS[status]}
    </StatusChip>
  )
}

export function Vazio({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <div className="border border-dashed border-concreto px-6 py-14 text-center">
      <p className="text-[19px] font-light">{titulo}</p>
      {texto && <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-cinza">{texto}</p>}
    </div>
  )
}

/** Número grande com rótulo pequeno. */
export function Numero({ rotulo, valor, detalhe, superficie = 'claro' }: { rotulo: string; valor: React.ReactNode; detalhe?: React.ReactNode; superficie?: 'claro' | 'escuro' }) {
  const escuro = superficie === 'escuro'
  return (
    <div>
      <dt className={cn('font-mono text-[11px] uppercase tracking-[0.1em]', escuro ? 'text-texto-escuro-2' : 'text-cinza')}>{rotulo}</dt>
      <dd className="m-0 mt-2 text-[clamp(22px,2.2vw,30px)] font-light leading-none tracking-[-0.02em]">{valor}</dd>
      {detalhe && <dd className={cn('m-0 mt-2 text-[13px]', escuro ? 'text-texto-escuro-2' : 'text-cinza')}>{detalhe}</dd>}
    </div>
  )
}
