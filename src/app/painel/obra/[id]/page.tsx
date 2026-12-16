import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Camera, ClipboardList, HardHat, KeyRound, MessagesSquare } from 'lucide-react'
import { lerBriefing, lerChamados, lerEntrega, lerObra, ROTULO_PAPEL } from '@/lib/painel/dados'
import { progresso } from '@/lib/briefing'
import { resumoObra } from '@/lib/painel/calculos'
import { dataComSemana, dataCurta, iniciais, impactoDias, impactoReais, pct, reaisRedondo } from '@/lib/painel/formato'
import { Anel, Barra, ChipStatus, Numero, TituloSecao } from '@/components/painel/ui'
import { Galeria } from '@/components/painel/Galeria'
import { EMPRESA } from '@/content/empresa'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await lerObra((await params).id)
  return { title: r.ok ? r.dados.obra.nome : 'Obra' }
}

export default async function Inicio({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const d = r.dados
  const s = resumoObra(d)
  const base = `/painel/obra/${id}`
  const f = d.financeiro
  const ultimo = d.diario[0]
  const aditivoPct = f.contratado_inicial > 0 ? (f.aditivos / f.contratado_inicial) * 100 : 0
  const primeiroNome = d.usuario.nome?.split(' ')[0]
  const rt = d.responsavel
  const [entrega, briefing, chamados] = await Promise.all([lerEntrega(id), lerBriefing(id), lerChamados(id)])
  const respondidos = chamados?.filter(c => c.status === 'respondido') ?? []
  const comEquipe = chamados?.filter(c => c.status === 'aberto').length ?? 0
  const progBriefing = briefing ? progresso(briefing.respostas ?? {}) : null
  const entregaVisivel = entrega && entrega.status !== 'preparando'
  const pendEntrega = entrega?.pendencias.filter(p => !p.resolvida_em).length ?? 0

  return (
    <>
      {/* ── Capa ─────────────────────────────────────────────────────── */}
      <section className="grao relative isolate overflow-hidden bg-noite text-papel">
        {d.painel?.capa_url && (
          // eslint-disable-next-line @next/next/no-img-element -- capa vem de endereço cadastrado pela equipe
          <img
            src={d.painel.capa_url}
            alt=""
            className="absolute inset-0 -z-20 size-full object-cover opacity-45"
            style={{ objectPosition: d.painel.capa_posicao ?? 'center' }}
          />
        )}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-noite via-noite/70 to-noite/40" />

        <div className="mx-auto max-w-[1200px] px-[clamp(20px,4vw,48px)] pb-12 pt-10 md:pb-16 md:pt-20">
          <div className="painel-entrar flex flex-wrap items-center gap-x-5 gap-y-2">
            <ChipStatus status={s.status} superficie="escuro" />
            {s.semana && (
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-texto-escuro-2">
                Semana {s.semana.atual} de {s.semana.total}
              </span>
            )}
          </div>

          <h1 className="painel-entrar mt-6 max-w-4xl text-[clamp(40px,7vw,104px)] font-extralight leading-[0.95] tracking-[-0.045em] [animation-delay:80ms]">
            {primeiroNome ? (
              <>
                Olá, {primeiroNome}.
                <br />
                <span className="text-texto-escuro-3">Sua obra </span>
                <span className="italic">hoje.</span>
              </>
            ) : (
              d.obra.nome
            )}
          </h1>
          <p className="painel-entrar mt-5 text-[15px] text-texto-escuro-3 [animation-delay:160ms]">
            {primeiroNome ? `${d.obra.nome} · ` : ''}
            {d.obra.local ?? ''}
          </p>

          <div className="painel-entrar mt-12 grid items-center gap-10 [animation-delay:240ms] md:grid-cols-[auto_1fr] md:gap-16">
            <Anel valor={s.avanco} tamanho={184} />
            <dl className="grid grid-cols-2 gap-x-8 gap-y-8 lg:grid-cols-4">
              <Numero superficie="escuro" rotulo="Previsto hoje" valor={s.semCronograma ? '—' : pct(s.previsto)} detalhe={s.semCronograma ? 'cronograma em montagem' : 'pelo cronograma'} />
              <Numero superficie="escuro" rotulo="Início" valor={dataCurta(s.inicio, false)} detalhe={s.inicio?.slice(0, 4)} />
              <Numero
                superficie="escuro"
                rotulo="Entrega prevista"
                valor={dataCurta(s.fim, false)}
                detalhe={
                  s.diasParaEntrega == null
                    ? undefined
                    : s.diasParaEntrega > 0
                      ? `faltam ${s.diasParaEntrega} dias`
                      : s.diasParaEntrega === 0
                        ? 'é hoje'
                        : `${-s.diasParaEntrega} dias após a data`
                }
              />
              <Numero superficie="escuro" rotulo="Equipe hoje" valor={ultimo?.total_funcionarios ?? '—'} detalhe={ultimo ? `diário de ${dataCurta(ultimo.data, false)}` : 'sem diário ainda'} />
            </dl>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1200px] space-y-14 px-[clamp(20px,4vw,48px)] py-12 md:space-y-20 md:py-16">
        {/* ── Entrega ─────────────────────────────────────────────────── */}
        {entregaVisivel && (
          <section aria-label="Entrega da obra">
            <Link
              href={`${base}/entrega`}
              className={`group flex flex-wrap items-center justify-between gap-4 border-l-2 px-6 py-5 ${entrega.pode_receber ? 'border-sinal bg-grafite text-papel' : 'border-ok-escuro bg-branco ring-1 ring-concreto/70'}`}
            >
              <div className="flex items-start gap-4">
                <KeyRound aria-hidden="true" className="mt-1 size-5 flex-none" strokeWidth={1.4} />
                <div>
                  <p className="text-[17px] font-medium">
                    {entrega.status === 'entregue'
                      ? entrega.pode_receber
                        ? 'Obra entregue: confirme o recebimento'
                        : entrega.recebido
                          ? 'Obra entregue e recebida'
                          : 'Obra entregue'
                      : 'Vistoria final'}
                  </p>
                  <p className={`mt-1 font-mono text-[12px] ${entrega.pode_receber ? 'text-areia' : 'text-aco'}`}>
                    {entrega.status === 'entregue'
                      ? `${dataCurta(entrega.entregue_em)} · termo, garantias e manual`
                      : `${entrega.vistoria_em ? dataCurta(entrega.vistoria_em) + ' · ' : ''}${pendEntrega ? `${pendEntrega} ${pendEntrega === 1 ? 'pendência aberta' : 'pendências abertas'}` : 'acompanhe as pendências'}`}
                  </p>
                </div>
              </div>
              <ArrowRight aria-hidden="true" className="size-5 transition-transform group-hover:translate-x-1" strokeWidth={1.4} />
            </Link>
          </section>
        )}

        {/* ── Briefing (5.07): em destaque até ser enviado; depois, discreto ── */}
        {briefing && progBriefing && (
          <section aria-label="Briefing">
            <Link
              href={`${base}/briefing`}
              className={`group flex flex-wrap items-center justify-between gap-4 border-l-2 px-6 py-5 ${briefing.enviado_em ? 'border-ok-escuro bg-branco ring-1 ring-concreto/70' : 'border-sinal bg-grafite text-papel'}`}
            >
              <div className="flex items-start gap-4">
                <ClipboardList aria-hidden="true" className="mt-1 size-5 flex-none" strokeWidth={1.4} />
                <div>
                  <p className="text-[17px] font-medium">
                    {briefing.enviado_em ? 'Briefing enviado' : progBriefing.feitas ? 'Continue o seu briefing' : 'Responda o briefing da sua obra'}
                  </p>
                  <p className={`mt-1 font-mono text-[12px] ${briefing.enviado_em ? 'text-aco' : 'text-areia'}`}>
                    {briefing.enviado_em
                      ? `${dataCurta(new Date(briefing.enviado_em).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }))} · ver ou ajustar respostas`
                      : progBriefing.feitas
                        ? `${progBriefing.feitas} de ${progBriefing.total} respondidas · salvo automaticamente`
                        : 'cerca de 10 minutos · é o primeiro passo do orçamento'}
                  </p>
                </div>
              </div>
              <ArrowRight aria-hidden="true" className="size-5 transition-transform group-hover:translate-x-1" strokeWidth={1.4} />
            </Link>
          </section>
        )}

        {/* ── Decisões pendentes ─────────────────────────────────────── */}
        {s.pendentes.length > 0 && (
          <section aria-labelledby="t-decisoes">
            <TituloSecao acao={{ href: `${base}/decisoes`, rotulo: 'Decidir' }}>
              <span id="t-decisoes">Aguardando sua decisão · {s.pendentes.length}</span>
            </TituloSecao>
            <ul className="space-y-3">
              {s.pendentes.slice(0, 3).map(x => (
                <li key={x.id}>
                  <Link
                    href={`${base}/decisoes#${x.id}`}
                    className="group flex flex-wrap items-center justify-between gap-4 border-l-2 border-sinal bg-grafite px-6 py-5 text-papel"
                  >
                    <div>
                      <p className="text-[17px] font-medium">{x.titulo}</p>
                      <p className="mt-1 font-mono text-[12px] text-areia">
                        {impactoReais(x.valor)} · {impactoDias(x.prazo_dias)}
                        {x.responder_ate ? ` · responder até ${dataCurta(x.responder_ate, false)}` : ''}
                      </p>
                    </div>
                    <ArrowRight aria-hidden="true" className="size-5 transition-transform group-hover:translate-x-1" strokeWidth={1.4} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ── Chamados (5.09): resposta nova em destaque; senão, o convite discreto ── */}
        {chamados && (
          <section aria-label="Chamados">
            <Link
              href={respondidos.length === 1 ? `${base}/chamados#c${respondidos[0].numero}` : `${base}/chamados`}
              className={`group flex flex-wrap items-center justify-between gap-4 border-l-2 px-6 py-5 ${respondidos.length ? 'border-sinal bg-grafite text-papel' : 'border-concreto bg-branco ring-1 ring-concreto/70'}`}
            >
              <div className="flex items-start gap-4">
                <MessagesSquare aria-hidden="true" className="mt-1 size-5 flex-none" strokeWidth={1.4} />
                <div>
                  <p className="text-[17px] font-medium">
                    {respondidos.length === 1
                      ? `A equipe respondeu: ${respondidos[0].assunto}`
                      : respondidos.length > 1
                        ? `A equipe respondeu ${respondidos.length} chamados`
                        : 'Precisa de algo? Abra um chamado'}
                  </p>
                  <p className={`mt-1 font-mono text-[12px] ${respondidos.length ? 'text-areia' : 'text-aco'}`}>
                    {respondidos.length
                      ? 'ver a resposta'
                      : comEquipe
                        ? `${comEquipe} ${comEquipe === 1 ? 'chamado' : 'chamados'} com a equipe · dúvida, pedido ou problema`
                        : 'dúvida, pedido ou problema · fica registrado na obra'}
                  </p>
                </div>
              </div>
              <ArrowRight aria-hidden="true" className="size-5 transition-transform group-hover:translate-x-1" strokeWidth={1.4} />
            </Link>
          </section>
        )}

        {/* ── Mensagem da Tyron ──────────────────────────────────────── */}
        {d.painel?.apresentacao && (
          <section aria-label="Mensagem da equipe" className="grid gap-6 md:grid-cols-[180px_1fr]">
            <p className="sobrelinha text-aco">Da equipe</p>
            <blockquote className="m-0">
              <p className="text-[clamp(20px,2.2vw,28px)] font-light leading-snug tracking-[-0.01em]">“{d.painel.apresentacao}”</p>
              {rt?.nome && <footer className="mt-4 text-sm text-cinza">— {rt.nome}</footer>}
            </blockquote>
          </section>
        )}

        {/* ── Agora na obra + Próximas etapas ────────────────────────── */}
        <section className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <TituloSecao acao={{ href: `${base}/cronograma`, rotulo: 'Cronograma' }}>Agora na obra</TituloSecao>
            {s.emAndamento.length ? (
              <ul className="divide-y divide-concreto border-y border-concreto">
                {s.emAndamento.map(e => (
                  <li key={e.id} className="py-5">
                    <div className="mb-3 flex items-baseline justify-between gap-4">
                      <span className="text-[17px]">{e.nome}</span>
                      <span className="font-mono text-[13px] text-aco">{pct(e.percentual_fisico ?? 0)}</span>
                    </div>
                    <Barra valor={e.percentual_fisico ?? 0} rotulo={`Avanço de ${e.nome}`} />
                    <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-cinza">
                      {dataCurta(e.data_inicio, false)} → {dataCurta(e.data_fim, false)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-y border-concreto py-6 text-aco">
                {s.semCronograma
                  ? 'O cronograma está sendo montado. As etapas aparecem aqui assim que tiverem datas.'
                  : s.status === 'concluida'
                    ? 'Todas as etapas foram concluídas.'
                    : 'Nenhuma etapa em andamento neste momento.'}
              </p>
            )}
          </div>
          <div>
            <TituloSecao>Próximas etapas</TituloSecao>
            {s.proximas.length ? (
              <ol className="space-y-0 border-l border-concreto">
                {s.proximas.map(e => (
                  <li key={e.id} className="relative pb-6 pl-6 last:pb-0">
                    <span aria-hidden="true" className="absolute -left-[4.5px] top-2 size-2 border border-grafite bg-papel" />
                    <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-cinza">a partir de {dataCurta(e.data_inicio, false)}</p>
                    <p className="mt-1 text-[16px]">{e.nome}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-aco">
                {s.semCronograma ? 'Aguardando o cronograma.' : s.status === 'concluida' ? 'Nada pendente.' : 'Todas as etapas já começaram.'}
              </p>
            )}
          </div>
        </section>

        {/* ── Último diário ──────────────────────────────────────────── */}
        <section aria-labelledby="t-diario">
          <TituloSecao acao={{ href: `${base}/diario`, rotulo: 'Ver tudo' }}>
            <span id="t-diario">Diário de obra</span>
          </TituloSecao>
          {ultimo ? (
            <div className="grid gap-8 bg-branco p-6 ring-1 ring-concreto/70 md:grid-cols-[1fr_1.3fr] md:p-8">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-cinza">
                  {ultimo.numero ? `Registro nº ${ultimo.numero} · ` : ''}
                  {dataComSemana(ultimo.data)}
                </p>
                <ul className="mt-4 space-y-2">
                  {ultimo.servicos.slice(0, 5).map((sv, i) => (
                    <li key={i} className="flex gap-3 text-[15px] leading-snug">
                      <span aria-hidden="true" className="mt-2 h-px w-3 flex-none bg-sinal" />
                      <span>
                        {sv.descricao}
                        {sv.percentual_executado ? <span className="text-cinza"> · {pct(sv.percentual_executado)}</span> : null}
                      </span>
                    </li>
                  ))}
                  {!ultimo.servicos.length && <li className="text-aco">Registro sem serviços descritos.</li>}
                </ul>
              </div>
              {ultimo.fotos.length ? (
                <Galeria
                  className="grid-cols-3"
                  limite={6}
                  fotos={ultimo.fotos.map(ft => ({ url: ft.url, previa: ft.previa, legenda: ft.legenda, detalhe: dataComSemana(ultimo.data) }))}
                />
              ) : (
                <div className="flex items-center justify-center gap-3 bg-papel text-cinza">
                  <Camera aria-hidden="true" className="size-5" strokeWidth={1.4} /> Sem fotos neste registro
                </div>
              )}
            </div>
          ) : (
            <p className="text-aco">O primeiro registro do diário aparece aqui assim que a obra começar.</p>
          )}
        </section>

        {/* ── Financeiro ─────────────────────────────────────────────── */}
        <section aria-labelledby="t-fin">
          <TituloSecao acao={{ href: `${base}/financeiro`, rotulo: 'Financeiro' }}>
            <span id="t-fin">Seu contrato</span>
          </TituloSecao>
          <div className="bg-grafite p-6 text-papel md:p-8">
            <dl className="grid grid-cols-2 gap-8 md:grid-cols-4">
              <Numero superficie="escuro" rotulo="Contratado" valor={reaisRedondo(f.contratado)} detalhe="preço fechado + aditivos" />
              <Numero superficie="escuro" rotulo="Medido" valor={reaisRedondo(f.medido)} detalhe={f.contratado ? `${pct((f.medido / f.contratado) * 100)} do contrato` : undefined} />
              <Numero superficie="escuro" rotulo="Pago" valor={reaisRedondo(f.pago)} detalhe={f.medido > f.pago ? `${reaisRedondo(f.medido - f.pago)} a pagar` : 'em dia'} />
              <Numero superficie="escuro" rotulo="Aditivos" valor={`${aditivoPct > 0 ? '+' : ''}${pct(aditivoPct, 1)}`} detalhe={`${f.aditivos_lista.length} aprovado${f.aditivos_lista.length === 1 ? '' : 's'}`} />
            </dl>
            <div className="mt-8">
              <Barra superficie="escuro" cor="grafite" valor={f.contratado ? (f.pago / f.contratado) * 100 : 0} marca={f.contratado ? (f.medido / f.contratado) * 100 : undefined} rotulo="Pago em relação ao contratado" />
              <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-texto-escuro-2">Barra: pago · traço: medido</p>
            </div>
          </div>
        </section>

        {/* ── Pessoas ────────────────────────────────────────────────── */}
        <section className="grid gap-12 md:grid-cols-2">
          <div>
            <TituloSecao>Responsável técnico</TituloSecao>
            <div className="flex items-center gap-5">
              <span aria-hidden="true" className="flex size-14 flex-none items-center justify-center bg-grafite text-papel">
                <HardHat className="size-6" strokeWidth={1.3} />
              </span>
              <div>
                <p className="text-[17px]">{rt?.nome ?? EMPRESA.engenheiro.nome}</p>
                <p className="mt-0.5 text-sm text-cinza">
                  {rt?.titulo ?? 'Engenheiro civil'} · {rt?.crea ? `CREA ${rt.crea}` : EMPRESA.engenheiro.registro}
                </p>
              </div>
            </div>
            <a
              href={EMPRESA.whatsapp}
              className="mt-6 inline-flex min-h-11 items-center gap-2 text-[12px] font-medium uppercase tracking-[0.14em] underline decoration-grafite/30 underline-offset-[6px] hover:decoration-sinal"
            >
              Falar com a equipe <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.5} />
            </a>
          </div>
          <div>
            <TituloSecao acao={d.usuario.papel === 'titular' ? { href: `${base}/conta#pessoas`, rotulo: 'Convidar' } : undefined}>
              Quem acompanha esta obra
            </TituloSecao>
            <ul className="flex flex-wrap gap-3">
              {d.pessoas.map((p, i) => (
                <li key={i} className="flex items-center gap-3 bg-branco py-2 pl-2 pr-4 ring-1 ring-concreto/70">
                  <span aria-hidden="true" className="flex size-9 items-center justify-center bg-concreto font-mono text-[12px]">
                    {iniciais(p.nome)}
                  </span>
                  <span>
                    <span className="block text-sm">{p.nome}</span>
                    <span className="block text-[11px] uppercase tracking-[0.08em] text-cinza">{ROTULO_PAPEL[p.papel]}</span>
                  </span>
                </li>
              ))}
              {!d.pessoas.length && <li className="text-aco">Ninguém convidado ainda.</li>}
            </ul>
          </div>
        </section>
      </main>
    </>
  )
}
