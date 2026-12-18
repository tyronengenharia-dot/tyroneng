// 2.022 · Cartão de Indicadores: evolução do valor estimado por período e comparação do período atual
// até hoje com o mesmo trecho do anterior e de um ano antes. Sem estado: renderiza no servidor; a dica de
// cada coluna aparece ao passar o mouse ou ao focar pelo teclado, e a tabela fica para leitor de tela.
import Link from 'next/link'
import { reaisCurtos } from '@/components/licitacoes/GraficosIndicadores'
import { ESCALAS, type Escala } from '@/lib/licitacaoRelatorios'
import { formatarVariacao, type ComparacaoTrecho, type SerieEvolucao } from '@/lib/licitacaoEvolucao'

const ALTURA = 160
const BARRA = '#338ced'
const PARCIAL = `repeating-linear-gradient(135deg, ${BARRA} 0 3px, transparent 3px 6px)`
const n = (v: number) => v.toLocaleString('pt-BR')
const oportunidades = (q: number) => `${n(q)} ${q === 1 ? 'oportunidade' : 'oportunidades'}`
const NOME: Record<Escala, [string, string, string]> = {
  dia: ['dia', 'o dia', 'último dia completo'], semana: ['semana', 'a semana', 'última semana completa'],
  mes: ['mês', 'o mês', 'último mês completo'], ano: ['ano', 'o ano', 'último ano completo'],
}

export function EvolucaoValor({ serie: s, comparacao, linkEscala, linkTabela }: {
  serie: SerieEvolucao; comparacao: ComparacaoTrecho[]; linkEscala: (e: Escala) => string; linkTabela: string
}) {
  const [nome, oNome, ultimo] = NOME[s.escala]
  const passo = s.colunas.length > 16 ? Math.ceil(s.colunas.length / 8) : 1
  const u = s.ultimoCompleto, antesDoUltimo = u ? s.colunas[s.colunas.indexOf(u) - 1] : undefined
  const semValor = s.colunas.reduce((t, c) => t + c.semValor, 0)
  const parcial = s.colunas.at(-1)?.parcial

  return <section aria-labelledby="evolucao-valor" className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="evolucao-valor" className="font-semibold">Evolução do valor estimado</h2>
      <nav aria-label="Escala da evolução" className="flex gap-1">
        {(Object.keys(ESCALAS) as Escala[]).map(e => <Link key={e} href={linkEscala(e)} scroll={false} aria-current={e === s.escala ? 'page' : undefined}
          className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${e === s.escala ? 'border-zinc-500 bg-zinc-800 text-zinc-100' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'}`}>{ESCALAS[e]}</Link>)}
      </nav>
    </div>
    <p className="mt-1 text-xs text-zinc-400">
      Soma do valor estimado das oportunidades publicadas em cada {nome}, pela data de publicação em Brasília, com os filtros acima.
      {u && <> <strong className="font-medium text-zinc-200">{u.rotulo}</strong>{` (${ultimo})`}: {reaisCurtos(u.valor)} em {oportunidades(u.quantidade)}{antesDoUltimo ? `, ${formatarVariacao(u.variacao)} sobre ${antesDoUltimo.rotulo}` : ''}.</>}
    </p>

    {/* Comparação justa: mesmo número de dias desde o início de cada período. */}
    <dl className="mt-3 grid gap-2 sm:grid-cols-3">
      {comparacao.map(c => {
        const corpo = <>
          <dt className="text-xs text-zinc-400">{c.titulo}<span className="block text-zinc-500">{c.nome}</span></dt>
          {c.total ? <>
            <dd className="mt-1 text-lg font-semibold tabular-nums text-zinc-50">{reaisCurtos(c.total.valor)}</dd>
            <dd className="text-xs text-zinc-400">{oportunidades(c.total.quantidade)}{c.total.semValor ? ` · ${n(c.total.semValor)} sem valor` : ''}</dd>
            {c.id !== 'atual' && <dd className="mt-1 text-xs text-zinc-300">{comparacao[0].titulo}: <strong className="tabular-nums">{formatarVariacao(c.variacaoValor)}</strong> no valor, <strong className="tabular-nums">{formatarVariacao(c.variacaoQuantidade)}</strong> em quantidade</dd>}
          </> : <dd className="mt-1 text-sm text-zinc-500">Fora do filtro de publicação.</dd>}
        </>
        return <div key={c.id} className="rounded-lg bg-zinc-950/60">
          {c.link ? <Link href={c.link} className="block h-full rounded-lg p-3 hover:bg-zinc-800/70">{corpo}</Link> : <div className="p-3">{corpo}</div>}
        </div>
      })}
    </dl>
    <p className="mt-2 text-xs text-zinc-500">Mesmo número de dias desde o início de cada período. A comparação só vale se as fontes já eram coletadas nos dois trechos: antes de uma coleta começar ou ser ampliada, o período parece menor do que foi.</p>

    {s.vazia ? <p className="mt-4 text-sm text-zinc-400">Nenhuma oportunidade publicada nesses períodos com os filtros acima.</p> : <>
    <div className="relative mt-7 [contain:inline-size]">
      <span aria-hidden className="absolute inset-x-0 top-0 border-t border-dashed border-zinc-800" />
      <span aria-hidden className="absolute left-0 top-0 -translate-y-full pb-0.5 text-[10px] text-zinc-500">{reaisCurtos(s.topo)}</span>
      <div className="flex items-end gap-0.5 border-b border-zinc-700 pt-4" style={{ height: ALTURA + 16 }}>
        {s.colunas.map((c, i) => {
          const cortada = c.inicio === s.cortada
          const altura = c.valor ? Math.max(2, Math.min(ALTURA, ALTURA * c.valor / s.topo)) : 0
          const dica = `${c.rotulo}${c.parcial ? ' (em andamento)' : ''}: ${reaisCurtos(c.valor)} em ${oportunidades(c.quantidade)}${c.semValor ? `, ${n(c.semValor)} sem valor` : ''}${i ? ` · ${formatarVariacao(c.variacao)} sobre o anterior` : ''}`
          const coluna = <>
            {cortada && <span className="mb-0.5 whitespace-nowrap text-[10px] leading-none tabular-nums text-zinc-300">{reaisCurtos(c.valor)}</span>}
            <span className="relative block w-full max-w-6 rounded-t" style={{ height: altura, background: c.parcial ? PARCIAL : BARRA, boxShadow: c.parcial ? `inset 0 0 0 1px ${BARRA}` : undefined }}>
              {cortada && <span className="absolute inset-x-0 top-3 h-1 -skew-y-12 bg-zinc-900" />}
            </span>
            <span role="tooltip" className={`pointer-events-none absolute bottom-full z-20 mb-1 hidden w-52 rounded-md border border-zinc-700 bg-zinc-950 p-2 text-left text-xs text-zinc-200 shadow-lg group-hover:block group-focus-visible:block ${i < s.colunas.length / 2 ? 'left-0' : 'right-0'}`}>{dica}</span>
          </>
          const classe = 'group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t outline-none hover:bg-zinc-800/60 focus-visible:bg-zinc-800/60 focus-visible:ring-1 focus-visible:ring-zinc-500'
          return c.link
            ? <Link key={c.inicio} href={c.link} aria-label={dica + ' · abrir em Oportunidades'} className={classe}>{coluna}</Link>
            : <span key={c.inicio} aria-label={dica} className={classe}>{coluna}</span>
        })}
      </div>
      <div aria-hidden className="mt-1 flex gap-0.5 text-[10px] text-zinc-500">
        {s.colunas.map((c, i) => <span key={c.inicio} className="min-w-0 flex-1 text-center">{(s.colunas.length - 1 - i) % passo === 0 ? c.eixo : ''}</span>)}
      </div>
    </div>
    <div className="sr-only"><table>
      <caption>Valor estimado por {nome}</caption>
      <thead><tr><th scope="col">Período</th><th scope="col">Valor estimado</th><th scope="col">Oportunidades</th><th scope="col">Sem valor</th><th scope="col">Variação sobre o anterior</th></tr></thead>
      <tbody>{s.colunas.map(c => <tr key={c.inicio}><th scope="row">{c.rotulo}{c.parcial ? ' (em andamento)' : ''}</th><td>{reaisCurtos(c.valor)}</td><td>{c.quantidade}</td><td>{c.semValor}</td><td>{formatarVariacao(c.variacao)}</td></tr>)}</tbody>
    </table></div>
    <p className="mt-2 text-xs text-zinc-500">
      {parcial && `A última coluna (listrada) é ${oNome} em andamento. `}
      {s.cortada && 'A coluna mais alta está cortada (faixa inclinada) para não achatar as outras; o valor exato aparece em cima. '}
      {semValor ? `${n(semValor)} ${semValor === 1 ? 'oportunidade' : 'oportunidades'} sem valor informado ficam fora da soma. ` : ''}
      Um único edital grande pode mudar muito o valor de um período.{' '}
      <Link href={linkTabela} className="text-blue-300 hover:underline">Ver em tabela em Relatórios →</Link>
    </p>
    </>}
  </section>
}
