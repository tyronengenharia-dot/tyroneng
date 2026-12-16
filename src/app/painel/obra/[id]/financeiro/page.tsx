import type { Metadata } from 'next'
import { ChevronDown } from 'lucide-react'
import { lerObra } from '@/lib/painel/dados'
import { dataCurta, numero, pct, reais, reaisRedondo } from '@/lib/painel/formato'
import { Barra, Cabecalho, Numero, Pagina, TituloSecao, Vazio } from '@/components/painel/ui'
import { cn } from '@/lib/utils'
import { totalDaLinha } from '@/lib/totaisPlanilha'

export const metadata: Metadata = { title: 'Financeiro' }

type Props = { params: Promise<{ id: string }> }

export default async function Financeiro({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const f = r.dados.financeiro
  const base = `/painel/obra/${id}`

  const total = f.contratado
  const aPagar = Math.max(0, f.medido - f.pago)
  const aMedir = Math.max(0, total - f.medido)
  const parte = (v: number) => (total > 0 ? (v / total) * 100 : 0)
  const aditivoPct = f.contratado_inicial > 0 ? (f.aditivos / f.contratado_inicial) * 100 : 0

  return (
    <Pagina>
      <Cabecalho rotulo="Financeiro" titulo={<>Preço fechado, <span className="italic">pago por medição.</span></>}>
        Você paga o que foi executado: a cada período a obra é medida, a medição é aprovada e cobrada. Aqui estão o seu
        contrato, as medições e os aditivos que você aprovou.
      </Cabecalho>

      {f.venda_status && f.venda_status !== 'fechada' && (
        <p className="mb-8 border-l-2 border-sinal bg-branco px-5 py-4 text-[15px] text-aco">
          O orçamento desta obra ainda está em fechamento. Os valores abaixo podem mudar até a assinatura.
        </p>
      )}

      {/* ── Resumo ───────────────────────────────────────────────────── */}
      <section aria-label="Resumo do contrato" className="bg-grafite p-6 text-papel md:p-10">
        <dl className="grid grid-cols-2 gap-8 lg:grid-cols-4">
          <Numero superficie="escuro" rotulo="Contratado" valor={reaisRedondo(total)} detalhe={f.aditivos ? `${reaisRedondo(f.contratado_inicial)} + aditivos` : 'valor do contrato'} />
          <Numero superficie="escuro" rotulo="Medido" valor={reaisRedondo(f.medido)} detalhe={`${pct(parte(f.medido))} do contrato`} />
          <Numero superficie="escuro" rotulo="Pago" valor={reaisRedondo(f.pago)} detalhe={aPagar ? `${reaisRedondo(aPagar)} a pagar` : 'nada em aberto'} />
          <Numero superficie="escuro" rotulo="A medir" valor={reaisRedondo(aMedir)} detalhe="o que falta executar" />
        </dl>

        <div className="mt-10">
          <div className="flex h-3 w-full overflow-hidden bg-linha-escura" role="img" aria-label={`Pago ${pct(parte(f.pago))}, medido a pagar ${pct(parte(aPagar))}, a medir ${pct(parte(aMedir))}`}>
            <span className="h-full bg-papel" style={{ width: `${parte(f.pago)}%` }} />
            <span className="h-full bg-sinal" style={{ width: `${parte(aPagar)}%` }} />
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.08em] text-texto-escuro-2">
            <span className="flex items-center gap-2"><span className="size-2.5 bg-papel" /> pago</span>
            <span className="flex items-center gap-2"><span className="size-2.5 bg-sinal" /> medido, a pagar</span>
            <span className="flex items-center gap-2"><span className="size-2.5 bg-linha-escura ring-1 ring-chumbo" /> a medir</span>
          </div>
        </div>
      </section>

      <div className="mt-14 grid gap-14 lg:grid-cols-[1.25fr_1fr]">
        {/* ── Medições ───────────────────────────────────────────────── */}
        <section aria-labelledby="t-med">
          <TituloSecao><span id="t-med">Medições</span></TituloSecao>
          {f.boletins.length ? (
            <ul className="divide-y divide-concreto border-y border-concreto">
              {f.boletins.map(b => (
                <li key={b.numero} className="grid grid-cols-[1fr_auto] items-center gap-x-6 py-5">
                  <div>
                    <p className="text-[16px]">
                      Medição nº {b.numero}
                      {b.periodo ? <span className="text-cinza"> · {b.periodo}</span> : null}
                    </p>
                    <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-cinza">
                      medida em {dataCurta(b.data)}
                      {b.status === 'pago' && b.data_pagamento ? ` · paga em ${dataCurta(b.data_pagamento)}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                    <span className="whitespace-nowrap text-[17px] tabular-nums">{reais(b.valor)}</span>
                    <span className={cn('px-2 py-1 font-mono text-[11px] uppercase tracking-[0.08em]', b.status === 'pago' ? 'bg-ok-fundo text-ok-texto' : 'bg-atencao-fundo text-atencao-texto')}>
                      {b.status === 'pago' ? 'Paga' : 'A pagar'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Vazio titulo="Nenhuma medição ainda." texto="A primeira medição aparece aqui quando for aprovada." />
          )}
        </section>

        {/* ── Aditivos ───────────────────────────────────────────────── */}
        <section aria-labelledby="t-adit">
          <TituloSecao acao={{ href: `${base}/decisoes`, rotulo: 'Decisões' }}><span id="t-adit">Aditivos aprovados</span></TituloSecao>
          {f.aditivos_lista.length ? (
            <>
              <ul className="divide-y divide-concreto border-y border-concreto">
                {f.aditivos_lista.map(a => (
                  <li key={a.numero} className="flex items-center justify-between gap-4 py-5">
                    <div>
                      <p className="text-[16px]">Aditivo nº {a.numero}</p>
                      <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-cinza">fechado em {dataCurta(a.fechado_em?.slice(0, 10))}</p>
                    </div>
                    <span className="text-[17px] tabular-nums">{a.valor >= 0 ? '+' : '−'}{reais(Math.abs(a.valor))}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-cinza">
                Total: {reais(f.aditivos)} ({aditivoPct >= 0 ? '+' : ''}
                {pct(aditivoPct, 1)} do contrato original).
              </p>
            </>
          ) : (
            <Vazio titulo="Sem aditivos." texto="Qualquer mudança com impacto em custo ou prazo passa antes pela sua aprovação." />
          )}
        </section>
      </div>

      {/* ── Contrato por etapa ────────────────────────────────────────── */}
      <section aria-labelledby="t-contrato" className="mt-16">
        <TituloSecao><span id="t-contrato">Contrato por etapa</span></TituloSecao>
        {f.categorias.length ? (
          <ul className="divide-y divide-concreto border-y border-concreto">
            {f.categorias.map(c => {
              const medidoPct = c.contratado > 0 ? (c.medido / c.contratado) * 100 : 0
              return (
                <li key={c.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none flex-col gap-3 py-5 [&::-webkit-details-marker]:hidden">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="flex items-center gap-3 text-[16px]">
                          <ChevronDown aria-hidden="true" className="size-4 flex-none text-cinza transition-transform group-open:rotate-180" strokeWidth={1.5} />
                          {c.nome}
                        </span>
                        <span className="text-right">
                          <span className="block text-[16px] tabular-nums">{reais(c.contratado)}</span>
                          <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-cinza">{pct(medidoPct)} medido</span>
                        </span>
                      </div>
                      <Barra valor={medidoPct} cor="grafite" rotulo={`Medido de ${c.nome}`} />
                    </summary>
                    <div className="-mx-[clamp(20px,4vw,48px)] overflow-x-auto px-[clamp(20px,4vw,48px)] pb-6 md:mx-0 md:px-0">
                      <table className="w-full min-w-[640px] text-left text-[13px]">
                        <thead>
                          <tr className="font-mono text-[10px] uppercase tracking-[0.1em] text-cinza">
                            <th scope="col" className="py-2 pr-3 font-normal">Item</th>
                            <th scope="col" className="py-2 pr-3 font-normal">Descrição</th>
                            <th scope="col" className="py-2 pr-3 text-right font-normal">Qtd.</th>
                            <th scope="col" className="py-2 pr-3 text-right font-normal">Preço unit.</th>
                            <th scope="col" className="py-2 pr-3 text-right font-normal">Total</th>
                            <th scope="col" className="py-2 text-right font-normal">Medido</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-concreto/70">
                          {c.itens.map((i, k) => (
                            <tr key={k}>
                              <td className="py-2.5 pr-3 font-mono text-cinza">{i.codigo ?? '—'}</td>
                              <td className="py-2.5 pr-3">{i.descricao}</td>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-right tabular-nums">
                                {numero(i.quantidade)} {i.unidade ?? ''}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-right tabular-nums">{reais(i.valor_unitario)}</td>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-right tabular-nums">{reais(totalDaLinha(i.quantidade, i.valor_unitario))}</td>
                              <td className="whitespace-nowrap py-2.5 text-right tabular-nums text-aco">
                                {i.quantidade > 0 ? pct(Math.min(100, (i.medido_qtd / i.quantidade) * 100)) : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </li>
              )
            })}
          </ul>
        ) : (
          <Vazio titulo="A planilha do contrato ainda não foi publicada." />
        )}
      </section>
      <div className="h-8" />
    </Pagina>
  )
}
