'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Loader2, PencilLine } from 'lucide-react'
import { salvarBriefing } from '@/app/painel/obra/[id]/briefing/acoes'
import {
  SECOES,
  progresso,
  respondida,
  respostaTexto,
  visivel,
  type Pergunta,
  type Resposta,
  type RespostaSituacao,
  type Respostas,
} from '@/lib/briefing'
import { cn } from '@/lib/utils'
import { CUSTO_REFERENCIA } from '@/content/custosReferencia'

// Briefing do cliente (item 5.07): uma etapa por seção, revisão e envio.
// Grava sozinho ao trocar de etapa e alguns segundos depois da última alteração;
// a equipe (modo "ver como o cliente") pode preencher junto com o cliente.

type Props = {
  obraId: string
  inicial: Respostas
  enviadoEm: string | null
  atualizadoEm: string | null
  equipe: boolean
}

const ESPERA_AUTOSALVAR = 2500

type Novo = Resposta | undefined | ((anterior: Resposta | undefined) => Resposta | undefined)
const REVISAO = SECOES.length

function hora(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
}
function dia(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', timeZone: 'America/Sao_Paulo' })
}

export function FormBriefing({ obraId, inicial, enviadoEm: enviadoInicial, atualizadoEm, equipe }: Props) {
  const [respostas, setRespostas] = useState<Respostas>(inicial)
  // Já enviado: abre no resumo; senão, na primeira etapa sem resposta.
  const [passo, setPasso] = useState(() => {
    if (enviadoInicial) return REVISAO
    const i = SECOES.findIndex(s => s.perguntas.some(p => visivel(p, inicial) && !respondida(p, inicial[p.id])))
    return i < 0 ? REVISAO : i
  })
  const [sujo, setSujo] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [salvoEm, setSalvoEm] = useState<string | null>(atualizadoEm)
  const [enviadoEm, setEnviadoEm] = useState<string | null>(enviadoInicial)
  const [acabouDeEnviar, setAcabouDeEnviar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const topo = useRef<HTMLDivElement>(null)
  // Respostas mais recentes e contador de alterações, atualizados no próprio clique:
  // a gravação sempre leva a última versão e só marca "salvo" se nada mudou durante ela.
  const ultima = useRef<Respostas>(inicial)
  const alteracoes = useRef(0)

  async function gravar(enviar = false) {
    const marca = alteracoes.current
    setSalvando(true)
    setErro(null)
    const r = await salvarBriefing(obraId, ultima.current, enviar)
    setSalvando(false)
    if (!r.ok) {
      setErro(r.erro)
      return false
    }
    if (alteracoes.current === marca) setSujo(false)
    setSalvoEm(r.atualizadoEm)
    setEnviadoEm(r.enviadoEm)
    return true
  }

  // Salva sozinho depois de uma pausa nas alterações.
  useEffect(() => {
    if (!sujo || salvando) return
    const t = setTimeout(() => void gravar(false), ESPERA_AUTOSALVAR)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- gravar lê as respostas atuais pela ref
  }, [respostas, sujo, salvando])

  // Avisa ao sair da página com alteração ainda não gravada.
  useEffect(() => {
    if (!sujo) return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', f)
    return () => window.removeEventListener('beforeunload', f)
  }, [sujo])

  // Aceita o valor ou uma função do valor atual (cliques seguidos numa múltipla escolha).
  function responder(id: string, v: Novo) {
    const r = ultima.current
    const novo = { ...r }
    const valor = typeof v === 'function' ? v(r[id]) : v
    if (valor === undefined) delete novo[id]
    else novo[id] = valor
    ultima.current = novo
    alteracoes.current++
    setRespostas(novo)
    setSujo(true)
    setAcabouDeEnviar(false)
  }

  async function irPara(i: number) {
    if (sujo) await gravar(false)
    setPasso(i)
    setAcabouDeEnviar(false)
    requestAnimationFrame(() => topo.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  async function enviar() {
    if (await gravar(true)) {
      setAcabouDeEnviar(true)
      requestAnimationFrame(() => topo.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }
  }

  const prog = progresso(respostas)
  const secao = SECOES[passo]

  return (
    <div ref={topo} className="scroll-mt-32">
      {equipe && (
        <p className="mb-6 border-l-2 border-sinal bg-branco px-4 py-3 text-[13px] leading-relaxed text-aco ring-1 ring-concreto/70 print:hidden">
          Você está preenchendo como equipe. As respostas ficam gravadas na obra como “Equipe Tyron”, e o cliente vê o mesmo
          conteúdo quando entrar.
        </p>
      )}

      {/* ── Etapas ─────────────────────────────────────────────────────── */}
      <nav aria-label="Etapas do briefing" className="print:hidden">
        <ol className="grid grid-cols-8 gap-1.5">
          {[...SECOES, null].map((s, i) => {
            const perguntas = s ? s.perguntas.filter(p => visivel(p, respostas)) : []
            const completa = s ? perguntas.every(p => respondida(p, respostas[p.id])) : !!enviadoEm
            return (
              <li key={s?.id ?? 'revisao'}>
                <button
                  type="button"
                  onClick={() => irPara(i)}
                  aria-current={passo === i ? 'step' : undefined}
                  aria-label={`${s?.titulo ?? 'Revisar e enviar'}${completa ? ' (completa)' : ''}`}
                  className="group block w-full py-2"
                >
                  <span
                    className={cn(
                      'block h-1 transition-colors',
                      passo === i ? 'bg-sinal' : completa ? 'bg-grafite' : 'bg-concreto group-hover:bg-cinza/50',
                    )}
                  />
                </button>
              </li>
            )
          })}
        </ol>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 font-mono text-[11px] uppercase tracking-[0.1em] text-cinza">
          <span>
            {passo < REVISAO ? `Etapa ${passo + 1} de ${SECOES.length}` : 'Revisar e enviar'} · {prog.feitas} de {prog.total} respondidas
          </span>
          <span aria-live="polite">
            {salvando ? 'Salvando…' : erro ? '' : sujo ? 'Alterações não salvas' : salvoEm ? `Salvo às ${hora(salvoEm)}` : ''}
          </span>
        </div>
      </nav>

      {erro && (
        <p role="alert" className="mt-6 border-l-2 border-atraso-texto bg-atraso-fundo px-4 py-3 text-sm text-atraso-texto">
          {erro}
        </p>
      )}

      {/* ── Uma seção ───────────────────────────────────────────────────── */}
      {secao && (
        <section aria-labelledby={`s-${secao.id}`} className="mt-10">
          <h2 id={`s-${secao.id}`} className="text-[clamp(28px,3.4vw,44px)] font-extralight leading-[1.05] tracking-[-0.025em]">
            {secao.titulo}
          </h2>
          {secao.intro && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-aco">{secao.intro}</p>}

          <div className="mt-10 divide-y divide-concreto border-y border-concreto">
            {secao.perguntas
              .filter(p => visivel(p, respostas))
              .map(p => (
                <Campo key={p.id} p={p} v={respostas[p.id]} onChange={v => responder(p.id, v)} />
              ))}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
            {passo > 0 ? (
              <button type="button" onClick={() => irPara(passo - 1)} className="inline-flex h-12 items-center gap-2 px-2 text-[12px] font-medium uppercase tracking-[0.16em] text-aco hover:text-grafite">
                <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.5} />
                Voltar
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => irPara(passo + 1)}
              disabled={salvando}
              className="inline-flex h-12 items-center gap-2 bg-grafite px-7 text-[12px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:bg-aco disabled:opacity-60"
            >
              {salvando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {passo === REVISAO - 1 ? 'Revisar respostas' : 'Salvar e continuar'}
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.5} />
            </button>
          </div>
        </section>
      )}

      {/* ── Revisão ───────────────────────────────────────────────────────── */}
      {passo === REVISAO && (
        <section aria-labelledby="s-revisao" className="mt-10">
          {acabouDeEnviar || (enviadoEm && !sujo) ? (
            <div className="bg-grafite p-6 text-papel md:p-10 print:hidden">
              <p className="sobrelinha flex items-center gap-3 text-areia">
                <Check aria-hidden="true" className="size-4" strokeWidth={1.8} />
                {acabouDeEnviar ? 'Recebido' : `Enviado em ${dia(enviadoEm!)}`}
              </p>
              <h2 id="s-revisao" className="mt-4 text-[clamp(26px,3vw,40px)] font-extralight leading-tight tracking-[-0.02em]">
                {acabouDeEnviar ? 'Obrigado. Recebemos o seu briefing.' : 'Seu briefing está com a equipe.'}
              </h2>
              <p className="mt-4 max-w-2xl leading-relaxed text-texto-escuro-3">
                Vamos analisar cada resposta e os projetos que você já tem. Em seguida, entramos em contato com o diagnóstico do
                que existe, do que falta e do caminho que recomendamos para o orçamento. Você pode ajustar qualquer resposta
                aqui quando quiser; a equipe é avisada.
              </p>
            </div>
          ) : (
            <>
              <h2 id="s-revisao" className="text-[clamp(28px,3.4vw,44px)] font-extralight leading-[1.05] tracking-[-0.025em]">
                Revise e envie.
              </h2>
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-aco">
                {prog.feitas < prog.total
                  ? `Você respondeu ${prog.feitas} de ${prog.total} perguntas. Pode enviar assim mesmo: o que ficou em branco a gente conversa na reunião.`
                  : 'Todas as perguntas foram respondidas. Confira abaixo e envie para a equipe.'}
              </p>
            </>
          )}

          <div className="mt-10 space-y-10">
            {SECOES.map((s, i) => {
              const perguntas = s.perguntas.filter(p => visivel(p, respostas))
              return (
                <div key={s.id} className="break-inside-avoid">
                  <div className="flex items-center justify-between gap-4 border-b border-grafite pb-2">
                    <h3 className="sobrelinha text-grafite">{s.titulo}</h3>
                    <button type="button" onClick={() => irPara(i)} className="inline-flex min-h-11 items-center gap-1.5 text-[12px] uppercase tracking-[0.14em] text-aco hover:text-grafite print:hidden">
                      <PencilLine aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                      Editar
                    </button>
                  </div>
                  <dl className="divide-y divide-concreto">
                    {perguntas.map(p => {
                      const t = respostaTexto(p, respostas[p.id])
                      return (
                        <div key={p.id} className="grid gap-1 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-8">
                          <dt className="text-[14px] text-aco">{p.rotulo}</dt>
                          <dd className={cn('m-0 whitespace-pre-line break-words text-[15px]', !t && 'text-cinza')}>{t ?? '—'}</dd>
                        </div>
                      )
                    })}
                  </dl>
                </div>
              )
            })}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <button type="button" onClick={() => irPara(REVISAO - 1)} className="inline-flex h-12 items-center gap-2 px-2 text-[12px] font-medium uppercase tracking-[0.16em] text-aco hover:text-grafite">
              <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.5} />
              Voltar
            </button>
            {(!enviadoEm || sujo) && (
              <button
                type="button"
                onClick={enviar}
                disabled={salvando}
                className="inline-flex h-12 items-center gap-2 bg-sinal px-8 text-[12px] font-medium uppercase tracking-[0.16em] text-sobre-sinal transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {salvando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
                {enviadoEm ? 'Enviar atualização' : 'Enviar para a Tyron'}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

// ── Campos ─────────────────────────────────────────────────────────────────────────

function Campo({ p, v, onChange }: { p: Pergunta; v: Resposta | undefined; onChange: (v: Novo) => void }) {
  const id = `q-${p.id}`
  if (p.tipo === 'aviso') return <AvisoCusto botao={p.botao} ciente={v === 'ciente'} onChange={onChange} />
  const grupo = p.tipo === 'opcao' || p.tipo === 'multipla' || p.tipo === 'situacao'
  const Rotulo = grupo ? 'p' : 'label'
  return (
    <div className="py-7">
      <Rotulo id={`${id}-r`} {...(grupo ? {} : { htmlFor: id })} className="block text-[17px] leading-snug">
        {p.rotulo}
      </Rotulo>
      {p.ajuda && <p id={`${id}-a`} className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-cinza">{p.ajuda}</p>}
      <div className="mt-4">
        {p.tipo === 'texto' && (
          <input
            id={id}
            type="text"
            value={typeof v === 'string' ? v : ''}
            maxLength={p.max ?? 500}
            placeholder={p.placeholder}
            aria-describedby={p.ajuda ? `${id}-a` : undefined}
            onChange={e => onChange(e.target.value === '' ? undefined : e.target.value)}
            className="block w-full max-w-2xl border-b border-concreto bg-transparent py-2.5 text-[16px] outline-none transition-colors placeholder:text-cinza/60 focus:border-grafite"
          />
        )}
        {p.tipo === 'textoLongo' && (
          <textarea
            id={id}
            rows={4}
            value={typeof v === 'string' ? v : ''}
            maxLength={p.max ?? 1500}
            placeholder={p.placeholder}
            aria-describedby={p.ajuda ? `${id}-a` : undefined}
            onChange={e => onChange(e.target.value === '' ? undefined : e.target.value)}
            className="block w-full max-w-2xl resize-y border border-concreto bg-branco p-3 text-[16px] leading-relaxed outline-none transition-colors placeholder:text-cinza/60 focus:border-grafite"
          />
        )}
        {p.tipo === 'opcao' && (
          <Chips
            rotuloId={`${id}-r`}
            opcoes={p.opcoes}
            marcadas={typeof v === 'string' ? [v] : []}
            unica
            onToggle={x => onChange(v === x ? undefined : x)}
          />
        )}
        {p.tipo === 'multipla' && (
          <Chips
            rotuloId={`${id}-r`}
            opcoes={p.opcoes}
            marcadas={Array.isArray(v) ? v : []}
            onToggle={x =>
              onChange(ant => {
                const atual = Array.isArray(ant) ? ant : []
                const nova = atual.includes(x) ? atual.filter(y => y !== x) : [...atual, x]
                return nova.length ? nova : undefined
              })
            }
          />
        )}
        {p.tipo === 'situacao' && <Situacao id={id} p={p} v={v as RespostaSituacao | undefined} onChange={onChange} />}
      </div>
    </div>
  )
}

const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

/** Investimento (5.07 v2): só informação, com confirmação de leitura. Valores em src/content/custosReferencia.ts. */
function AvisoCusto({ botao, ciente, onChange }: { botao: string; ciente: boolean; onChange: (v: Novo) => void }) {
  const { construcao, reforma, referencia } = CUSTO_REFERENCIA
  return (
    <div className="py-8">
      <div className="bg-grafite p-6 text-papel md:p-10">
        <p className="sobrelinha text-areia">Você sabia?</p>
        <dl className="mt-6 grid gap-8 sm:grid-cols-2">
          {construcao != null && (
            <div>
              <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-texto-escuro-2">Construção</dt>
              <dd className="m-0 mt-2 text-[clamp(30px,4vw,44px)] font-extralight leading-none tracking-[-0.03em]">
                {reais(construcao)}
                <span className="ml-1 text-[15px] tracking-normal text-texto-escuro-3">/m²</span>
              </dd>
              <dd className="m-0 mt-2 text-[13px] text-texto-escuro-2">custo médio por m² construído</dd>
            </div>
          )}
          {reforma != null && (
            <div>
              <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-texto-escuro-2">Reforma</dt>
              <dd className="m-0 mt-2 text-[clamp(30px,4vw,44px)] font-extralight leading-none tracking-[-0.03em]">
                {reais(reforma)}
                <span className="ml-1 text-[15px] tracking-normal text-texto-escuro-3">/m²</span>
              </dd>
              <dd className="m-0 mt-2 text-[13px] text-texto-escuro-2">custo médio por m² reformado</dd>
            </div>
          )}
        </dl>
        <p className="mt-8 max-w-2xl text-[14px] leading-relaxed text-texto-escuro-3">
          É uma média de referência ({referencia}). O valor da sua obra sai do orçamento detalhado, feito etapa por etapa a
          partir dos projetos.
        </p>
      </div>
      <button
        type="button"
        role="checkbox"
        aria-checked={ciente}
        onClick={() => onChange(ciente ? undefined : 'ciente')}
        className={cn(
          'mt-4 inline-flex min-h-12 items-center gap-3 border px-5 text-[12px] font-medium uppercase tracking-[0.16em] transition-colors',
          ciente ? 'border-grafite bg-grafite text-papel' : 'border-grafite/40 text-grafite hover:border-grafite',
        )}
      >
        <span aria-hidden="true" className={cn('flex size-4 items-center justify-center border', ciente ? 'border-papel' : 'border-grafite/50')}>
          {ciente && <Check className="size-3" strokeWidth={2.2} />}
        </span>
        {botao}
      </button>
    </div>
  )
}

function Situacao({ id, p, v, onChange }: { id: string; p: Extract<Pergunta, { tipo: 'situacao' }>; v: RespostaSituacao | undefined; onChange: (v: Novo) => void }) {
  const comNota = p.nota && v?.s && ['tenho', 'andamento'].includes(v.s)
  return (
    <>
      <Chips
        rotuloId={`${id}-r`}
        opcoes={p.opcoes}
        marcadas={v?.s ? [v.s] : []}
        unica
        compacto
        onToggle={x => onChange(v?.s === x ? undefined : { s: x, ...(v?.nota ? { nota: v.nota } : {}) })}
      />
      {comNota && (
        <input
          type="text"
          aria-label={`${p.rotulo}: ${p.nota}`}
          value={v?.nota ?? ''}
          maxLength={200}
          placeholder={p.nota}
          onChange={e => onChange({ s: v!.s, ...(e.target.value ? { nota: e.target.value } : {}) })}
          className="mt-4 block w-full max-w-xl border-b border-concreto bg-transparent py-2 text-[15px] outline-none transition-colors placeholder:text-cinza/70 focus:border-grafite"
        />
      )}
    </>
  )
}

function Chips({
  rotuloId,
  opcoes,
  marcadas,
  onToggle,
  unica = false,
  compacto = false,
}: {
  rotuloId: string
  opcoes: { v: string; r: string }[]
  marcadas: string[]
  onToggle: (v: string) => void
  unica?: boolean
  compacto?: boolean
}) {
  return (
    <div role={unica ? 'radiogroup' : 'group'} aria-labelledby={rotuloId} className="flex flex-wrap gap-2">
      {opcoes.map(o => {
        const on = marcadas.includes(o.v)
        return (
          <button
            key={o.v}
            type="button"
            role={unica ? 'radio' : 'checkbox'}
            aria-checked={on}
            onClick={() => onToggle(o.v)}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 border text-left leading-snug transition-colors',
              compacto ? 'px-3.5 py-2 text-[14px]' : 'px-4 py-2.5 text-[15px]',
              on ? 'border-grafite bg-grafite text-papel' : 'border-concreto bg-branco text-grafite hover:border-grafite/50',
            )}
          >
            {!unica && (
              <span aria-hidden="true" className={cn('flex size-4 flex-none items-center justify-center border', on ? 'border-papel' : 'border-cinza/60')}>
                {on && <Check className="size-3" strokeWidth={2.2} />}
              </span>
            )}
            {o.r}
          </button>
        )
      })}
    </div>
  )
}
