import Link from 'next/link'
import { FileSpreadsheet } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { AbasRelatorios } from '@/components/licitacoes/AbasRelatorios'
import { ExportarPdf } from '@/components/licitacoes/ExportarPdf'
import { hojeBrasilia } from '@/lib/licitacaoPainel'
import { ROTA_RELATORIOS } from '@/lib/licitacaoRelatorios'
import {
  descreverPeriodo, formatarCelula, indicadoresResumo, lerPeriodo, linkDesempenho, montarDesempenho,
  type CustoDesempenho, type LicitacaoDesempenho, type MovimentacaoDesempenho, type Periodo, type TabelaRelatorio,
} from '@/lib/licitacaoDesempenho'

// 2.102 · Relatório de participação, vitórias, perdas e desempenho de Minhas licitações, por período de
// cadastro. Os números seguem as regras do Painel (funil 2.028, taxa de sucesso 2.020); exporta Excel e PDF.
export default async function DesempenhoLicitacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const hoje = hojeBrasilia(new Date())
  const periodo = lerPeriodo(sp.periodo, hoje)
  const db = await createSupabaseServer()
  const [lic, mov, cus] = await Promise.all([
    db.from('licitacoes').select('*').limit(20000),
    db.from('licitacao_movimentacoes').select('licitacao_id,de,para,motivo,em').order('em').limit(50000),
    db.from('licitacao_custos').select('licitacao_id,categoria,valor,devolvida_em').limit(50000),
  ])
  if (lic.error) console.error('Falha ao ler Minhas licitações', lic.error)
  if (mov.error) console.error('Falha ao ler o histórico de etapas', mov.error)
  if (cus.error) console.error('Falha ao ler os custos', cus.error)
  const d = lic.error ? null : montarDesempenho((lic.data ?? []) as LicitacaoDesempenho[], (mov.data ?? []) as MovimentacaoDesempenho[],
    (cus.data ?? []) as CustoDesempenho[], periodo)
  const anoAtual = Number(hoje.slice(0, 4))
  const opcoes: { id: Periodo; rotulo: string }[] = [
    { id: '12m', rotulo: 'Últimos 12 meses' }, { id: `${anoAtual}` as Periodo, rotulo: String(anoAtual) },
    { id: `${anoAtual - 1}` as Periodo, rotulo: String(anoAtual - 1) }, { id: 'tudo', rotulo: 'Desde o início' },
  ]
  const botao = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors'
  const ativo = 'border-zinc-500 bg-zinc-800 text-zinc-100'
  const inativo = 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
  const consulta = periodo.periodo === '12m' ? '' : `periodo=${periodo.periodo}`

  const tabela = (t: TabelaRelatorio) => {
    const total = t.linhas.at(-1)?.[0] === 'Total'
    const corpo = total ? t.linhas.slice(0, -1) : t.linhas
    const celula = (v: TabelaRelatorio['linhas'][number][number], i: number) => {
      const tipo = t.colunas[i].tipo, direita = tipo === 'numero' || tipo === 'moeda' || tipo === 'pct'
      return <td key={i} className={`px-3 py-2 ${direita ? 'text-right tabular-nums' : ''}`}>
        {v !== null && typeof v === 'object' ? <Link className="text-blue-300 hover:underline" href={v.url}>{v.texto}</Link> : formatarCelula(v, tipo)}</td>
    }
    return <section key={t.id} className="rounded-xl border border-zinc-800 bg-zinc-900">
      <h2 className="border-b border-zinc-800 px-4 py-3 font-semibold">{t.titulo}</h2>
      {!t.linhas.length ? <p className="p-4 text-sm text-zinc-400">{t.vazio}</p> : <div className="overflow-x-auto [contain:inline-size]">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-zinc-400"><tr className="border-b border-zinc-800">
            {t.colunas.map((c, i) => <th key={i} scope="col" className={`px-3 py-2 font-medium ${c.tipo === 'numero' || c.tipo === 'moeda' || c.tipo === 'pct' ? 'text-right' : ''}`}>{c.titulo}</th>)}
          </tr></thead>
          <tbody>{corpo.map((l, j) => <tr key={j} className="border-b border-zinc-800/60">{l.map(celula)}</tr>)}</tbody>
          {total && <tfoot><tr className="font-semibold">{t.linhas.at(-1)!.map(celula)}</tr></tfoot>}
        </table>
      </div>}
      {t.nota && <p className="px-4 py-2 text-xs text-zinc-400">{t.nota}</p>}
    </section>
  }

  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
    <header>
      <h1 className="text-2xl font-semibold">Relatórios</h1>
      <p className="mt-1 text-sm text-zinc-400">Participação, vitórias, perdas e desempenho de Minhas licitações.</p>
    </header>
    <AbasRelatorios atual="desempenho" oportunidades={ROTA_RELATORIOS} desempenho={linkDesempenho(periodo.periodo)} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Período" className="flex flex-wrap gap-2">
        {opcoes.map(o => <Link key={o.id} href={linkDesempenho(o.id)} aria-current={o.id === periodo.periodo ? 'page' : undefined}
          className={`${botao} ${o.id === periodo.periodo ? ativo : inativo}`}>{o.rotulo}</Link>)}
      </nav>
      {d && <div className="flex flex-wrap gap-2">
        <a className={`${botao} ${inativo}`} href={`/api/licitacoes/desempenho${consulta ? '?' + consulta : ''}`} download><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</a>
        <ExportarPdf tipo="desempenho" consulta={consulta} className={`${botao} ${inativo}`} titulo="Relatório de participação e resultados em PDF" />
      </div>}
    </div>
    <p className="text-sm text-zinc-400">{descreverPeriodo(periodo)}. Todas as contas usam as licitações cadastradas nesse período.</p>
    {!d ? <p role="alert" className="rounded-lg border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">Não foi possível ler Minhas licitações.</p> : <>
      {(mov.error || cus.error) && <p role="alert" className="rounded-lg border border-amber-900 bg-amber-950 p-3 text-sm text-amber-200">
        {mov.error ? 'O histórico de etapas não pôde ser lido: alcance no funil e motivos podem faltar. ' : ''}{cus.error ? 'Os custos não puderam ser lidos: custo de participação zerado.' : ''}</p>}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {indicadoresResumo(d.resumo).map(i => <div key={i.rotulo} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <dt className="text-xs text-zinc-400">{i.rotulo}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{i.valor}</dd>
          <dd className="mt-1 text-xs text-zinc-500">{i.explica}</dd>
        </div>)}
      </dl>
      {d.tabelas.map(tabela)}
    </>}
  </div>
}
