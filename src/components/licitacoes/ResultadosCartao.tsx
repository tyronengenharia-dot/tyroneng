// 2.029 · Cartão "Vitórias e perdas" do Painel: colunas por mês (ganhas e perdidas lado a lado) e a
// sequência dos últimos resultados. Sem estado nem efeitos: renderiza no servidor.
import Link from 'next/link'
import { Trophy } from 'lucide-react'
import { CORES_RESULTADO, textoSequencia, type Resultado, type SerieResultados } from '@/lib/licitacaoResultados'

const MINHAS = '/admin/licitacao/minhas'
const ALTURA = 96 // px da área das colunas
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const reaisInteiros = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const dataCurta = (dia: string | null) => (dia ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}` : 'sem data')

/** custos (2.072, 0059): gasto para participar nos últimos 12 meses e garantias ainda a devolver; ausente sem a 0059. */
export function ResultadosCartao({ serie, className = '', custos }: { serie: SerieResultados; className?: string; custos?: { gasto: number; aDevolver: number } | null }) {
  const decididas = serie.ganhas + serie.perdidas
  const maior = Math.max(1, ...serie.meses.flatMap(m => [m.ganhas, m.perdidas]))
  const barra = (r: Resultado, n: number) => <span className="flex w-1/2 max-w-3 flex-col items-center justify-end">
    {n > 0 && <span className="mb-0.5 text-[10px] leading-none tabular-nums text-zinc-300">{n}</span>}
    <span className="block w-full rounded-t" style={{ height: n ? Math.max(4, ALTURA * n / maior) : 0, background: CORES_RESULTADO[r].cor }} />
  </span>

  return <section aria-labelledby="resultados" className={className}>
    <h2 id="resultados" className="mb-1 flex items-center gap-2 font-semibold"><Trophy className="h-4 w-4 text-[#00a888]" aria-hidden />Vitórias e perdas</h2>
    {!decididas ? <p className="text-sm text-zinc-400">Nenhuma licitação ganha ou perdida ainda. Ao marcar o resultado em Minhas licitações, a série aparece aqui por mês.</p> : <>
      <p className="mb-3 text-xs text-zinc-500">Por mês do resultado, nos últimos 12 meses. Descartadas não entram.</p>
      <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {(['ganhou', 'perdeu'] as const).map(r => <span key={r} className="inline-flex items-center gap-1.5 text-zinc-300">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CORES_RESULTADO[r].cor }} aria-hidden />
          {CORES_RESULTADO[r].plural} <strong className="tabular-nums text-white">{r === 'ganhou' ? serie.ganhas : serie.perdidas}</strong></span>)}
      </p>

      <div aria-hidden className="grid grid-cols-12 gap-1 border-b border-zinc-700">
        {serie.meses.map(m => <span key={m.mes} className="flex items-end justify-center gap-0.5 rounded-t hover:bg-zinc-800/60" style={{ height: ALTURA + 16 }}
          title={`${m.rotulo}: ${plural(m.ganhas, 'ganha', 'ganhas')}, ${plural(m.perdidas, 'perdida', 'perdidas')}${m.valorGanho ? ` · contratado R$ ${m.valorGanho.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}` : ''}`}>
          {barra('ganhou', m.ganhas)}{barra('perdeu', m.perdidas)}
        </span>)}
      </div>
      <div aria-hidden className="mt-1 grid grid-cols-12 gap-1 text-center text-[10px] text-zinc-500">
        {serie.meses.map((m, i) => <span key={m.mes}>{(serie.meses.length - 1 - i) % 2 === 0 ? m.rotulo : ''}</span>)}
      </div>
      <div className="sr-only"><table>
        <caption>Licitações ganhas e perdidas por mês do resultado</caption>
        <thead><tr><th scope="col">Mês</th><th scope="col">Ganhas</th><th scope="col">Perdidas</th></tr></thead>
        <tbody>{serie.meses.map(m => <tr key={m.mes}><th scope="row">{m.rotulo}</th><td>{m.ganhas}</td><td>{m.perdidas}</td></tr>)}</tbody>
      </table></div>
      {serie.foraDaJanela > 0 && <p className="mt-2 text-xs text-zinc-500">
        Fora do gráfico: {[serie.semData && `${serie.semData} sem data do resultado`, serie.foraDaJanela - serie.semData && `${serie.foraDaJanela - serie.semData} com mais de 12 meses`].filter(Boolean).join(' e ')}.</p>}

      <h3 className="mt-4 text-sm font-medium text-zinc-200">Últimos resultados</h3>
      <p className="mb-2 text-xs text-zinc-400">{textoSequencia(serie.sequencia)}
        {serie.maiorSequenciaVitorias > 1 && ` · maior série de vitórias: ${serie.maiorSequenciaVitorias}`}</p>
      <ol className="flex flex-wrap gap-1.5" aria-label="Do mais recente para o mais antigo">
        {serie.recentes.map(r => <li key={r.id}>
          <Link href={`${MINHAS}?id=${r.id}`} title={`${r.titulo} · ${CORES_RESULTADO[r.resultado].rotulo} · ${dataCurta(r.dia)}`}
            className="flex h-6 w-6 items-center justify-center rounded text-xs font-semibold text-zinc-950 hover:ring-2 hover:ring-white/60"
            style={{ background: CORES_RESULTADO[r.resultado].cor }}>
            <span aria-hidden>{r.resultado === 'ganhou' ? 'G' : 'P'}</span>
            <span className="sr-only">{r.titulo}: {CORES_RESULTADO[r.resultado].rotulo}, {dataCurta(r.dia)}</span>
          </Link>
        </li>)}
      </ol>
    </>}
    {custos && (custos.gasto > 0 || custos.aDevolver > 0) && <p className="mt-4 border-t border-zinc-800 pt-3 text-xs text-zinc-400">
      Custo de participação nos últimos 12 meses: <strong className="tabular-nums text-white">{reaisInteiros(custos.gasto)}</strong>
      {custos.aDevolver > 0 && <> · garantias a devolver: <strong className="tabular-nums text-zinc-200">{reaisInteiros(custos.aDevolver)}</strong></>}</p>}
  </section>
}
