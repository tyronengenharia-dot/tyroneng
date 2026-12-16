import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ChevronDown, CircleCheck, Download, FileText, ShieldCheck, Wrench } from 'lucide-react'
import { lerEntrega, lerObra } from '@/lib/painel/dados'
import { hojeISO } from '@/lib/painel/calculos'
import { dataCurta, dataHora, dataLonga, mesAno } from '@/lib/painel/formato'
import { duracao, periodicidade, proximaManutencao, QUEM_FAZ, situacaoGarantia } from '@/lib/painel/entrega'
import { Barra, Cabecalho, Cartao, Pagina, TituloSecao, Vazio } from '@/components/painel/ui'
import { ConfirmarRecebimento } from '@/components/painel/ConfirmarRecebimento'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Entrega' }

type Props = { params: Promise<{ id: string }> }

export default async function EntregaPage({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null // o layout já mostra o motivo
  const d = r.dados
  const e = await lerEntrega(id)
  const base = `/painel/obra/${id}`

  if (!e) {
    return (
      <Pagina className="pb-16">
        <Cabecalho rotulo="Entrega" titulo={<>A entrega vem <span className="italic">aí.</span></>} />
        <Vazio
          titulo="A entrega ainda não começou."
          texto="Perto do fim da obra, a vistoria final, o termo de entrega, as garantias e o manual de uso e manutenção aparecem aqui."
        />
      </Pagina>
    )
  }

  const hoje = hojeISO()
  const entregue = e.status === 'entregue' && !!e.entregue_em
  const abertas = e.pendencias.filter(p => !p.resolvida_em)
  const resolvidas = e.pendencias.length - abertas.length

  // Garantias: uma linha por item, com vencimento quando já há data de entrega
  const garantias = e.sistemas.flatMap(s => s.garantias.map(g => ({ sistema: s.nome, ...g, sit: situacaoGarantia(e.entregue_em, g.meses, hoje) })))
  garantias.sort((a, b) => (a.sit && b.sit ? a.sit.ate.localeCompare(b.sit.ate) : a.meses - b.meses) || a.sistema.localeCompare(b.sistema))
  const vigentes = garantias.filter(g => !g.sit?.vencida)

  // Calendário: próximas manutenções a partir da entrega
  const agenda = entregue
    ? e.sistemas
        .flatMap(s => s.manutencoes.map(m => ({ sistema: s.nome, ...m, data: proximaManutencao(e.entregue_em!, m.meses, hoje) })))
        .sort((a, b) => a.data.localeCompare(b.data))
        .slice(0, 6)
    : []

  return (
    <Pagina className="pb-16">
      {d.usuario.equipe && (e.status === 'preparando' || !e.manual_publicado) && (
        <p className="mt-6 bg-atencao-fundo px-4 py-3 font-mono text-[11px] uppercase tracking-[0.08em] text-atencao-texto print:hidden">
          Prévia da equipe ·{' '}
          {e.status === 'preparando' ? 'a entrega está em “preparando”: o cliente ainda não vê esta página' : 'garantias e manual ainda não publicados: o cliente não vê essa parte'}
        </p>
      )}

      <Cabecalho
        rotulo="Entrega"
        titulo={entregue ? <>A obra é <span className="italic">sua.</span></> : <>Vistoria <span className="italic">final.</span></>}
      >
        {entregue ? (
          <>Entregue em {dataLonga(e.entregue_em)}. Aqui ficam o termo, as garantias de cada parte da casa e o que fazer para mantê-la como nova.</>
        ) : e.vistoria_em ? (
          <>
            {e.vistoria_em >= hoje ? 'Marcada para' : 'Feita em'} {dataLonga(e.vistoria_em)}. Percorremos a obra com você, anotamos o que precisa de ajuste e
            acompanhamos cada correção até a entrega das chaves.
          </>
        ) : (
          <>Vamos percorrer a obra com você, anotar o que precisa de ajuste e acompanhar cada correção até a entrega das chaves.</>
        )}
      </Cabecalho>

      <div className="space-y-14 md:space-y-20">
        {/* ── Recebimento ─────────────────────────────────────────────── */}
        {entregue && (
          <Cartao escuro>
            <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
              <div>
                <p className="sobrelinha text-texto-escuro-3">Termo de entrega</p>
                {e.recebido ? (
                  <>
                    <p className="mt-3 flex items-center gap-3 text-[clamp(22px,2.4vw,30px)] font-light leading-tight">
                      <CircleCheck aria-hidden="true" className="size-7 flex-none text-ok-fundo" strokeWidth={1.4} />
                      Recebida por {e.recebido.nome}
                    </p>
                    <p className="mt-2 font-mono text-[12px] text-areia">
                      {dataHora(e.recebido.em)} ·{' '}
                      {e.recebido.ressalvas.length
                        ? `${e.recebido.ressalvas.length} ${e.recebido.ressalvas.length === 1 ? 'ressalva' : 'ressalvas'}`
                        : 'sem ressalvas'}
                    </p>
                    {e.recebido.comentario && <p className="mt-4 max-w-xl leading-relaxed text-texto-escuro-3">“{e.recebido.comentario}”</p>}
                  </>
                ) : e.pode_receber ? (
                  <>
                    <p className="mt-3 text-[clamp(22px,2.4vw,30px)] font-light leading-tight">Falta só a sua confirmação.</p>
                    <p className="mt-2 max-w-xl leading-relaxed text-texto-escuro-3">
                      Leia o termo e confirme o recebimento. Fica registrado com seu nome, data e hora, e vale como a sua assinatura no termo.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-[clamp(22px,2.4vw,30px)] font-light leading-tight">Aguardando a confirmação do titular.</p>
                    <p className="mt-2 max-w-xl leading-relaxed text-texto-escuro-3">Quem assina o contrato confirma o recebimento pelo painel.</p>
                  </>
                )}
              </div>
              <div className="flex flex-col gap-3 sm:flex-row md:flex-col md:items-stretch">
                {e.pode_receber && (
                  <ConfirmarRecebimento obraId={id} obraNome={d.obra.nome} entregueEm={dataLonga(e.entregue_em)} ressalvas={abertas.length} />
                )}
                <Link
                  href={`${base}/entrega/termo`}
                  className="inline-flex h-12 items-center justify-center gap-2 border border-papel/30 px-6 text-[12px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:border-papel"
                >
                  Ver o termo <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.5} />
                </Link>
                {e.termo && (
                  <a href={e.termo.url} target="_blank" rel="noreferrer" className="text-center text-[12px] uppercase tracking-[0.16em] text-texto-escuro-2 underline underline-offset-8 hover:text-papel">
                    Termo assinado (PDF)
                  </a>
                )}
              </div>
            </div>
          </Cartao>
        )}

        {/* ── Mensagem da equipe ──────────────────────────────────────── */}
        {e.mensagem && (
          <section aria-label="Mensagem da equipe" className="grid gap-6 md:grid-cols-[180px_1fr]">
            <p className="sobrelinha text-aco">Da equipe</p>
            <blockquote className="m-0">
              <p className="text-[clamp(20px,2.2vw,28px)] font-light leading-snug tracking-[-0.01em]">“{e.mensagem}”</p>
              {d.responsavel?.nome && <footer className="mt-4 text-sm text-cinza">— {d.responsavel.nome}</footer>}
            </blockquote>
          </section>
        )}

        {/* ── Pendências da vistoria ──────────────────────────────────── */}
        <section aria-labelledby="t-pend">
          <TituloSecao>
            <span id="t-pend">Pendências da vistoria{e.pendencias.length ? ` · ${resolvidas} de ${e.pendencias.length} resolvidas` : ''}</span>
          </TituloSecao>
          {e.pendencias.length === 0 ? (
            <Vazio
              titulo={entregue ? 'Nenhuma pendência na vistoria.' : 'Nenhuma pendência anotada ainda.'}
              texto={entregue ? undefined : 'O que a vistoria final apontar para ajustar aparece aqui, com prazo e situação.'}
            />
          ) : (
            <Cartao>
              <Barra valor={(resolvidas / e.pendencias.length) * 100} cor="ok" rotulo="Pendências resolvidas" />
              <ul className="mt-6 divide-y divide-concreto">
                {e.pendencias.map(p => (
                  <li key={p.id} className="flex items-start gap-4 py-4">
                    <span
                      aria-hidden="true"
                      className={cn('mt-1 grid size-5 flex-none place-items-center rounded-full ring-1', p.resolvida_em ? 'bg-ok-fundo text-ok-texto ring-ok-fundo' : 'ring-concreto')}
                    >
                      {p.resolvida_em && <CircleCheck className="size-4" strokeWidth={1.8} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cn('text-[16px] leading-snug', p.resolvida_em && 'text-cinza')}>
                        {p.ambiente && <span className="text-aco">{p.ambiente} · </span>}
                        {p.descricao}
                      </p>
                      <p className="mt-1 font-mono text-[12px] text-cinza">
                        {p.resolvida_em ? `Resolvida em ${dataCurta(p.resolvida_em)}` : p.prazo ? `Prazo: ${dataCurta(p.prazo)}` : 'Em andamento'}
                        {!p.resolvida_em && p.prazo && p.prazo < hoje && <span className="text-atraso-texto"> · atrasada</span>}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
        </section>

        {/* ── Garantias ───────────────────────────────────────────────── */}
        {e.manual_publicado || d.usuario.equipe ? (
          <>
            <section aria-labelledby="t-gar">
              <TituloSecao>
                <span id="t-gar">Garantias{entregue && garantias.length ? ` · ${vigentes.length} vigentes` : ''}</span>
              </TituloSecao>
              {garantias.length === 0 ? (
                <Vazio titulo="As garantias aparecem aqui na entrega." />
              ) : (
                <Cartao className="p-0 md:p-0">
                  <ul className="divide-y divide-concreto">
                    {garantias.map((g, i) => (
                      <li key={i} className="grid gap-3 px-6 py-5 md:grid-cols-[1fr_220px] md:items-center md:px-8">
                        <div className="flex items-start gap-4">
                          <ShieldCheck aria-hidden="true" className={cn('mt-0.5 size-5 flex-none', g.sit?.vencida ? 'text-cinza' : 'text-grafite')} strokeWidth={1.4} />
                          <div>
                            <p className={cn('text-[16px] leading-snug', g.sit?.vencida && 'text-cinza')}>{g.item}</p>
                            <p className="mt-0.5 text-sm text-aco">
                              {g.sistema} · {duracao(g.meses)}
                            </p>
                          </div>
                        </div>
                        <div className="pl-9 md:pl-0 md:text-right">
                          {g.sit ? (
                            <>
                              <p className={cn('font-mono text-[13px]', g.sit.vencida ? 'text-cinza' : 'text-grafite')}>
                                {g.sit.vencida ? `Venceu em ${dataCurta(g.sit.ate)}` : `Até ${dataCurta(g.sit.ate)}`}
                              </p>
                              {!g.sit.vencida && (
                                <div className="mt-2">
                                  <Barra valor={g.sit.restante * 100} cor="grafite" rotulo={`Prazo restante da garantia: ${g.item}`} />
                                </div>
                              )}
                            </>
                          ) : (
                            <p className="font-mono text-[13px] text-cinza">Conta a partir da entrega</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </Cartao>
              )}
              <p className="mt-4 max-w-3xl text-sm leading-relaxed text-cinza">
                Prazos contados da data de entrega. A solidez e a segurança da construção têm garantia de 5 anos pelo Código Civil (art. 618). A garantia
                pressupõe o uso correto e as manutenções abaixo; danos por mau uso, reformas de terceiros ou falta de manutenção não são cobertos.
              </p>
            </section>

            {/* ── Manutenção ─────────────────────────────────────────── */}
            <section aria-labelledby="t-man">
              <TituloSecao>
                <span id="t-man">Manual de uso e manutenção</span>
              </TituloSecao>

              {agenda.length > 0 && (
                <Cartao escuro className="mb-6">
                  <p className="sobrelinha text-texto-escuro-3">Próximas manutenções</p>
                  <ul className="mt-5 divide-y divide-linha-escura">
                    {agenda.map((m, i) => (
                      <li key={i} className="grid gap-1 py-3.5 sm:grid-cols-[150px_1fr_auto] sm:items-baseline sm:gap-6">
                        <span className="font-mono text-[13px] text-areia">{mesAno(m.data)}</span>
                        <span className="text-[15px] leading-snug">{m.atividade}</span>
                        <span className="text-[12px] uppercase tracking-[0.12em] text-texto-escuro-2">{QUEM_FAZ[m.quem]}</span>
                      </li>
                    ))}
                  </ul>
                </Cartao>
              )}

              {e.sistemas.length === 0 ? (
                <Vazio titulo="O manual aparece aqui na entrega." />
              ) : (
                <div className="grid items-start gap-4 md:grid-cols-2">
                  {e.sistemas.map(s => (
                    <details key={s.id} className="group bg-branco ring-1 ring-concreto/70 open:ring-grafite/30">
                      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 [&::-webkit-details-marker]:hidden">
                        <span>
                          <span className="block text-[17px] leading-snug">{s.nome}</span>
                          <span className="block text-sm text-aco">
                            {[s.garantias.length && `${s.garantias.length} ${s.garantias.length === 1 ? 'garantia' : 'garantias'}`, s.manutencoes.length && `${s.manutencoes.length} ${s.manutencoes.length === 1 ? 'manutenção' : 'manutenções'}`]
                              .filter(Boolean)
                              .join(' · ') || 'Cuidados de uso'}
                          </span>
                        </span>
                        <ChevronDown aria-hidden="true" className="size-5 flex-none text-aco transition-transform group-open:rotate-180" strokeWidth={1.5} />
                      </summary>
                      <div className="border-t border-concreto px-6 pb-6 pt-5">
                        {s.fornecedor && <p className="font-mono text-[12px] text-cinza">{s.fornecedor}</p>}
                        {s.cuidados && <p className="mt-2 whitespace-pre-line leading-relaxed">{s.cuidados}</p>}
                        {s.manutencoes.length > 0 && (
                          <ul className="mt-5 space-y-3">
                            {s.manutencoes.map((m, i) => (
                              <li key={i} className="flex items-start gap-3">
                                <Wrench aria-hidden="true" className="mt-1 size-4 flex-none text-aco" strokeWidth={1.4} />
                                <span className="leading-snug">
                                  {m.atividade}
                                  <span className="block text-sm text-aco">
                                    {periodicidade(m.meses)} · {QUEM_FAZ[m.quem].toLowerCase()}
                                  </span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </details>
                  ))}
                </div>
              )}

              {e.manual && (
                <a
                  href={e.manual.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 flex items-center justify-between gap-4 bg-branco px-6 py-5 ring-1 ring-concreto/70 transition-colors hover:ring-grafite/40"
                >
                  <span className="flex items-center gap-4">
                    <FileText aria-hidden="true" className="size-5 text-aco" strokeWidth={1.4} />
                    <span>
                      <span className="block text-[16px]">{e.manual.nome}</span>
                      <span className="block text-sm text-aco">Manual completo em PDF</span>
                    </span>
                  </span>
                  <Download aria-hidden="true" className="size-5 text-aco" strokeWidth={1.4} />
                </a>
              )}
            </section>
          </>
        ) : (
          <section aria-label="Garantias e manual">
            <Vazio
              titulo="Garantias e manual chegam na entrega."
              texto="Cada parte da casa terá aqui o prazo de garantia, os cuidados de uso e o calendário de manutenção."
            />
          </section>
        )}
      </div>
    </Pagina>
  )
}
