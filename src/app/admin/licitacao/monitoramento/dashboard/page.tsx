import Link from 'next/link'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { AvisoColetas, COLUNAS_SITUACAO, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { PainelAlteracoes, type EventoLicitacao } from '@/components/licitacoes/EventosLicitacao'
import {
  ALTERACOES, descreverFiltro, filtroParaBanco, lerFiltro, type FiltroLicitacoes, type TipoAlteracao,
} from '@/lib/licitacaoFiltros'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'
import { GraficosIndicadores, type GraficosLicitacoes } from '@/components/licitacoes/GraficosIndicadores'
import { HistoricoObservacoes } from '@/components/licitacoes/HistoricoObservacoes'
import type { HistoricoObservacoes as Historico } from '@/lib/licitacaoObservacoes'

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
  const filtro = lerFiltro(await searchParams)
  const ativos = descreverFiltro(filtro)
  const db = await createSupabaseServer()
  const [{data,error}, situacao, eventos, graficos, observacoes] = await Promise.all([
    db.rpc('indicadores_licitacoes', { p_filtro: filtroParaBanco(filtro) }),
    db.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO),
    // 1.039: alterações recentes dos certames que passam no mesmo filtro.
    db.rpc('licitacao_eventos_recentes', { p_filtro: filtroParaBanco(filtro), p_dias: 30, p_limite: 40 }),
    // 2.009, 2.017, 2.024, 2.026, 2.027 (migração 0045).
    db.rpc('licitacao_indicadores_graficos', { p_filtro: filtroParaBanco(filtro) }),
    // 2.030: vistas pela primeira vez por dia nos últimos 30 dias (migração 0058).
    db.rpc('licitacao_primeiras_observacoes', { p_filtro: filtroParaBanco(filtro), p_dias: 30 }),
  ])
  if (observacoes.error && observacoes.error.code !== 'PGRST202') console.error('Falha no histórico de primeira observação', observacoes.error)
  if (graficos.error) console.error('Falha nos gráficos de Indicadores', graficos.error)
  const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const indicadores: Indicador[] = data ?? []
  const total = indicadores.find(i => i.dimensao === 'total')?.quantidade
  return <div className="p-4 sm:p-8">
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold">Indicadores das oportunidades</h1>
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
            {dimensao==='localidade' && <p className="mt-2 text-xs text-zinc-400">Unidade compradora ou ente informado pelo TCE-RJ. O local da obra depende de confirmação no edital.</p>}
          </section>
        })}</div>
      </>}
    </div>
  </div>
}
