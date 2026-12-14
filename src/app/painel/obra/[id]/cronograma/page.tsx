import type { Metadata } from 'next'
import { lerObra } from '@/lib/painel/dados'
import { dia, previstoHoje, resumoObra, situacaoEtapa, type SituacaoEtapa } from '@/lib/painel/calculos'
import { dataCurta, pct } from '@/lib/painel/formato'
import { Barra, Cabecalho, Numero, Pagina, Vazio } from '@/components/painel/ui'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Cronograma' }

type Props = { params: Promise<{ id: string }> }

const ROTULO: Record<SituacaoEtapa, string> = {
  concluida: 'Concluída',
  andamento: 'Em andamento',
  futura: 'A iniciar',
  atrasada: 'Atrasada',
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export default async function Cronograma({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const d = r.dados
  const s = resumoObra(d)
  const etapas = d.etapas.filter(e => e.data_inicio && e.data_fim)
  const concluidas = d.etapas.filter(e => situacaoEtapa(e, s.hoje) === 'concluida').length

  // Escala do gráfico: do início da primeira etapa ao fim da última
  const ini = Math.min(...etapas.map(e => dia(e.data_inicio)!))
  const fim = Math.max(...etapas.map(e => dia(e.data_fim)!))
  const span = Math.max(1, fim - ini + 86_400_000)
  const x = (t: number) => ((t - ini) / span) * 100
  const hoje = dia(s.hoje)!
  const hojeX = x(hoje)

  // Marcas de mês
  const meses: { rotulo: string; x: number }[] = []
  if (etapas.length) {
    const c = new Date(ini)
    c.setUTCDate(1)
    c.setUTCMonth(c.getUTCMonth() + 1)
    while (c.getTime() <= fim) {
      meses.push({ rotulo: `${MESES[c.getUTCMonth()]}${c.getUTCMonth() === 0 ? ` ${c.getUTCFullYear()}` : ''}`, x: x(c.getTime()) })
      c.setUTCMonth(c.getUTCMonth() + 1)
    }
  }

  return (
    <Pagina>
      <Cabecalho rotulo="Cronograma" titulo={<>Previsto <span className="italic">×</span> realizado.</>}>
        Cada barra é uma etapa: o contorno é o período previsto e o preenchimento, o quanto já foi executado. A linha
        laranja marca hoje.
      </Cabecalho>

      <dl className="grid grid-cols-2 gap-8 border-y border-concreto py-8 md:grid-cols-4">
        <Numero rotulo="Avanço físico" valor={pct(s.avanco)} />
        <Numero
          rotulo="Previsto para hoje"
          valor={s.semCronograma ? '—' : pct(s.previsto)}
          detalhe={s.semCronograma ? 'cronograma em montagem' : s.avanco >= s.previsto ? 'em dia ou adiantada' : `${pct(s.previsto - s.avanco)} abaixo`}
        />
        <Numero rotulo="Etapas concluídas" valor={`${concluidas} de ${d.etapas.length}`} />
        <Numero rotulo="Entrega prevista" valor={dataCurta(s.fim)} />
      </dl>

      {!etapas.length ? (
        <div className="mt-10">
          <Vazio titulo="O cronograma está sendo montado." texto="Assim que as etapas tiverem datas, elas aparecem aqui." />
        </div>
      ) : (
        <section aria-label="Gráfico do cronograma" className="mt-12">
          {/* Régua de meses */}
          <div className="relative ml-0 h-6 md:ml-[34%]" aria-hidden="true">
            {meses.filter(m => Math.abs(m.x - hojeX) > 5).map(m => (
              <span key={m.x} className="absolute top-0 -translate-x-1/2 font-mono text-[10px] uppercase tracking-[0.1em] text-cinza" style={{ left: `${m.x}%` }}>
                {m.rotulo}
              </span>
            ))}
          </div>

          <ol className="relative divide-y divide-concreto border-y border-concreto">
            {etapas.map(e => {
              const sit = situacaoEtapa(e, s.hoje)
              const a = x(dia(e.data_inicio)!)
              const w = Math.max(1.2, x(dia(e.data_fim)! + 86_400_000) - a)
              const pf = e.percentual_fisico ?? 0
              const prev = previstoHoje(e, s.hoje)
              return (
                <li key={e.id} className="grid gap-3 py-5 md:grid-cols-[34%_1fr] md:items-center md:gap-0">
                  <div className="md:pr-8">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className={cn('text-[16px] leading-snug', sit === 'andamento' && 'font-medium')}>{e.nome}</span>
                      <span className="font-mono text-[13px] text-aco">{pct(pf)}</span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 font-mono text-[11px] uppercase tracking-[0.08em] text-cinza">
                      <span>
                        {dataCurta(e.data_inicio, false)} → {dataCurta(e.data_fim, false)}
                      </span>
                      <span
                        className={cn(
                          'px-1.5 py-0.5',
                          sit === 'concluida' && 'bg-ok-fundo text-ok-texto',
                          sit === 'andamento' && 'bg-grafite text-papel',
                          sit === 'atrasada' && 'bg-atraso-fundo text-atraso-texto',
                          sit === 'futura' && 'bg-concreto text-aco',
                        )}
                      >
                        {ROTULO[sit]}
                      </span>
                      {sit !== 'concluida' && sit !== 'futura' && prev > pf + 10 && <span>previsto hoje {pct(prev)}</span>}
                    </p>
                  </div>

                  <div className="relative h-7" aria-hidden="true">
                    {/* grade dos meses */}
                    {meses.map(m => (
                      <span key={m.x} className="absolute inset-y-0 w-px bg-concreto/70" style={{ left: `${m.x}%` }} />
                    ))}
                    <div
                      className={cn(
                        'absolute top-1/2 h-3.5 -translate-y-1/2 overflow-hidden border',
                        sit === 'atrasada' ? 'border-atraso-texto/60' : 'border-grafite/50',
                      )}
                      style={{ left: `${a}%`, width: `${w}%` }}
                    >
                      <div className={cn('h-full', sit === 'concluida' ? 'bg-grafite' : sit === 'atrasada' ? 'bg-atraso-texto' : 'bg-sinal')} style={{ width: `${pf}%` }} />
                    </div>
                  </div>
                </li>
              )
            })}
            {/* Hoje */}
            {hojeX >= 0 && hojeX <= 100 && (
              <li aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 right-0 hidden md:left-[34%] md:block">
                <span className="absolute inset-y-0 w-px bg-sinal" style={{ left: `${hojeX}%` }} />
                <span className="absolute -top-6 -translate-x-1/2 bg-sinal px-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-sobre-sinal" style={{ left: `${hojeX}%` }}>
                  hoje
                </span>
              </li>
            )}
          </ol>

          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.08em] text-cinza">
            <span className="flex items-center gap-2"><span className="h-2.5 w-5 border border-grafite/50" /> previsto</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-5 bg-sinal" /> executado</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-5 bg-grafite" /> concluída</span>
            <span className="hidden items-center gap-2 md:flex"><span className="h-3 w-px bg-sinal" /> hoje</span>
          </div>
        </section>
      )}

      {d.etapas.length > etapas.length && (
        <section className="mt-12">
          <h2 className="sobrelinha mb-4 text-aco">Etapas ainda sem data</h2>
          <ul className="space-y-4">
            {d.etapas
              .filter(e => !e.data_inicio || !e.data_fim)
              .map(e => (
                <li key={e.id}>
                  <div className="mb-2 flex justify-between text-[15px]">
                    <span>{e.nome}</span>
                    <span className="font-mono text-[13px] text-aco">{pct(e.percentual_fisico ?? 0)}</span>
                  </div>
                  <Barra valor={e.percentual_fisico ?? 0} rotulo={`Avanço de ${e.nome}`} />
                </li>
              ))}
          </ul>
        </section>
      )}
      <div className="h-8" />
    </Pagina>
  )
}
