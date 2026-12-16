import type { Metadata } from 'next'
import { Cloud, CloudLightning, CloudRain, CloudSun, Sun, Users } from 'lucide-react'
import { lerObra } from '@/lib/painel/dados'
import { CLIMA, dataComSemana, mesAno, pct } from '@/lib/painel/formato'
import { Cabecalho, Pagina, Vazio } from '@/components/painel/ui'
import { Galeria } from '@/components/painel/Galeria'

export const metadata: Metadata = { title: 'Diário de obra' }

type Props = { params: Promise<{ id: string }> }

const ICONE_CLIMA = {
  ensolarado: Sun,
  parcialmente_nublado: CloudSun,
  nublado: Cloud,
  chuvoso: CloudRain,
  tempestade: CloudLightning,
} as const

function Clima({ manha, tarde }: { manha: string | null; tarde: string | null }) {
  const itens = [
    ['Manhã', manha],
    ['Tarde', tarde],
  ].filter(([, c]) => c) as [string, string][]
  if (!itens.length) return null
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {itens.map(([p, c]) => {
        const Icone = ICONE_CLIMA[c as keyof typeof ICONE_CLIMA] ?? Cloud
        return (
          <span key={p} className="flex items-center gap-1.5">
            <Icone aria-hidden="true" className="size-4" strokeWidth={1.4} />
            {p}: {CLIMA[c] ?? c}
          </span>
        )
      })}
    </span>
  )
}

export default async function Diario({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const registros = r.dados.diario
  const totalFotos = registros.reduce((s, x) => s + x.fotos.length, 0)

  // Agrupa por mês, mantendo a ordem (mais recente primeiro)
  const grupos: { mes: string; itens: typeof registros }[] = []
  for (const x of registros) {
    const mes = mesAno(x.data)
    const g = grupos.at(-1)
    if (g && g.mes === mes) g.itens.push(x)
    else grupos.push({ mes, itens: [x] })
  }

  return (
    <Pagina>
      <Cabecalho rotulo="Diário de obra" titulo={<>O que aconteceu, <span className="italic">dia a dia.</span></>}>
        {registros.length
          ? `${registros.length} registro${registros.length === 1 ? '' : 's'} e ${totalFotos} foto${totalFotos === 1 ? '' : 's'}, do mais recente para o mais antigo. Toque numa foto para ampliar.`
          : undefined}
      </Cabecalho>

      {!registros.length && <Vazio titulo="Ainda não há registros." texto="O diário é preenchido pela equipe em cada dia de obra, com serviços, clima e fotos." />}

      {grupos.map(g => (
        <section key={g.mes} aria-label={g.mes} className="mb-14">
          <h2 className="sticky top-16 z-10 -mx-[clamp(20px,4vw,48px)] mb-2 bg-papel/95 px-[clamp(20px,4vw,48px)] py-3 text-[13px] font-medium uppercase tracking-[0.2em] text-aco backdrop-blur md:top-28">
            {g.mes}
          </h2>
          <ol className="border-l border-concreto">
            {g.itens.map(x => {
              const [, , diaNum] = x.data.split('-')
              return (
                <li key={x.id} id={x.id} className="relative scroll-mt-32 pb-12 pl-6 md:pl-10">
                  <span aria-hidden="true" className="absolute -left-[5px] top-3 size-[9px] bg-sinal" />
                  <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-10">
                    <div>
                      <p className="flex items-baseline gap-4">
                        <span className="text-[44px] font-extralight leading-none tracking-[-0.04em]">{diaNum}</span>
                        <span className="text-[15px] capitalize text-aco">{dataComSemana(x.data)}</span>
                      </p>
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.06em] text-cinza">
                        {x.numero ? <span>Registro nº {x.numero}</span> : null}
                        <Clima manha={x.clima_manha} tarde={x.clima_tarde} />
                        {x.total_funcionarios ? (
                          <span className="flex items-center gap-1.5">
                            <Users aria-hidden="true" className="size-4" strokeWidth={1.4} /> {x.total_funcionarios} na obra
                          </span>
                        ) : null}
                      </div>
                      {x.servicos.length > 0 && (
                        <ul className="mt-5 space-y-2.5">
                          {x.servicos.map((sv, i) => (
                            <li key={i} className="flex gap-3 text-[15px] leading-snug">
                              <span aria-hidden="true" className="mt-2.5 h-px w-3 flex-none bg-grafite/40" />
                              <span>
                                {sv.descricao}
                                {sv.percentual_executado ? <span className="text-cinza"> · {pct(sv.percentual_executado)}</span> : null}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {x.fotos.length > 0 && (
                      <Galeria
                        className={x.fotos.length === 1 ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3'}
                        miniatura={x.fotos.length === 1 ? 'aspect-[4/3]' : 'aspect-square'}
                        limite={6}
                        fotos={x.fotos.map(f => ({ url: f.url, previa: f.previa, legenda: f.legenda, detalhe: dataComSemana(x.data) }))}
                      />
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </Pagina>
  )
}
