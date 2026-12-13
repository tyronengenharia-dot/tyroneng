import Link from 'next/link'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { AvisoColetas, COLUNAS_SITUACAO, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { PainelAlteracoes, type EventoLicitacao } from '@/components/licitacoes/EventosLicitacao'
import {
  descreverFiltro, filtroParaBanco, lerFiltro, linkComFiltro, type FiltroLicitacoes,
} from '@/lib/licitacaoFiltros'

const catalogo = '/admin/licitacao/monitoramento/catalogo'
const grupos = [
  ['fonte','Registros por fonte'],
  ['mes','Publicações por mês'],
  ['localidade','Localidades com mais registros'],
  ['modalidade','Modalidades com mais registros'],
] as const
interface Indicador { dimensao: string; rotulo: string; quantidade: number }

// Cada barra abre o catálogo com o filtro atual mais o recorte da barra (2.006).
// Fontes exigem todas as indicadas, então a fonte da barra soma-se às já filtradas.
function recorte(filtro: FiltroLicitacoes, dimensao: typeof grupos[number][0], rotulo: string): Partial<FiltroLicitacoes> {
  return dimensao === 'fonte' ? { fontes: [...new Set([...(filtro.fontes ?? []), rotulo])] } : { [dimensao]: rotulo }
}

export default async function DashboardLicitacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filtro = lerFiltro(await searchParams)
  const ativos = descreverFiltro(filtro)
  const db = await createSupabaseServer()
  const [{data,error}, situacao, eventos] = await Promise.all([
    db.rpc('indicadores_licitacoes', { p_filtro: filtroParaBanco(filtro) }),
    db.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO),
    // 1.039: alterações recentes dos certames que passam no mesmo filtro.
    db.rpc('licitacao_eventos_recentes', { p_filtro: filtroParaBanco(filtro), p_dias: 30, p_limite: 40 }),
  ])
  const indicadores: Indicador[] = data ?? []
  const total = indicadores.find(i => i.dimensao === 'total')?.quantidade
  return <main className="min-h-screen bg-black p-5 text-zinc-100 md:p-8">
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/admin/licitacao/monitoramento" className="text-sm text-blue-300 hover:underline">← Monitoramento</Link>
      <h1 className="text-2xl font-semibold">Dashboard de licitações</h1>
      {/* 1.034: aviso quando alguma fonte não está em dia; falha na consulta não bloqueia os indicadores. */}
      <AvisoColetas situacoes={(situacao.data ?? []) as unknown as SituacaoColeta[]} />
      {ativos.length > 0 && <p className="text-sm text-zinc-400">
        Filtros: {ativos.join(' · ')} · <Link href="/admin/licitacao/monitoramento/dashboard" className="text-blue-300 hover:underline">Limpar</Link>
      </p>}
      {error ? <p role="alert">Falha ao consultar os indicadores.</p> : <>
        <Link href={linkComFiltro(catalogo, filtro)} className="block rounded-xl border border-zinc-700 bg-zinc-900 p-5 hover:border-blue-500">
          <span className="block text-sm text-zinc-300">Registros no catálogo{ativos.length ? ' com estes filtros' : ''}</span>
          <strong className="text-3xl">{total?.toLocaleString('pt-BR')}</strong>
        </Link>
        {eventos.error ? <p className="text-sm text-zinc-400">Não foi possível ler as alterações recentes.</p>
          : <PainelAlteracoes eventos={(eventos.data ?? []) as EventoLicitacao[]} dias={30} />}
        <div className="grid gap-4 md:grid-cols-2">{grupos.map(([dimensao,titulo]) => {
          const linhas = indicadores.filter(i => i.dimensao === dimensao)
            .sort((a,b) => dimensao === 'mes' ? b.rotulo.localeCompare(a.rotulo) : b.quantidade-a.quantidade || a.rotulo.localeCompare(b.rotulo))
          const maior = Math.max(1,...linhas.map(i=>i.quantidade))
          return <section key={dimensao} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="mb-3 font-semibold">{titulo}</h2>
            {!linhas.length && <p className="text-sm text-zinc-400">Sem dados disponíveis.</p>}
            {linhas.map(i=><Link key={i.rotulo} href={linkComFiltro(catalogo, filtro, recorte(filtro, dimensao, i.rotulo))}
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
  </main>
}
