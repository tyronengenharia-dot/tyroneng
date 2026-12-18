// 2.030 · Cartão de Indicadores: oportunidades vistas pela primeira vez por dia (0058), empilhando as
// publicadas na semana, as publicadas antes e as sem data. Sem estado: renderiza no servidor.
import Link from 'next/link'
import {
  PARTES_OBSERVACAO, diaCurto, dicaDia, resumirObservacoes, totalDia, type HistoricoObservacoes as Historico,
} from '@/lib/licitacaoObservacoes'

const ALTURA = 140
const n = (v: number) => v.toLocaleString('pt-BR')

export function HistoricoObservacoes({ historico: h, linkSemana }: { historico: Historico; linkSemana: string }) {
  const r = resumirObservacoes(h)
  const partes = PARTES_OBSERVACAO.filter(p => p.id !== 'semData' || r.total.semData > 0)
  const passo = h.dias.length > 16 ? Math.ceil(h.dias.length / 8) : 1

  return <section aria-labelledby="observacoes" className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="observacoes" className="font-semibold">Vistas pela primeira vez, por dia</h2>
      <Link href={linkSemana} className="text-sm text-blue-300 hover:underline">Ver as dos últimos 7 dias →</Link>
    </div>
    <p className="mt-1 text-xs text-zinc-400">
      Quantas oportunidades a coleta encontrou em cada dia, com os filtros acima. Uma oportunidade publicada há semanas
      e só agora encontrada conta como &ldquo;publicada antes&rdquo;.</p>

    {!r.vistas ? <p className="mt-3 text-sm text-zinc-400">Nenhuma oportunidade vista pela primeira vez de {diaCurto(h.de)} a {diaCurto(h.ate)} com estes filtros.</p> : <>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <div className="rounded-lg bg-zinc-950/60 p-2"><dt className="text-xs text-zinc-400">Vistas no período</dt><dd className="text-lg font-semibold tabular-nums">{n(r.vistas)}</dd></div>
        <div className="rounded-lg bg-zinc-950/60 p-2"><dt className="text-xs text-zinc-400">Nos últimos 7 dias</dt><dd className="text-lg font-semibold tabular-nums">{n(r.vistasSemana)}</dd></div>
        <div className="rounded-lg bg-zinc-950/60 p-2"><dt className="text-xs text-zinc-400">Publicadas na semana (7 dias)</dt><dd className="text-lg font-semibold tabular-nums">{n(r.semana.recentes)}</dd></div>
        <div className="rounded-lg bg-zinc-950/60 p-2"><dt className="text-xs text-zinc-400">Publicadas antes (7 dias)</dt><dd className="text-lg font-semibold tabular-nums">{n(r.semana.antigas)}</dd></div>
      </dl>

      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300">
        {partes.map(p => <li key={p.id} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.cor }} aria-hidden />{p.rotulo}
          <strong className="tabular-nums text-white">{n(r.total[p.id])}</strong></li>)}
      </ul>

      <div aria-hidden className="mt-3 flex items-end gap-0.5 border-b border-zinc-700" style={{ height: ALTURA + 18 }}>
        {h.dias.map(d => {
          const total = totalDia(d)
          const corte = r.cortado && d.dia === h.inicio
          const altura = total ? Math.max(2, Math.min(ALTURA, ALTURA * total / r.escala)) : 0
          return <span key={d.dia} title={dicaDia(d, h.inicio)} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t hover:bg-zinc-800/60">
            {corte && <span className="mb-0.5 whitespace-nowrap text-[10px] leading-none tabular-nums text-zinc-300">{n(total)}</span>}
            <span className="relative flex w-full max-w-4 flex-col-reverse overflow-hidden rounded-t" style={{ height: altura }}>
              {corte && <span data-corte className="absolute inset-x-0 top-3 z-10 h-1 -skew-y-12 bg-zinc-900" />}
              {partes.map(p => d[p.id] > 0 && <span key={p.id} className="block w-full shrink-0" style={{ height: `${100 * d[p.id] / total}%`, background: p.cor }} />)}
            </span>
          </span>
        })}
      </div>
      <div aria-hidden className="mt-1 flex gap-0.5 text-[10px] text-zinc-500">
        {h.dias.map((d, i) => <span key={d.dia} className="min-w-0 flex-1 text-center">{(h.dias.length - 1 - i) % passo === 0 ? diaCurto(d.dia) : ''}</span>)}
      </div>
      <div className="sr-only"><table>
        <caption>Oportunidades vistas pela primeira vez por dia</caption>
        <thead><tr><th scope="col">Dia</th>{partes.map(p => <th key={p.id} scope="col">{p.rotulo}</th>)}</tr></thead>
        <tbody>{h.dias.map(d => <tr key={d.dia}><th scope="row">{diaCurto(d.dia)}</th>{partes.map(p => <td key={p.id}>{d[p.id]}</td>)}</tr>)}</tbody>
      </table></div>
      <p className="mt-2 text-xs text-zinc-500">
        {r.comecaNaColeta ? `A coleta começou em ${diaCurto(h.inicio!)}: o primeiro dia traz tudo o que já estava publicado.` : `De ${diaCurto(h.de)} a ${diaCurto(h.ate)}.`}
        {r.cortado && ` A coluna de ${diaCurto(h.inicio!)} (início da coleta) está cortada (faixa inclinada) para não achatar as outras; o número exato aparece em cima.`}</p>
    </>}
  </section>
}
