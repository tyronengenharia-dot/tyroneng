'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Btn, KpiCard, LoadingSpinner, ProgressBar } from '@/components/ui'
import { cn, fmtCurrency } from '@/lib/utils'
import { calcular, normalizar, rotuloMes, type Premissas, type Resultado } from '@/lib/viabilidade'
import {
  STATUS_EMPREENDIMENTO,
  TIPOS_EMPREENDIMENTO,
  apagarEmpreendimento,
  dadosDasObras,
  lerEmpreendimento,
  listarObrasParaVinculo,
  salvarEmpreendimento,
  type DadosDaObra,
  type Empreendimento,
  type ResultadoAprovado,
  type StatusEmpreendimento,
  type TipoEmpreendimento,
} from '@/services/empreendimentoService'
import { cenariosDe, moedaCurta, opcoesDaObra, pct } from '@/components/empreendimentos/comum'
import { GraficoCaixa } from '@/components/empreendimentos/GraficoCaixa'

const campo =
  'w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-white/30 focus:outline-none'

function Num({
  label, valor, onChange, sufixo, dica, passo = 'any',
}: { label: string; valor: number; onChange: (v: number) => void; sufixo?: string; dica?: string; passo?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-white/45">{label}</span>
      <span className="relative block">
        <input
          type="number"
          inputMode="decimal"
          step={passo}
          min={0}
          className={cn(campo, sufixo && 'pr-14')}
          value={Number.isFinite(valor) ? valor : ''}
          onChange={e => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
        />
        {sufixo && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/35">{sufixo}</span>}
      </span>
      {(dica || (sufixo === 'R$' && valor > 0)) && (
        <span className="mt-1 block text-[11px] text-white/35">
          {sufixo === 'R$' && valor > 0 ? fmtCurrency(valor) : null}
          {sufixo === 'R$' && valor > 0 && dica ? ' · ' : null}
          {dica}
        </span>
      )}
    </label>
  )
}

function Secao({ titulo, children, sub }: { titulo: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
      <h2 className="text-sm font-semibold text-white">{titulo}</h2>
      {sub && <p className="mt-0.5 text-xs text-white/40">{sub}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3">{children}</div>
    </section>
  )
}

const resumo = (r: Resultado): ResultadoAprovado => ({
  vgv: r.vgv, custoObra: r.custoObra, totais: r.totais, lucro: r.lucro, margemVgv: r.margemVgv, tirAnual: r.tirAnual,
  vpl: r.vpl, exposicaoMax: r.exposicaoMax, mesExposicaoMax: r.mesExposicaoMax, payback: r.payback, mesEntrega: r.mesEntrega, mesFim: r.mesFim,
})

export default function EstudoPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [emp, setEmp] = useState<Empreendimento | null>(null)
  const [p, setP] = useState<Premissas | null>(null)
  const [dados, setDados] = useState({ nome: '', local: '', tipo: 'casas' as TipoEmpreendimento, unidades: NaN, status: 'estudo' as StatusEmpreendimento, obra_id: '', observacoes: '' })
  const [obras, setObras] = useState<{ id: string; name: string }[]>([])
  const [obra, setObra] = useState<DadosDaObra | null>(null)
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'nao-achou' | 'sem-migracao'>('carregando')
  const [sujo, setSujo] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let ativo = true
    ;(async () => {
      const [r, lista] = await Promise.all([lerEmpreendimento(id), listarObrasParaVinculo()])
      if (!ativo) return
      if (!r.ok) { setEstado(r.semMigracao ? 'sem-migracao' : 'nao-achou'); return }
      if (!r.dados) { setEstado('nao-achou'); return }
      const e = r.dados
      const d = e.obra_id ? (await dadosDasObras([e.obra_id], true)).get(e.obra_id) ?? null : null
      if (!ativo) return
      setEmp(e)
      setP(normalizar(e.premissas))
      setDados({ nome: e.nome, local: e.local ?? '', tipo: e.tipo, unidades: e.unidades ?? NaN, status: e.status, obra_id: e.obra_id ?? '', observacoes: e.observacoes ?? '' })
      setObras(lista)
      setObra(d)
      setEstado('ok')
    })()
    return () => { ativo = false }
  }, [id])

  const r = useMemo(() => (p ? calcular(p, opcoesDaObra(normalizar(p), obra)) : null), [p, obra])
  const cs = useMemo(() => (p ? cenariosDe(normalizar(p), obra) : []), [p, obra])

  if (estado === 'carregando') return <div className="px-6 py-10"><LoadingSpinner /></div>
  if (estado !== 'ok' || !p || !r || !emp)
    return (
      <div className="mx-auto max-w-3xl px-6 py-10 text-sm text-white/60">
        {estado === 'sem-migracao' ? 'Aplique a migration 0065 para usar os estudos.' : 'Estudo não encontrado.'}{' '}
        <Link href="/admin/empreendimentos" className="text-white underline">Voltar</Link>
      </div>
    )

  const mudar = (f: (q: Premissas) => void) => {
    setP(atual => {
      const q = structuredClone(atual!)
      f(q)
      return q
    })
    setSujo(true)
  }
  const mudarDados = (d: Partial<typeof dados>) => { setDados(x => ({ ...x, ...d })); setSujo(true) }
  const mes = (m: number) => rotuloMes(p.data_base, m)

  async function trocarObra(obraId: string) {
    mudarDados({ obra_id: obraId })
    setObra(obraId ? (await dadosDasObras([obraId], true)).get(obraId) ?? null : null)
  }

  function usarCronograma() {
    if (!obra?.curva) return
    const [a, m] = p!.data_base.split('-').map(Number)
    const [ai, mi] = obra.curva.inicio.split('-').map(Number)
    const inicio = (ai - a) * 12 + (mi - m)
    mudar(q => {
      q.obra.fonte = 'orcamento'
      q.obra.meses = obra.curva!.meses
      if (inicio >= 0) q.obra.mes_inicio = inicio
    })
  }

  async function salvar(extra: Partial<Empreendimento> = {}) {
    if (dados.nome.trim().length < 2) { toast.error('Dê um nome ao empreendimento'); return false }
    setSalvando(true)
    const premissas = normalizar(p!)
    const erro = await salvarEmpreendimento(emp!.id, {
      nome: dados.nome.trim(),
      local: dados.local.trim() || null,
      tipo: dados.tipo,
      unidades: Number.isFinite(dados.unidades) && dados.unidades >= 1 ? Math.round(dados.unidades) : null,
      status: dados.status,
      obra_id: dados.obra_id || null,
      observacoes: dados.observacoes.trim() || null,
      premissas,
      ...extra,
    })
    setSalvando(false)
    if (erro) { toast.error(erro); return false }
    setP(premissas)
    setEmp(e => ({ ...e!, ...extra, premissas, ...(extra.premissas_aprovadas !== undefined ? { aprovado_em: extra.premissas_aprovadas ? new Date().toISOString() : null } : {}) }))
    setSujo(false)
    return true
  }

  async function aprovar() {
    if (!confirm('Aprovar este estudo? Os números de hoje ficam guardados para comparar depois, mesmo que você mude as premissas.')) return
    const status = dados.status === 'estudo' ? 'aprovado' : dados.status
    setDados(d => ({ ...d, status }))
    const ok = await salvar({ status, premissas_aprovadas: normalizar(p!), resultado_aprovado: resumo(r!) })
    if (ok) toast.success('Estudo aprovado')
  }

  async function apagar() {
    if (!confirm(`Apagar o estudo "${emp!.nome}"? Não dá para desfazer.`)) return
    const erro = await apagarEmpreendimento(emp!.id)
    if (erro) { toast.error(erro); return }
    router.push('/admin/empreendimentos')
  }

  const ap = emp.resultado_aprovado
  const dataBaseAp = (emp.premissas_aprovadas?.data_base as string) ?? p.data_base
  const realizado = obra ? obra.gastoPago : 0
  const orcamentoTexto = obra ? fmtCurrency(obra.orcamento) : 'ligue uma obra'

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/empreendimentos" className="mb-2 inline-flex items-center gap-1 text-xs text-white/40 hover:text-white/70">
            <ArrowLeft size={13} /> Empreendimentos
          </Link>
          <input
            aria-label="Nome do empreendimento"
            className="block w-full max-w-xl bg-transparent text-2xl font-bold text-white focus:outline-none"
            value={dados.nome}
            onChange={e => mudarDados({ nome: e.target.value })}
          />
          <p className="text-sm text-gray-400">
            {emp.aprovado_em ? `Aprovado em ${new Date(emp.aprovado_em).toLocaleDateString('pt-BR')}` : 'Estudo ainda não aprovado'}
            {sujo && <span className="ml-2 text-amber-300/80">· alterações não salvas</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn onClick={apagar} variant="danger"><Trash2 size={13} /> Apagar</Btn>
          <Btn onClick={aprovar} disabled={salvando}><CheckCircle2 size={13} /> {emp.aprovado_em ? 'Aprovar de novo' : 'Aprovar estudo'}</Btn>
          <Btn variant="primary" size="md" onClick={() => salvar().then(ok => ok && toast.success('Salvo'))} disabled={salvando || !sujo}>
            <Save size={15} /> {salvando ? 'Salvando...' : 'Salvar'}
          </Btn>
        </div>
      </div>

      {/* Resultado */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Lucro" value={moedaCurta(r.lucro)} sub={`margem ${pct(r.margemVgv)} do VGV`} variant={r.lucro >= 0 ? 'green' : 'red'} />
        <KpiCard label="TIR ao ano" value={pct(r.tirAnual)} sub={`VPL ${moedaCurta(r.vpl)} a ${p.taxa_anual}% a.a.`} variant={r.vpl >= 0 ? 'blue' : 'red'} />
        <KpiCard label="Caixa preso no pico" value={moedaCurta(r.exposicaoMax)} sub={r.exposicaoMax > 0 ? `em ${mes(r.mesExposicaoMax)}` : 'nunca fica negativo'} variant="amber" />
        <KpiCard
          label="Caixa volta em"
          value={r.payback === null ? '—' : mes(r.payback)}
          sub={r.payback === null ? 'não se paga no prazo' : `${r.payback} meses · lucro/pico ${pct(r.retornoSobrePico, 0)}`}
          variant={r.payback === null ? 'red' : 'neutral'}
        />
      </div>

      <section className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Caixa mês a mês</h2>
          <p className="text-xs text-white/40">
            <span className="text-red-300/80">■</span> sai · <span className="text-green-300/80">■</span> entra · <span className="text-amber-300">■</span> mês do pico ·{' '}
            <span className="text-blue-300">—</span> saldo acumulado
          </p>
        </div>
        <GraficoCaixa fluxo={r.fluxo} mesPico={r.mesExposicaoMax} />
        <p className="mt-3 text-xs text-white/40">
          Obra de {mes(p.obra.mes_inicio)} a {mes(r.mesEntrega - 1)}, entrega em {mes(r.mesEntrega)}, última venda em {mes(r.mesFim)}.
          O caixa fica negativo até {r.payback === null ? 'o fim do estudo' : mes(r.payback - 1)}.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Premissas */}
        <div className="space-y-4">
          <Secao titulo="Empreendimento">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/45">Tipo</span>
              <select className={campo} value={dados.tipo} onChange={e => mudarDados({ tipo: e.target.value as TipoEmpreendimento })}>
                {TIPOS_EMPREENDIMENTO.map(t => <option key={t.value} value={t.value} className="bg-[#111]">{t.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/45">Situação</span>
              <select className={campo} value={dados.status} onChange={e => mudarDados({ status: e.target.value as StatusEmpreendimento })}>
                {STATUS_EMPREENDIMENTO.map(t => <option key={t.value} value={t.value} className="bg-[#111]">{t.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/45">Local</span>
              <input className={campo} value={dados.local} onChange={e => mudarDados({ local: e.target.value })} placeholder="Bairro, cidade" />
            </label>
            <Num label="Unidades" valor={dados.unidades} onChange={v => mudarDados({ unidades: v })} passo="1" />
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/45">Mês 0 do estudo</span>
              <input type="month" className={campo} value={p.data_base} onChange={e => e.target.value && mudar(q => { q.data_base = e.target.value })} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/45">Obra no sistema</span>
              <select className={campo} value={dados.obra_id} onChange={e => trocarObra(e.target.value)}>
                <option value="" className="bg-[#111]">Nenhuma (ainda)</option>
                {obras.map(o => <option key={o.id} value={o.id} className="bg-[#111]">{o.name}</option>)}
              </select>
            </label>
          </Secao>

          <Secao titulo="Terreno e projetos" sub="Mês 0 = o mês escolhido acima">
            <Num label="Terreno" valor={p.terreno.valor} onChange={v => mudar(q => { q.terreno.valor = v })} sufixo="R$" />
            <Num label="ITBI, escritura, registro" valor={p.terreno.custos_pct} onChange={v => mudar(q => { q.terreno.custos_pct = v })} sufixo="%" />
            <Num label="Mês da compra" valor={p.terreno.mes} onChange={v => mudar(q => { q.terreno.mes = v })} passo="1" dica={mes(p.terreno.mes)} />
            <Num label="Projetos e aprovação" valor={p.projetos.valor} onChange={v => mudar(q => { q.projetos.valor = v })} sufixo="R$" dica="Projetos, prefeitura, licenças, sondagem" />
            <Num label="Projetos: começam no mês" valor={p.projetos.mes_inicio} onChange={v => mudar(q => { q.projetos.mes_inicio = v })} passo="1" dica={mes(p.projetos.mes_inicio)} />
            <Num label="Projetos: duram" valor={p.projetos.meses} onChange={v => mudar(q => { q.projetos.meses = v })} sufixo="meses" passo="1" />
          </Secao>

          <Secao titulo="Obra" sub={`Custo usado: ${fmtCurrency(r.custoObra)}`}>
            <label className="col-span-2 block">
              <span className="mb-1 block text-xs font-medium text-white/45">De onde vem o custo</span>
              <select className={campo} value={p.obra.fonte} onChange={e => mudar(q => { q.obra.fonte = e.target.value as Premissas['obra']['fonte'] })}>
                <option value="m2" className="bg-[#111]">Custo por m² × área</option>
                <option value="manual" className="bg-[#111]">Valor total digitado</option>
                <option value="orcamento" className="bg-[#111]" disabled={!obra}>Orçamento da obra ligada ({orcamentoTexto})</option>
              </select>
            </label>
            {p.obra.fonte === 'm2' && (
              <>
                <Num label="Custo por m²" valor={p.obra.custo_m2} onChange={v => mudar(q => { q.obra.custo_m2 = v })} sufixo="R$/m²" />
                <Num label="Área construída" valor={p.obra.area} onChange={v => mudar(q => { q.obra.area = v })} sufixo="m²" />
              </>
            )}
            {p.obra.fonte === 'manual' && (
              <div className="col-span-2"><Num label="Custo total da obra" valor={p.obra.custo} onChange={v => mudar(q => { q.obra.custo = v })} sufixo="R$" /></div>
            )}
            {p.obra.fonte === 'orcamento' && obra && (
              <p className="col-span-2 text-xs text-white/45">
                Custo Planejado da obra: {fmtCurrency(obra.orcamento)}.{' '}
                {obra.curva
                  ? obra.curva.meses === p.obra.meses
                    ? 'A curva mensal segue o cronograma.'
                    : `O cronograma tem ${obra.curva.meses} meses; com prazo diferente o custo é dividido por igual.`
                  : 'Sem cronograma: o custo é dividido por igual.'}
                {obra.curva && obra.curva.meses !== p.obra.meses && (
                  <button type="button" onClick={usarCronograma} className="ml-1 text-blue-300 underline">Usar prazo do cronograma</button>
                )}
              </p>
            )}
            <Num label="Começa no mês" valor={p.obra.mes_inicio} onChange={v => mudar(q => { q.obra.mes_inicio = v })} passo="1" dica={mes(p.obra.mes_inicio)} />
            <Num label="Dura" valor={p.obra.meses} onChange={v => mudar(q => { q.obra.meses = v })} sufixo="meses" passo="1" dica={`entrega em ${mes(r.mesEntrega)}`} />
          </Secao>

          <Secao titulo="Vendas">
            <div className="col-span-2">
              <Num label="VGV (preço de todas as unidades somadas)" valor={p.vendas.vgv} onChange={v => mudar(q => { q.vendas.vgv = v })} sufixo="R$" />
            </div>
            <label className="col-span-2 block">
              <span className="mb-1 block text-xs font-medium text-white/45">Quando vende</span>
              <select className={campo} value={p.vendas.modo} onChange={e => mudar(q => { q.vendas.modo = e.target.value as Premissas['vendas']['modo'] })}>
                <option value="apos_pronto" className="bg-[#111]">Depois de pronto (à vista ou financiado pelo banco do comprador)</option>
                <option value="na_planta" className="bg-[#111]">Parte na planta, durante a obra</option>
              </select>
            </label>
            {p.vendas.modo === 'na_planta' && (
              <>
                <Num label="Vendido até a entrega" valor={p.vendas.planta_pct_vendido} onChange={v => mudar(q => { q.vendas.planta_pct_vendido = v })} sufixo="%" />
                <Num label="Comprador paga na obra" valor={p.vendas.planta_pct_pago_obra} onChange={v => mudar(q => { q.vendas.planta_pct_pago_obra = v })} sufixo="%" dica="o resto na entrega das chaves" />
              </>
            )}
            <Num label={p.vendas.modo === 'na_planta' ? 'Vender o resto em' : 'Vender tudo em'} valor={p.vendas.meses_venda} onChange={v => mudar(q => { q.vendas.meses_venda = v })} sufixo="meses" passo="1" dica="depois da entrega" />
            <Num label="Corretagem" valor={p.corretagem_pct} onChange={v => mudar(q => { q.corretagem_pct = v })} sufixo="%" />
          </Secao>

          <Secao titulo="Impostos e despesas">
            <Num label="Impostos sobre a venda" valor={p.impostos_pct} onChange={v => mudar(q => { q.impostos_pct = v })} sufixo="%" dica="RET 4% com afetação; confirmar com o contador" />
            <Num label="Outras despesas" valor={p.outras.valor} onChange={v => mudar(q => { q.outras.valor = v })} sufixo="R$" dica="Marketing, IPTU, condomínio das unidades paradas, administração" />
            <Num label="Custo do dinheiro" valor={p.taxa_anual} onChange={v => mudar(q => { q.taxa_anual = v })} sufixo="% a.a." dica="Quanto o caixa renderia parado (ex.: CDI). Usado no VPL" />
          </Secao>

          <section className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-white">Observações</span>
              <textarea className={cn(campo, 'min-h-24')} value={dados.observacoes} maxLength={4000} onChange={e => mudarDados({ observacoes: e.target.value })} placeholder="Fontes dos preços, pesquisa de mercado, dúvidas para o contador..." />
            </label>
          </section>
        </div>

        {/* Leituras */}
        <div className="space-y-4">
          <section className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
            <h2 className="text-sm font-semibold text-white">Para onde vai o dinheiro</h2>
            <dl className="mt-4 space-y-2 text-sm">
              {([
                ['Vendas (VGV)', r.vgv, 'text-green-400'],
                ['Terreno e registro', -r.totais.terreno],
                ['Projetos e aprovação', -r.totais.projetos],
                ['Obra', -r.totais.obra],
                ['Corretagem', -r.totais.corretagem],
                ['Impostos', -r.totais.impostos],
                ['Outras despesas', -r.totais.outras],
              ] as [string, number, string?][]).map(([rot, v, cor]) => (
                <div key={rot} className="flex items-center justify-between gap-3">
                  <dt className="text-white/55">{rot}</dt>
                  <dd className={cn('tabular-nums', cor ?? 'text-white/80')}>{fmtCurrency(v)}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2 font-semibold">
                <dt className="text-white">Lucro</dt>
                <dd className={cn('tabular-nums', r.lucro >= 0 ? 'text-green-400' : 'text-red-400')}>{fmtCurrency(r.lucro)}</dd>
              </div>
              <p className="pt-1 text-xs text-white/40">Margem de {pct(r.margemVgv)} sobre o VGV e de {pct(r.margemCusto)} sobre o que foi gasto.</p>
            </dl>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
            <h2 className="text-sm font-semibold text-white">E se der errado?</h2>
            <p className="mt-0.5 text-xs text-white/40">O mesmo estudo com uma premissa pior de cada vez</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-white/35">
                    <th className="py-2 pr-3 font-medium">Cenário</th>
                    <th className="py-2 pr-3 text-right font-medium">Lucro</th>
                    <th className="py-2 pr-3 text-right font-medium">TIR a.a.</th>
                    <th className="py-2 text-right font-medium">Pico</th>
                  </tr>
                </thead>
                <tbody>
                  {cs.map(c => (
                    <tr key={c.id} className="border-t border-white/[0.06]" title={c.descricao}>
                      <td className="py-2 pr-3 text-white/80">{c.nome}</td>
                      <td className={cn('py-2 pr-3 text-right tabular-nums', c.r.lucro >= 0 ? 'text-white/85' : 'text-red-400')}>{moedaCurta(c.r.lucro)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-white/70">{pct(c.r.tirAnual)}</td>
                      <td className="py-2 text-right tabular-nums text-amber-300/85">{moedaCurta(c.r.exposicaoMax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {ap && (
            <section className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
              <h2 className="text-sm font-semibold text-white">Aprovado × atual</h2>
              <p className="mt-0.5 text-xs text-white/40">Números guardados na aprovação{emp.aprovado_em ? ` de ${new Date(emp.aprovado_em).toLocaleDateString('pt-BR')}` : ''}</p>
              <table className="mt-3 w-full text-sm">
                <tbody>
                  {([
                    ['Lucro', moedaCurta(ap.lucro), moedaCurta(r.lucro)],
                    ['Margem', pct(ap.margemVgv), pct(r.margemVgv)],
                    ['TIR a.a.', pct(ap.tirAnual), pct(r.tirAnual)],
                    ['Caixa no pico', moedaCurta(ap.exposicaoMax), moedaCurta(r.exposicaoMax)],
                    ['Custo da obra', moedaCurta(ap.custoObra), moedaCurta(r.custoObra)],
                    ['Entrega', rotuloMes(dataBaseAp, ap.mesEntrega), mes(r.mesEntrega)],
                  ] as [string, string, string][]).map(([rot, a, b]) => (
                    <tr key={rot} className="border-t border-white/[0.06]">
                      <td className="py-2 pr-3 text-white/55">{rot}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-white/60">{a}</td>
                      <td className={cn('py-2 text-right tabular-nums', a === b ? 'text-white/60' : 'text-white')}>{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {obra && (
            <section className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
              <h2 className="text-sm font-semibold text-white">Caixa da obra ligada</h2>
              <p className="mt-0.5 text-xs text-white/40">Pago e a pagar no financeiro da obra, contra o custo do estudo</p>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-white/55">Já pago</span><span className="tabular-nums text-white/85">{fmtCurrency(realizado)}</span></div>
                <div className="flex justify-between"><span className="text-white/55">A pagar</span><span className="tabular-nums text-white/85">{fmtCurrency(obra.aPagar)}</span></div>
                <div className="flex justify-between"><span className="text-white/55">Custo de obra do estudo</span><span className="tabular-nums text-white/85">{fmtCurrency(r.custoObra)}</span></div>
                <ProgressBar value={realizado} max={Math.max(r.custoObra, 1)} color={realizado > r.custoObra ? 'red' : 'blue'} className="mt-2" />
                <p className="text-xs text-white/40">
                  {r.custoObra > 0 ? `${pct(realizado / r.custoObra, 0)} do custo previsto já saiu do caixa.` : 'Preencha o custo da obra para comparar.'}
                </p>
              </div>
            </section>
          )}
        </div>
      </div>

      <details className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
        <summary className="cursor-pointer text-sm font-semibold text-white">Tabela mês a mês</summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs">
            <thead>
              <tr className="text-right text-[11px] uppercase tracking-wider text-white/35">
                <th className="py-2 pr-3 text-left font-medium">Mês</th>
                <th className="py-2 pr-3 font-medium">Vendas</th>
                <th className="py-2 pr-3 font-medium">Terreno e projetos</th>
                <th className="py-2 pr-3 font-medium">Obra</th>
                <th className="py-2 pr-3 font-medium">Corretagem e impostos</th>
                <th className="py-2 pr-3 font-medium">Outras</th>
                <th className="py-2 pr-3 font-medium">No mês</th>
                <th className="py-2 font-medium">Acumulado</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {r.fluxo.map(l => (
                <tr key={l.mes} className={cn('border-t border-white/[0.05] text-right', l.mes === r.mesExposicaoMax && 'bg-amber-400/[0.06]')}>
                  <td className="py-1.5 pr-3 text-left text-white/60">{l.rotulo}</td>
                  <td className="py-1.5 pr-3 text-green-300/80">{l.vendas ? fmtCurrency(l.vendas) : '—'}</td>
                  <td className="py-1.5 pr-3 text-white/70">{l.terreno + l.projetos ? fmtCurrency(l.terreno + l.projetos) : '—'}</td>
                  <td className="py-1.5 pr-3 text-white/70">{l.obra ? fmtCurrency(l.obra) : '—'}</td>
                  <td className="py-1.5 pr-3 text-white/70">{l.corretagem + l.impostos ? fmtCurrency(l.corretagem + l.impostos) : '—'}</td>
                  <td className="py-1.5 pr-3 text-white/70">{l.outras ? fmtCurrency(l.outras) : '—'}</td>
                  <td className={cn('py-1.5 pr-3', l.liquido >= 0 ? 'text-green-300/80' : 'text-red-300/80')}>{fmtCurrency(l.liquido)}</td>
                  <td className={cn('py-1.5', l.acumulado >= 0 ? 'text-white/85' : 'text-red-300/90')}>{fmtCurrency(l.acumulado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <p className="text-xs leading-relaxed text-white/30">
        Estimativa para decidir, não promessa. Não inclui financiamento à produção nem correção de preços (INCC): use valores de hoje e
        uma taxa real. Uso interno: não mostrar estes números a investidores de fora sem o caminho legal (docs/investimento/caminho-captacao.md).
      </p>
    </div>
  )
}
