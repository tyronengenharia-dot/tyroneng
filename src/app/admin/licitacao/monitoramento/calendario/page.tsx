import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Square } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { usuarioDoServidor } from '@/lib/licitacaoSessao'
import { AvisoLeitura } from '@/components/licitacoes/AvisoLeitura'
import { falhasDaTela } from '@/lib/licitacaoLeituras'
import { TERMOS_ENGENHARIA, descreverFiltro, filtroParaBanco, lerFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'
import { STATUS, hojeBrasilia, reaisCurto, type StatusLicitacao } from '@/lib/licitacaoPainel'
import {
  ROTULOS_SEMANA, TIPOS_EVENTO, VISTAS_CALENDARIO, contarTipos, inicioEmBrasilia, intervalo, lerCalendario, linkCalendario,
  montarEventos, navegar, tituloPeriodo, type EventoCalendario, type LicitacaoCalendario, type OportunidadeCalendario, type TarefaCalendario, type VistaCalendario,
} from '@/lib/licitacaoCalendario'
import { nomeResponsavel } from '@/lib/licitacaoTarefas'

// 2.079–2.080 · Calendário de prazos: o mesmo filtro de Oportunidades, em mês, semana ou dia. Mostra
// início e fim do prazo de propostas informados pelas fontes e, sempre, a sessão pública e a entrega
// cadastradas em Minhas licitações, e o vencimento das tarefas abertas delas (2.067, 0054).

const COLUNAS = 'chave,objeto,orgao,municipio_unidade,modalidade,valor_estimado,abertura_em,encerramento_em,situacao'
const POR_PAGINA = 1000   // limite de linhas por resposta do PostgREST no Supabase
const MAXIMO = 5000
const FILTRO_PADRAO: FiltroLicitacoes = { termos: [...TERMOS_ENGENHARIA] }

type Db = Awaited<ReturnType<typeof createSupabaseServer>>
/** Lê as oportunidades com a data `coluna` dentro de [inicio, fim), em páginas. */
async function lerPorData(db: Db, filtro: FiltroLicitacoes, coluna: 'encerramento_em' | 'abertura_em', inicio: string, fim: string) {
  const linhas: OportunidadeCalendario[] = []
  for (let de = 0; de < MAXIMO; de += POR_PAGINA) {
    const { data, error } = await db.rpc('licitacao_oportunidades_filtradas', { p_filtro: filtroParaBanco(filtro) }).select(COLUNAS)
      .gte(coluna, inicioEmBrasilia(inicio)).lt(coluna, inicioEmBrasilia(fim)).order(coluna).order('chave').range(de, de + POR_PAGINA - 1)
    if (error) return { linhas, erro: error, cortado: false }
    const pagina = (data ?? []) as unknown as OportunidadeCalendario[]
    linhas.push(...pagina)
    if (pagina.length < POR_PAGINA) return { linhas, erro: null, cortado: false }
  }
  return { linhas, erro: null, cortado: true }
}

function Marca({ tipo }: { tipo: EventoCalendario['tipo'] }) {
  return <Square aria-hidden className="h-2.5 w-2.5 shrink-0" fill={TIPOS_EVENTO[tipo].cor} stroke="none" />
}

function rotuloSituacao(e: EventoCalendario) {
  if (e.tipo === 'tarefa') return null
  if (e.tipo === 'sessao' || e.tipo === 'entrega') return STATUS[e.situacao as StatusLicitacao]?.rotulo ?? e.situacao
  return e.situacao
}

/** Evento compacto (mês e semana). */
function Item({ e, linhas = 1 }: { e: EventoCalendario; linhas?: 1 | 2 }) {
  return <Link href={e.href} title={`${TIPOS_EVENTO[e.tipo].rotulo}${e.hora ? ` às ${e.hora}` : ''}: ${e.titulo}${e.orgao ? ` · ${e.orgao}` : ''}`}
    className="block rounded px-1 py-0.5 text-[11px] leading-tight hover:bg-zinc-800">
    <span className="flex items-center gap-1 text-zinc-400"><Marca tipo={e.tipo} />{e.hora && <span className="tabular-nums">{e.hora}</span>}{TIPOS_EVENTO[e.tipo].curto}</span>
    <span className={`text-zinc-200 ${linhas === 2 ? 'line-clamp-2' : 'block truncate'}`}>{e.titulo}</span>
  </Link>
}

function Mes({ dias, data, hoje, porDia, filtro }: { dias: string[]; data: string; hoje: string; porDia: Map<string, EventoCalendario[]>; filtro: FiltroLicitacoes }) {
  const mes = data.slice(0, 7)
  return <div className="overflow-x-auto">
    <div className="grid min-w-[52rem] grid-cols-7 gap-px overflow-hidden rounded-xl border border-zinc-800 bg-zinc-800">
      {ROTULOS_SEMANA.map(d => <div key={d} className="bg-zinc-900 px-2 py-1.5 text-center text-xs font-medium uppercase tracking-wider text-zinc-500">{d}</div>)}
      {dias.map(d => {
        const eventos = porDia.get(d) ?? []
        const fora = d.slice(0, 7) !== mes
        // Até 3 eventos: todos com título. Mais que isso: compromissos de Minhas licitações com título e o resto em contagem.
        const meus = eventos.filter(e => e.tipo === 'sessao' || e.tipo === 'entrega' || e.tipo === 'tarefa')
        const listados = eventos.length <= 3 ? eventos : meus.slice(0, 2)
        const resto = eventos.filter(e => !listados.includes(e))
        return <div key={d} className={`min-h-28 p-1.5 ${fora ? 'bg-zinc-950' : 'bg-zinc-900'}`}>
          <Link href={linkCalendario(filtro, { vista: 'dia', data: d })} aria-label={`Abrir o dia ${d.split('-').reverse().join('/')}`}
            className={`mb-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs tabular-nums hover:bg-zinc-700 ${d === hoje ? 'bg-[#FF5A1F] font-semibold text-white' : fora ? 'text-zinc-600' : 'text-zinc-300'}`}>
            {Number(d.slice(8))}</Link>
          <div className="space-y-0.5">
            {listados.map((e, i) => <Item key={i} e={e} />)}
            {contarTipos(resto).map(({ tipo, quantidade }) => <Link key={tipo} href={linkCalendario(filtro, { vista: 'dia', data: d })}
              className="flex items-center gap-1 rounded px-1 py-0.5 text-[11px] text-zinc-300 hover:bg-zinc-800">
              <Marca tipo={tipo} /><span className="tabular-nums">{quantidade}</span> {quantidade === 1 ? TIPOS_EVENTO[tipo].curto.toLowerCase() : TIPOS_EVENTO[tipo].plural}
            </Link>)}
          </div>
        </div>
      })}
    </div>
  </div>
}

function Semana({ dias, hoje, porDia, filtro }: { dias: string[]; hoje: string; porDia: Map<string, EventoCalendario[]>; filtro: FiltroLicitacoes }) {
  const LIMITE = 12
  return <div className="overflow-x-auto">
    <div className="grid min-w-[60rem] grid-cols-7 gap-px overflow-hidden rounded-xl border border-zinc-800 bg-zinc-800">
      {dias.map((d, i) => {
        const eventos = porDia.get(d) ?? []
        return <div key={d} className="min-h-72 bg-zinc-900 p-1.5">
          <Link href={linkCalendario(filtro, { vista: 'dia', data: d })} className="mb-1.5 flex items-baseline justify-between rounded px-1 py-0.5 hover:bg-zinc-800">
            <span className="text-xs uppercase tracking-wider text-zinc-500">{ROTULOS_SEMANA[i]}</span>
            <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs tabular-nums ${d === hoje ? 'bg-[#FF5A1F] font-semibold text-white' : 'text-zinc-300'}`}>{Number(d.slice(8))}</span>
          </Link>
          <div className="space-y-1">
            {eventos.slice(0, LIMITE).map((e, j) => <Item key={j} e={e} linhas={2} />)}
            {eventos.length > LIMITE && <Link href={linkCalendario(filtro, { vista: 'dia', data: d })} className="block px-1 text-[11px] text-zinc-400 hover:text-zinc-200">
              mais {eventos.length - LIMITE} →</Link>}
            {!eventos.length && <p className="px-1 text-[11px] text-zinc-600">Nada</p>}
          </div>
        </div>
      })}
    </div>
  </div>
}

function Dia({ eventos }: { eventos: EventoCalendario[] }) {
  if (!eventos.length) return <p className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-sm text-zinc-400">Nenhum prazo neste dia com estes filtros.</p>
  return <div className="space-y-4">{contarTipos(eventos).map(({ tipo }) => {
    const doTipo = eventos.filter(e => e.tipo === tipo)
    return <section key={tipo} aria-labelledby={`tipo-${tipo}`} className="rounded-xl border border-zinc-800 bg-zinc-900">
      <h2 id={`tipo-${tipo}`} className="flex items-center gap-2 border-b border-zinc-800 px-4 py-2.5 text-sm font-semibold">
        <Marca tipo={tipo} />{TIPOS_EVENTO[tipo].rotulo}<span className="font-normal text-zinc-500">· {doTipo.length}</span></h2>
      <ul className="divide-y divide-zinc-800">{doTipo.map((e, i) => <li key={i} className="flex gap-4 px-4 py-3">
        <span className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-zinc-300">{e.hora ?? '—'}</span>
        <div className="min-w-0 flex-1">
          <Link href={e.href} className="line-clamp-2 text-sm text-zinc-100 hover:underline">{e.titulo}</Link>
          <p className="mt-0.5 text-xs text-zinc-400">{[e.orgao, e.detalhe].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="shrink-0 text-right text-xs">
          {e.valor !== null && <p className="tabular-nums text-zinc-200">{reaisCurto(e.valor)}</p>}
          {rotuloSituacao(e) && <p className="text-zinc-500">{rotuloSituacao(e)}</p>}
        </div>
      </li>)}</ul>
    </section>
  })}</div>
}

export default async function CalendarioLicitacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  if (!Object.keys(params).length) redirect(linkCalendario(FILTRO_PADRAO))
  const hoje = hojeBrasilia(new Date())
  const filtro = lerFiltro(params)
  const { vista, data } = lerCalendario(params, hoje)
  const { dias, inicio, fim } = intervalo(vista, data)

  const db = await createSupabaseServer()
  const [prazos, aberturas, minhas, tarefas, equipe, meuId] = await Promise.all([
    lerPorData(db, filtro, 'encerramento_em', inicio, fim),
    lerPorData(db, filtro, 'abertura_em', inicio, fim),
    db.from('licitacoes').select('id,titulo,orgao,status,data_entrega,data_disputa,hora_disputa')
      .or(`and(data_disputa.gte.${inicio},data_disputa.lt.${fim}),and(data_entrega.gte.${inicio},data_entrega.lt.${fim})`),
    db.from('licitacao_tarefas').select('id,titulo,vence_em,responsavel,licitacao_id,licitacoes(titulo)')
      .is('concluida_em', null).gte('vence_em', inicio).lt('vence_em', fim).limit(2000),
    db.rpc('licitacao_equipe'),
    // 2.088 · Sem segurar a trava: as outras leituras não esperam a volta do servidor de login.
    usuarioDoServidor(db),
  ])
  for (const [nome, r] of [['prazos', prazos.erro], ['aberturas', aberturas.erro], ['Minhas licitações', minhas.error]] as const)
    if (r) console.error(`Falha no calendário (${nome})`, r)
  const erro = prazos.erro || aberturas.erro
  // 2.087 · As datas de Minhas licitações e as tarefas também são ditas quando não carregam.
  const falhas = falhasDaTela('o Calendário', [['as datas de Minhas licitações', minhas], ['as tarefas', tarefas, true], ['os nomes da equipe', equipe, true]])
  const unicas = new Map([...prazos.linhas, ...aberturas.linhas].map(o => [o.chave, o]))
  // Sem a 0054 a tabela não existe: o calendário segue sem tarefas.
  const nomes = new Map(((equipe.error ? [] : equipe.data ?? []) as { usuario: string; nome: string }[]).map(m => [m.usuario, m.nome]))
  type LinhaTarefa = { id: number; titulo: string; vence_em: string; responsavel: string | null; licitacao_id: string; licitacoes: { titulo: string } | { titulo: string }[] | null }
  const listaTarefas: TarefaCalendario[] = ((tarefas.error ? [] : tarefas.data ?? []) as unknown as LinhaTarefa[]).map(t => ({
    id: t.id, titulo: t.titulo, vence_em: t.vence_em, licitacao_id: String(t.licitacao_id),
    licitacao: (Array.isArray(t.licitacoes) ? t.licitacoes[0]?.titulo : t.licitacoes?.titulo) ?? '',
    responsavel: t.responsavel ? nomeResponsavel(t.responsavel, nomes, meuId) : null,
  }))
  const porDia = montarEventos([...unicas.values()], (minhas.data ?? []) as LicitacaoCalendario[], inicio, fim, listaTarefas)
  const doPeriodo = [...porDia.entries()].filter(([d]) => vista !== 'mes' || d.slice(0, 7) === data.slice(0, 7)).flatMap(([, e]) => e)
  const ativos = descreverFiltro(filtro)
  const ehPadrao = JSON.stringify(filtroParaBanco(filtro)) === JSON.stringify(filtroParaBanco(FILTRO_PADRAO))

  const botao = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors'
  const ativo = 'border-zinc-500 bg-zinc-800 text-zinc-100'
  const inativo = 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
  const manter = { vista, data }

  return <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Calendário de prazos</h1>
        <p className="mt-1 text-sm text-zinc-400">Prazos das oportunidades com os filtros de Oportunidades, e os compromissos e tarefas de Minhas licitações.
          {' '}<Link className="text-blue-300 hover:underline" href={linkOportunidades(filtro)}>Ver em lista e ajustar os filtros →</Link></p>
      </div>
      <nav aria-label="Atalhos" className="flex flex-wrap gap-2">
        <Link className={`${botao} ${ehPadrao ? ativo : inativo}`} href={linkCalendario(FILTRO_PADRAO, manter)}>Engenharia</Link>
        <Link className={`${botao} ${filtro.favoritos && Object.keys(filtroParaBanco(filtro)).length === 1 ? ativo : inativo}`}
          href={linkCalendario({ favoritos: true }, manter)}>Minhas favoritas</Link>
        <Link className={`${botao} ${!ativos.length ? ativo : inativo}`} href={linkCalendario({}, manter)}>Tudo</Link>
      </nav>
    </header>

    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Link aria-label="Período anterior" href={linkCalendario(filtro, { vista, data: navegar(vista, data, -1) })} className="rounded-lg border border-zinc-800 p-1.5 text-zinc-300 hover:bg-zinc-800"><ChevronLeft className="h-4 w-4" /></Link>
        <Link href={linkCalendario(filtro, { vista, data: hoje })} className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800">Hoje</Link>
        <Link aria-label="Próximo período" href={linkCalendario(filtro, { vista, data: navegar(vista, data, 1) })} className="rounded-lg border border-zinc-800 p-1.5 text-zinc-300 hover:bg-zinc-800"><ChevronRight className="h-4 w-4" /></Link>
        <h2 className="ml-2 text-lg font-semibold first-letter:uppercase">{tituloPeriodo(vista, data)}</h2>
      </div>
      <div className="flex gap-2">{(Object.keys(VISTAS_CALENDARIO) as VistaCalendario[]).map(v =>
        <Link key={v} href={linkCalendario(filtro, { vista: v, data })} aria-current={v === vista || undefined} className={`${botao} ${v === vista ? ativo : inativo}`}>
          {v === 'mes' ? <CalendarDays className="h-3.5 w-3.5" /> : <CalendarRange className="h-3.5 w-3.5" />}{VISTAS_CALENDARIO[v]}</Link>)}</div>
    </div>

    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
      {(['prazo', 'abertura', 'sessao'] as const).map(t => <span key={t} className="flex items-center gap-1.5"><Marca tipo={t} />
        {t === 'sessao' ? 'Sessão, entrega ou tarefa (Minhas licitações)' : TIPOS_EVENTO[t].rotulo}</span>)}
      <span className="text-zinc-500">· {doPeriodo.length.toLocaleString('pt-BR')} {doPeriodo.length === 1 ? 'evento' : 'eventos'} no período</span>
      {ativos.length > 0 && <span className="text-zinc-500">· {ativos.map(a => a.startsWith('Objeto: ') && filtro.termos?.join('|') === TERMOS_ENGENHARIA.join('|') ? 'Objeto: termos de engenharia' : a).join(' · ')}</span>}
    </div>

    {erro && <p role="alert" className="rounded-lg border border-red-900 bg-red-950 p-4 text-sm text-red-200">Falha ao consultar os prazos das oportunidades.</p>}
    <AvisoLeitura partes={falhas} />
    {(prazos.cortado || aberturas.cortado) && <p className="rounded-lg border border-amber-900 bg-amber-950 p-3 text-sm text-amber-200">
      Mais de {MAXIMO.toLocaleString('pt-BR')} prazos no período; o calendário mostra os primeiros. Use a semana ou um filtro mais estreito.</p>}
    {filtro.abertas && vista !== 'dia' && <p className="text-xs text-zinc-500">Com &quot;Só prazo aberto&quot;, os prazos já encerrados não aparecem.</p>}

    {vista === 'mes' && <Mes dias={dias} data={data} hoje={hoje} porDia={porDia} filtro={filtro} />}
    {vista === 'semana' && <Semana dias={dias} hoje={hoje} porDia={porDia} filtro={filtro} />}
    {vista === 'dia' && <Dia eventos={porDia.get(data) ?? []} />}

    <p className="text-xs text-zinc-500">Horários de Brasília. No pregão eletrônico, a sessão pública costuma começar no fim do prazo de propostas; a data exata da sessão e da entrega vem do cadastro em Minhas licitações.
      Visita técnica, esclarecimentos e impugnações não são informados pelas fontes e entram com a leitura dos editais (Fase 3).</p>
  </div>
}
