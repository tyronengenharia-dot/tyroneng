import Link from 'next/link'
import { Download, FileSpreadsheet } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { AvisoColetas, COLUNAS_SITUACAO, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { ExportarPdf } from '@/components/licitacoes/ExportarPdf'
import { AbasRelatorios } from '@/components/licitacoes/AbasRelatorios'
import { ROTA_DESEMPENHO } from '@/lib/licitacaoDesempenho'
import { descreverFiltro, filtroParaBanco, lerFiltro } from '@/lib/licitacaoFiltros'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'
import {
  AGRUPAMENTOS, ESCALAS, formatarMoeda, formatarParte, linkRelatorio, lerOpcoesRelatorio, montarRelatorio, notasRelatorio,
  paramsRelatorio, termosDoRelatorio, tituloRelatorio, type Agrupamento, type Escala, type LinhaRelatorio, type LinhaRelatorioBanco,
} from '@/lib/licitacaoRelatorios'

// 2.101 · Relatórios das oportunidades por período, cidade, órgão e categoria, com o mesmo filtro comum
// de Oportunidades e Indicadores (parâmetros da URL). Cada linha abre Oportunidades com o recorte dela;
// CSV, Excel e PDF exportam o mesmo relatório.
export default async function RelatoriosLicitacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const filtro = lerFiltro(sp)
  const opcoes = lerOpcoesRelatorio(sp)
  const ativos = descreverFiltro(filtro)
  const db = await createSupabaseServer()
  const [{ data, error }, situacao] = await Promise.all([
    db.rpc('licitacao_relatorio', {
      p_filtro: filtroParaBanco(filtro), p_agrupar: opcoes.agrupar, p_escala: opcoes.escala,
      p_termos: opcoes.agrupar === 'categoria' ? termosDoRelatorio(filtro) : null,
    }),
    db.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO),
  ])
  if (error) console.error('Falha no relatório de oportunidades', error)
  const r = error ? null : montarRelatorio((data ?? []) as LinhaRelatorioBanco[], filtro, opcoes)
  const consulta = paramsRelatorio(filtro, opcoes).toString()
  const maior = Math.max(1, ...(r?.linhas.map(l => l.quantidade) ?? []))

  const botao = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors'
  const ativo = 'border-zinc-500 bg-zinc-800 text-zinc-100'
  const inativo = 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
  const num = 'px-3 py-2 text-right tabular-nums'
  const celulas = (l: LinhaRelatorio) => <>
    <td className={num}>{l.quantidade.toLocaleString('pt-BR')}</td>
    <td className={num}>{l.abertas.toLocaleString('pt-BR')}</td>
    <td className={num}>{formatarMoeda(l.valor)}</td>
    <td className={num}>{l.media === null ? '—' : formatarMoeda(l.media)}</td>
    <td className={num}>{l.semValor.toLocaleString('pt-BR')}</td>
  </>

  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
    <header>
      <h1 className="text-2xl font-semibold">Relatórios</h1>
      <p className="mt-1 text-sm text-zinc-400">Quantidade e valor estimado das oportunidades por período, cidade, órgão e categoria, com os mesmos filtros de Oportunidades.</p>
    </header>
    <AbasRelatorios atual="oportunidades" oportunidades={linkRelatorio(filtro, opcoes)} desempenho={ROTA_DESEMPENHO} />
    <AvisoColetas situacoes={(situacao.data ?? []) as unknown as SituacaoColeta[]} />
    <p className="text-sm text-zinc-400">
      {ativos.length ? <>Filtros: {ativos.join(' · ')} · </> : 'Sem filtros: todas as oportunidades · '}
      <Link className="text-blue-300 hover:underline" href={linkOportunidades(filtro)}>Mudar os filtros em Oportunidades</Link>
      {ativos.length > 0 && <> · <Link className="text-blue-300 hover:underline" href={linkRelatorio({}, opcoes)}>Limpar</Link></>}
    </p>

    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Agrupar por" className="flex flex-wrap gap-2">
        {(Object.keys(AGRUPAMENTOS) as Agrupamento[]).map(a => <Link key={a} href={linkRelatorio(filtro, { ...opcoes, agrupar: a })}
          aria-current={a === opcoes.agrupar ? 'page' : undefined} className={`${botao} ${a === opcoes.agrupar ? ativo : inativo}`}>{AGRUPAMENTOS[a].rotulo}</Link>)}
        {opcoes.agrupar === 'periodo' && <span className="ml-2 flex flex-wrap items-center gap-1 text-xs text-zinc-500">por
          {(Object.keys(ESCALAS) as Escala[]).map(e => <Link key={e} href={linkRelatorio(filtro, { ...opcoes, escala: e })}
            aria-current={e === opcoes.escala ? 'true' : undefined} className={`${botao} ${e === opcoes.escala ? ativo : inativo}`}>{ESCALAS[e]}</Link>)}</span>}
      </nav>
      {r && r.total.quantidade > 0 && <div className="flex flex-wrap gap-2">
        <a className={`${botao} ${inativo}`} href={`/api/licitacoes/relatorio?${consulta ? consulta + '&' : ''}formato=csv`} download><Download className="h-3.5 w-3.5" /> CSV</a>
        <a className={`${botao} ${inativo}`} href={`/api/licitacoes/relatorio?${consulta ? consulta + '&' : ''}formato=xlsx`} download><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</a>
        <ExportarPdf tipo="relatorio" consulta={consulta} className={`${botao} ${inativo}`} titulo="Relatório em PDF com os filtros e as observações" />
      </div>}
    </div>

    {error ? <p role="alert" className="rounded-lg border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">
      O relatório não pôde ser lido{error.code === 'PGRST202' ? ' (falta a migração 0074 no banco)' : ''}.</p>
    : r && <section className="rounded-xl border border-zinc-800 bg-zinc-900">
      <h2 className="border-b border-zinc-800 px-4 py-3 font-semibold">{tituloRelatorio(opcoes)}
        <span className="ml-2 text-sm font-normal text-zinc-400">{r.total.quantidade.toLocaleString('pt-BR')} oportunidades · {formatarMoeda(r.total.valor)}</span></h2>
      {r.total.quantidade === 0 ? <p className="p-4 text-sm text-zinc-400">Nenhuma oportunidade com estes filtros.</p>
      : <div className="overflow-x-auto [contain:inline-size]">
        <table className="w-full text-sm">
          <caption className="sr-only">{tituloRelatorio(opcoes)}, com o total na última linha</caption>
          <thead className="text-left text-xs text-zinc-400">
            <tr className="border-b border-zinc-800">
              <th scope="col" className="px-3 py-2 font-medium">{AGRUPAMENTOS[opcoes.agrupar].coluna}</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Oportunidades</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Abertas</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Valor estimado</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Valor médio</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Sem valor</th>
              <th scope="col" className="w-40 px-3 py-2 font-medium">Parte do total</th>
            </tr>
          </thead>
          <tbody>
            {r.linhas.map(l => <tr key={l.grupo} className="border-b border-zinc-800/60 hover:bg-zinc-800/40">
              <th scope="row" className="px-3 py-2 text-left font-normal">
                {l.link ? <Link className="text-blue-300 hover:underline" href={l.link} title="Abrir estas oportunidades">{l.rotulo}</Link> : <span className="text-zinc-400">{l.rotulo}</span>}
              </th>
              {celulas(l)}
              <td className="px-3 py-2">
                <span className="flex items-center gap-2"><span className="h-1.5 flex-1 rounded bg-zinc-800">
                  <span className="block h-full rounded bg-blue-400" style={{ width: `${(100 * l.quantidade) / maior}%` }} /></span>
                  <span className="w-12 text-right text-xs tabular-nums text-zinc-400">{formatarParte(l.parte)}</span></span>
              </td>
            </tr>)}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className="px-3 py-2 text-left">{r.total.link ? <Link className="hover:underline" href={r.total.link}>Total</Link> : 'Total'}</th>
              {celulas(r.total)}
              <td className="px-3 py-2 text-right text-xs text-zinc-400">{r.linhas.length.toLocaleString('pt-BR')} {r.linhas.length === 1 ? 'linha' : 'linhas'}</td>
            </tr>
          </tfoot>
        </table>
      </div>}
    </section>}

    <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-400">
      {notasRelatorio(opcoes, filtro).map(n => <li key={n}>{n}</li>)}
    </ul>
  </div>
}
