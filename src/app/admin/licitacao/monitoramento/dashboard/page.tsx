import Link from 'next/link'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { AvisoColetas, COLUNAS_SITUACAO, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { PainelAlteracoes, type EventoLicitacao } from '@/components/licitacoes/EventosLicitacao'
import {
  ALTERACOES, descreverFiltro, filtroParaBanco, lerFiltro, linkComFiltro, type FiltroLicitacoes, type TipoAlteracao,
} from '@/lib/licitacaoFiltros'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'
import { GraficosIndicadores, type GraficosLicitacoes } from '@/components/licitacoes/GraficosIndicadores'
import { HistoricoObservacoes } from '@/components/licitacoes/HistoricoObservacoes'
import type { HistoricoObservacoes as Historico } from '@/lib/licitacaoObservacoes'
import { ESCALAS, type Escala, type LinhaRelatorioBanco } from '@/lib/licitacaoRelatorios'
import { lerEscala, linkEscala, montarPeriodos, type PeriodosIndicadores } from '@/lib/licitacaoPeriodos'
import { linkRelatorio } from '@/lib/licitacaoRelatorios'
import { filtroDoTrecho, montarComparacao, serieEvolucao, totalDaLeitura, trechosComparacao } from '@/lib/licitacaoEvolucao'
import { EvolucaoValor } from '@/components/licitacoes/EvolucaoValor'

const grupos = [
  ['fonte','Registros por fonte'],
  ['mes','Publicações por mês'],
  ['localidade','Localidades com mais registros'],
  ['modalidade','Modalidades com mais registros'],
] as const
interface Indicador { dimensao: string; rotulo: string; quantidade: number }

// Cada barra abre Oportunidades com o filtro atual mais o recorte da barra (2.006, 2.037).
// Fontes exigem todas as indicadas, então a fonte da barra soma-se às já filtradas.
function recorte(filtro: FiltroLicitacoes, dimensao: typeof grupos[number][0], rotulo: string): Partial<FiltroLicitacoes> {
  return dimensao === 'fonte' ? { fontes: [...new Set([...(filtro.fontes ?? []), rotulo])] } : { [dimensao]: rotulo }
}

export default async function DashboardLicitacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const filtro = lerFiltro(sp)
  const escala = lerEscala(sp.escala)
  const ativos = descreverFiltro(filtro)
  const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  // 2.022: o período atual até hoje e o mesmo trecho do anterior e de um ano antes (um total cada).
  const trechos = trechosComparacao(escala, hoje)
  const db = await createSupabaseServer()
  const totalDoTrecho = async (f: FiltroLicitacoes | null) => {
    if (!f) return null
    const r = await db.rpc('licitacao_relatorio', { p_filtro: filtroParaBanco(f), p_agrupar: 'periodo', p_escala: 'ano' })
    if (r.error && r.error.code !== 'PGRST202') console.error('Falha no total do trecho comparado', r.error)
    return r.error ? null : totalDaLeitura(r.data as LinhaRelatorioBanco[])
  }
  const [{data,error}, situacao, eventos, graficos, observacoes, porPeriodo, ...totaisTrechos] = await Promise.all([
    db.rpc('indicadores_licitacoes', { p_filtro: filtroParaBanco(filtro) }),
    db.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO),
    // 1.039: alterações recentes dos certames que passam no mesmo filtro.
    db.rpc('licitacao_eventos_recentes', { p_filtro: filtroParaBanco(filtro), p_dias: 30, p_limite: 40 }),
    // 2.009, 2.017, 2.024, 2.026, 2.027 (migração 0045).
    db.rpc('licitacao_indicadores_graficos', { p_filtro: filtroParaBanco(filtro) }),
    // 2.030: vistas pela primeira vez por dia nos últimos 30 dias (migração 0058).
    db.rpc('licitacao_primeiras_observacoes', { p_filtro: filtroParaBanco(filtro), p_dias: 30 }),
    // 2.021: publicações por dia, semana, mês ou ano, pela função do relatório por período (migração 0074).
    db.rpc('licitacao_relatorio', { p_filtro: filtroParaBanco(filtro), p_agrupar: 'periodo', p_escala: escala }),
    ...trechos.map(t => totalDoTrecho(filtroDoTrecho(filtro, t))),
  ])
  if (porPeriodo.error && porPeriodo.error.code !== 'PGRST202') console.error('Falha nas publicações por período', porPeriodo.error)
  const periodos = porPeriodo.error ? null : montarPeriodos((porPeriodo.data ?? []) as LinhaRelatorioBanco[], filtro, escala)
  const evolucao = porPeriodo.error ? null : serieEvolucao((porPeriodo.data ?? []) as LinhaRelatorioBanco[], filtro, escala, hoje)
  if (observacoes.error && observacoes.error.code !== 'PGRST202') console.error('Falha no histórico de primeira observação', observacoes.error)
  if (graficos.error) console.error('Falha nos gráficos de Indicadores', graficos.error)
  const indicadores: Indicador[] = data ?? []
  const total = indicadores.find(i => i.dimensao === 'total')?.quantidade
  return <div className="p-4 sm:p-8">
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold">Indicadores das oportunidades</h1>
      {/* 2.101: os mesmos números em tabela, por período, cidade, órgão e categoria, com exportação. */}
      <p className="text-sm"><Link href={linkComFiltro('/admin/licitacao/monitoramento/relatorios', filtro)} className="text-blue-300 hover:underline">Relatórios{ativos.length ? ' com estes filtros' : ''} →</Link></p>
      {/* 1.034: aviso quando alguma fonte não está em dia; falha na consulta não bloqueia os indicadores. */}
      <AvisoColetas situacoes={(situacao.data ?? []) as unknown as SituacaoColeta[]} />
      {ativos.length > 0 && <p className="text-sm text-zinc-400">
        Filtros: {ativos.join(' · ')} · <Link href="/admin/licitacao/monitoramento/dashboard" className="text-blue-300 hover:underline">Limpar</Link>
      </p>}
      {graficos.error
        ? <p className="rounded-lg border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">Os gráficos de prazo, órgãos, valores e esfera não puderam ser lidos{graficos.error.code === 'PGRST202' ? ' (falta a migração 0045 no banco)' : ''}.</p>
        : <GraficosIndicadores g={graficos.data as GraficosLicitacoes} filtro={filtro} hoje={hoje} />}
      {observacoes.error
        ? <p className="rounded-lg border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">O histórico de oportunidades vistas por dia não pôde ser lido{observacoes.error.code === 'PGRST202' ? ' (falta a migração 0058 no banco)' : ''}.</p>
        : <HistoricoObservacoes historico={observacoes.data as Historico} linkSemana={linkOportunidades({ ...filtro, novasDias: 7 })} />}
      {/* 2.022: evolução do valor e comparação pelo mesmo trecho (precisa da 0074, como o 2.021). */}
      {evolucao && <EvolucaoValor serie={evolucao} linkEscala={e => linkEscala(filtro, e)} linkTabela={linkRelatorio(filtro, { agrupar: 'periodo', escala })}
        comparacao={montarComparacao(trechos, filtro, totaisTrechos)} />}
      {error ? <p role="alert">Falha ao consultar os indicadores.</p> : <>
        {graficos.error && <Link href={linkOportunidades(filtro)} className="block rounded-xl border border-zinc-700 bg-zinc-900 p-5 hover:border-blue-500">
          <span className="block text-sm text-zinc-300">Oportunidades{ativos.length ? ' com estes filtros' : ' no total'} · ver a lista →</span>
          <strong className="text-3xl">{total?.toLocaleString('pt-BR')}</strong>
        </Link>}
        {eventos.error ? <p className="text-sm text-zinc-400">Não foi possível ler as alterações recentes.</p>
          : <PainelAlteracoes eventos={(eventos.data ?? []) as EventoLicitacao[]} dias={30}
            linkTipo={tipo => linkOportunidades({ ...filtro, alteracoesDias: 30,
              alteracoes: tipo ? (Object.keys(ALTERACOES) as TipoAlteracao[]).filter(k => ALTERACOES[k] === tipo) : undefined })} />}
        <div className="grid gap-4 md:grid-cols-2">{grupos.map(([dimensao,titulo]) => {
          if (dimensao === 'mes' && periodos) return <CartaoPeriodos key="periodo" p={periodos} filtro={filtro} />
          const linhas = indicadores.filter(i => i.dimensao === dimensao)
            .sort((a,b) => dimensao === 'mes' ? b.rotulo.localeCompare(a.rotulo) : b.quantidade-a.quantidade || a.rotulo.localeCompare(b.rotulo))
          const maior = Math.max(1,...linhas.map(i=>i.quantidade))
          return <section key={dimensao} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="mb-3 font-semibold">{titulo}</h2>
            {!linhas.length && <p className="text-sm text-zinc-400">Sem dados disponíveis.</p>}
            {linhas.map(i=><Link key={i.rotulo} href={linkOportunidades({ ...filtro, ...recorte(filtro, dimensao, i.rotulo) })}
              className="block rounded px-1 py-2 text-sm hover:bg-zinc-800">
              <span className="flex justify-between gap-3"><span>{i.rotulo}</span><strong>{i.quantidade.toLocaleString('pt-BR')}</strong></span>
              <span className="mt-1 block h-1 rounded bg-zinc-800"><span className="block h-full rounded bg-blue-400" style={{width:`${100*i.quantidade/maior}%`}} /></span>
            </Link>)}
            {dimensao==='fonte' && <p className="mt-2 text-xs text-zinc-400">Um certame pode aparecer em mais de uma fonte.</p>}
            {dimensao==='mes' && <p className="mt-2 text-xs text-zinc-400">Dia, semana e ano aparecem {porPeriodo.error?.code === 'PGRST202' ? 'depois da migração 0074 no banco' : 'quando a leitura por período voltar a funcionar'}.</p>}
            {dimensao==='localidade' && <p className="mt-2 text-xs text-zinc-400">Unidade compradora ou ente informado pelo TCE-RJ. O local da obra depende de confirmação no edital.</p>}
          </section>
        })}</div>
      </>}
    </div>
  </div>
}

// 2.021 · Publicações por dia, semana, mês ou ano; cada linha abre Oportunidades com as datas de publicação dela.
function CartaoPeriodos({ p, filtro }: { p: PeriodosIndicadores; filtro: FiltroLicitacoes }) {
  return <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">{p.titulo}</h2>
      <nav aria-label="Escala do período" className="flex gap-1">
        {(Object.keys(ESCALAS) as Escala[]).map(e => <Link key={e} href={linkEscala(filtro, e)} scroll={false} aria-current={e === p.escala ? 'page' : undefined}
          className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${e === p.escala ? 'border-zinc-500 bg-zinc-800 text-zinc-100' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'}`}>{ESCALAS[e]}</Link>)}
      </nav>
    </div>
    {!p.linhas.length && <p className="text-sm text-zinc-400">Sem dados disponíveis.</p>}
    {p.linhas.map(l => <Link key={l.grupo} href={l.link ?? '#'} className="block rounded px-1 py-2 text-sm hover:bg-zinc-800">
      <span className="flex justify-between gap-3"><span>{l.rotulo}</span><strong>{l.quantidade.toLocaleString('pt-BR')}</strong></span>
      <span className="mt-1 block h-1 rounded bg-zinc-800"><span className="block h-full rounded bg-blue-400" style={{ width: `${100 * l.quantidade / p.maior}%` }} /></span>
    </Link>)}
    {p.linhas.length > 0 && <p className="mt-2 text-xs text-zinc-400">
      {p.legenda}, pela data de publicação em Brasília{p.semData ? `; ${p.semData.toLocaleString('pt-BR')} sem data de publicação` : ''}.{' '}
      <Link href={p.linkTodos} className="text-blue-300 hover:underline">{p.maisAntigos ? 'Ver todos' : 'Ver em tabela'} em Relatórios →</Link>
    </p>}
  </section>
}
