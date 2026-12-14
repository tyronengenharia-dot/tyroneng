import type { Metadata } from 'next'
import { lerObra, type DecisaoPainel } from '@/lib/painel/dados'
import { dataCurta, dataHora, impactoDias, impactoReais } from '@/lib/painel/formato'
import { Cabecalho, Pagina, TituloSecao, Vazio } from '@/components/painel/ui'
import { Decidir } from '@/components/painel/Decidir'
import { hojeISO } from '@/lib/painel/calculos'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Decisões' }

type Props = { params: Promise<{ id: string }> }

function Impacto({ d }: { d: DecisaoPainel }) {
  return (
    <dl className="mt-5 grid grid-cols-2 gap-px border border-concreto bg-concreto">
      <div className="bg-branco p-4">
        <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-cinza">Valor</dt>
        <dd className="m-0 mt-1.5 text-[19px] font-light tabular-nums">{impactoReais(d.valor)}</dd>
      </div>
      <div className="bg-branco p-4">
        <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-cinza">Prazo</dt>
        <dd className="m-0 mt-1.5 text-[19px] font-light">{impactoDias(d.prazo_dias)}</dd>
      </div>
    </dl>
  )
}

export default async function Decisoes({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const { decisoes, usuario } = r.dados
  const pendentes = decisoes.filter(d => d.status === 'pendente')
  const encerradas = decisoes.filter(d => d.status !== 'pendente')
  const hoje = hojeISO()

  return (
    <Pagina>
      <Cabecalho rotulo="Decisões" titulo={<>Nada muda <span className="italic">sem você.</span></>}>
        Toda alteração com impacto em custo ou prazo chega aqui com o valor e os dias descritos. Ela só entra na obra
        depois da sua aprovação, e fica registrado quem decidiu e quando.
      </Cabecalho>

      <section aria-labelledby="t-pend">
        <TituloSecao><span id="t-pend">Aguardando decisão · {pendentes.length}</span></TituloSecao>
        {!pendentes.length && <Vazio titulo="Nada esperando por você." texto="Quando surgir uma alteração, ela aparece aqui e na tela inicial." />}
        <ul className="space-y-5">
          {pendentes.map(d => {
            const vencida = d.responder_ate && d.responder_ate < hoje
            return (
              <li key={d.id} id={d.id} className="scroll-mt-32 border-l-2 border-sinal bg-branco p-6 ring-1 ring-concreto/70 md:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-cinza">
                    Enviada em {dataCurta(d.criada_em.slice(0, 10))}
                    {d.aditivo_numero ? ` · Aditivo nº ${d.aditivo_numero}` : ''}
                  </p>
                  {d.responder_ate && (
                    <span className={cn('px-2 py-1 font-mono text-[11px] uppercase tracking-[0.08em]', vencida ? 'bg-atraso-fundo text-atraso-texto' : 'bg-atencao-fundo text-atencao-texto')}>
                      Responder até {dataCurta(d.responder_ate, false)}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-[24px] font-light leading-tight tracking-[-0.01em]">{d.titulo}</h2>
                {d.descricao && <p className="mt-3 max-w-3xl whitespace-pre-line text-[15px] leading-relaxed text-aco">{d.descricao}</p>}
                <Impacto d={d} />
                <div className="mt-6">
                  {usuario.pode_aprovar ? (
                    <Decidir obraId={id} decisaoId={d.id} titulo={d.titulo} impacto={`${impactoReais(d.valor)} · ${impactoDias(d.prazo_dias)}`} />
                  ) : (
                    <p className="text-sm text-cinza">
                      {usuario.equipe
                        ? 'Visualização da equipe: só o cliente com permissão de aprovar decide.'
                        : 'Quem decide é o titular do contrato. Você acompanha o andamento por aqui.'}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="t-hist" className="mt-16">
        <TituloSecao><span id="t-hist">Histórico</span></TituloSecao>
        {encerradas.length ? (
          <ol className="divide-y divide-concreto border-y border-concreto">
            {encerradas.map(d => (
              <li key={d.id} id={d.id} className="grid gap-3 py-6 md:grid-cols-[1fr_auto] md:gap-10">
                <div>
                  <p className="text-[17px]">{d.titulo}</p>
                  <p className="mt-1 font-mono text-[12px] text-aco">
                    {impactoReais(d.valor)} · {impactoDias(d.prazo_dias)}
                    {d.aditivo_numero ? ` · Aditivo nº ${d.aditivo_numero}` : ''}
                  </p>
                  {d.comentario_cliente && <p className="mt-3 max-w-2xl border-l border-concreto pl-4 text-sm italic leading-relaxed text-aco">“{d.comentario_cliente}”</p>}
                </div>
                <div className="md:text-right">
                  <span className={cn('inline-block px-2 py-1 font-mono text-[11px] uppercase tracking-[0.08em]', d.status === 'aprovada' ? 'bg-ok-fundo text-ok-texto' : 'bg-atraso-fundo text-atraso-texto')}>
                    {d.status === 'aprovada' ? 'Aprovada' : 'Recusada'}
                  </span>
                  <p className="mt-2 text-[13px] text-cinza">
                    {d.decidida_por_nome ?? '—'}
                    <br />
                    {dataHora(d.decidida_em)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-aco">As decisões tomadas ficam guardadas aqui, com nome, data e hora.</p>
        )}
      </section>
      <div className="h-8" />
    </Pagina>
  )
}
