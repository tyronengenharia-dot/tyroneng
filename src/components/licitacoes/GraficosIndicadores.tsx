// Gráficos de Indicadores (2.009, 2.017, 2.024, 2.026, 2.027), sem estado: o servidor monta tudo e cada
// barra ou célula abre Oportunidades com o filtro atual mais o recorte. Magnitude em um só tom de azul
// (rampa sequencial de referência, passos para fundo escuro); números sempre visíveis, sem depender da cor.
import Link from 'next/link'
import type { FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'

export interface GraficosLicitacoes {
  resumo: { total: number; valor: number; semValor: number; abertas: number; valorAbertas: number; abertasSemValor: number }
  situacaoPrazo: { situacaoId: number | null; situacao: string; faixa: number; quantidade: number }[]
  faixasPrazo: { ordem: number; rotulo: string; de: number; ate: number | null }[]
  orgaos: { orgao: string; cnpj: string | null; quantidade: number; valor: number }[]
  faixasValor: { ordem: number; rotulo: string; minimo: number | null; maximo: number | null; quantidade: number }[]
  esferas: { esfera: string | null; quantidade: number; valor: number }[]
}

const BARRA = '#338ced'
// Do quase zero (perto do fundo) ao maior; os dois mais claros recebem texto escuro.
const RAMPA = ['#0e3d7e', '#1757ac', '#2370cd', '#338ced', '#6aabf1', '#9dc8f7']
const ESFERA: Record<string, string> = { F: 'Federal', E: 'Estadual', M: 'Municipal', D: 'Distrital', N: 'Não se aplica' }
const cartao = 'rounded-xl border border-zinc-800 bg-zinc-900 p-5'

export function reaisCurtos(n: number) {
  if (n >= 1e9) return `R$ ${(n / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi`
  if (n >= 1e6) return `R$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (n >= 1e3) return `R$ ${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`
  return `R$ ${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}
const n = (v: number) => v.toLocaleString('pt-BR')

/** Data de Brasília deslocada em dias, AAAA-MM-DD (para prazoDe/prazoAte). */
function diaMais(hoje: string, dias: number) {
  const d = new Date(hoje + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

function Numero({ titulo, valor, detalhe, href }: { titulo: string; valor: string; detalhe: string; href: string }) {
  return <Link href={href} className={`${cartao} block transition-colors hover:border-zinc-600`}>
    <p className="text-xs uppercase tracking-wider text-zinc-500">{titulo}</p>
    <p className="mt-2 text-3xl font-semibold text-zinc-50">{valor}</p>
    <p className="mt-1 text-xs text-zinc-400">{detalhe}</p>
  </Link>
}

/** Barras horizontais de uma série: rótulo, barra e número visível; a linha inteira é o alvo do clique. */
function Barras({ linhas }: { linhas: { chave: string; rotulo: string; quantidade: number; extra?: string; href?: string }[] }) {
  const maior = Math.max(1, ...linhas.map(l => l.quantidade))
  return <ul className="space-y-1">{linhas.map(l => {
    const corpo = <>
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate text-zinc-200">{l.rotulo}</span>
        <span className="shrink-0 tabular-nums text-zinc-100">{n(l.quantidade)}{l.extra && <span className="ml-2 text-xs text-zinc-500">{l.extra}</span>}</span>
      </span>
      <span className="mt-1 block h-1.5 rounded-full bg-zinc-800">
        <span className="block h-full rounded-full" style={{ width: `${Math.max(l.quantidade ? 1.5 : 0, 100 * l.quantidade / maior)}%`, background: BARRA }} />
      </span>
    </>
    const titulo = `${l.rotulo}: ${n(l.quantidade)}${l.extra ? ` · ${l.extra}` : ''}`
    return <li key={l.chave}>{l.href
      ? <Link href={l.href} title={titulo + ' · abrir em Oportunidades'} className="block rounded-lg px-2 py-1.5 hover:bg-zinc-800/70">{corpo}</Link>
      : <div title={titulo} className="px-2 py-1.5">{corpo}</div>}</li>
  })}</ul>
}

export function GraficosIndicadores({ g, filtro, hoje }: { g: GraficosLicitacoes; filtro: FiltroLicitacoes; hoje: string }) {
  const r = g.resumo
  const abertas = { ...filtro, abertas: true }

  // 2.009 · mapa de calor: linhas por situação oficial, colunas por faixa de prazo.
  const situacoes = [...new Map(g.situacaoPrazo.map(s => [s.situacaoId, s.situacao])).entries()]
  const celula = (id: number | null, faixa: number) => g.situacaoPrazo.find(s => s.situacaoId === id && s.faixa === faixa)?.quantidade ?? 0
  const maiorCelula = Math.max(1, ...g.situacaoPrazo.map(s => s.quantidade))
  const passo = (q: number) => Math.min(RAMPA.length - 1, Math.floor(Math.log1p(q) / Math.log1p(maiorCelula) * (RAMPA.length - 1) + 0.0001))
  const recortePrazo = (f: GraficosLicitacoes['faixasPrazo'][number]) =>
    ({ prazoDe: diaMais(hoje, f.de), ...(f.ate === null ? {} : { prazoAte: diaMais(hoje, f.ate) }) })
  const totalFaixa = (faixa: number) => g.situacaoPrazo.filter(s => s.faixa === faixa).reduce((s, c) => s + c.quantidade, 0)

  return <div className="space-y-5">
    {/* 2.017 */}
    <section aria-label="Resumo" className="grid gap-4 md:grid-cols-2">
      <Numero titulo="Registros com estes filtros" valor={n(r.total)} href={linkOportunidades(filtro)}
        detalhe={`${reaisCurtos(r.valor)} em valor estimado${r.semValor ? ` · ${n(r.semValor)} sem valor informado` : ''}`} />
      <Numero titulo="Com prazo aberto" valor={n(r.abertas)} href={linkOportunidades(abertas)}
        detalhe={`${reaisCurtos(r.valorAbertas)} em valor estimado${r.abertasSemValor ? ` · ${n(r.abertasSemValor)} sem valor informado` : ''}`} />
    </section>

    <section aria-labelledby="situacao-prazo" className={cartao}>
      <h2 id="situacao-prazo" className="font-semibold">Abertas por situação oficial e prazo</h2>
      <p className="mb-4 text-xs text-zinc-400">Dias corridos até o fim do prazo de proposta, no calendário de Brasília. Quanto mais claro, mais registros. Clique para abrir a lista.</p>
      {!situacoes.length ? <p className="text-sm text-zinc-400">Nenhuma oportunidade com prazo aberto nestes filtros.</p> :
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-separate border-spacing-0.5 text-sm">
            <thead><tr>
              <th className="px-2 py-1 text-left text-xs font-medium text-zinc-500">Situação</th>
              {g.faixasPrazo.map(f => <th key={f.ordem} className="px-2 py-1 text-center text-xs font-medium text-zinc-500">{f.rotulo}</th>)}
            </tr></thead>
            <tbody>
              {situacoes.map(([id, nome]) => <tr key={String(id)}>
                <th scope="row" className="whitespace-nowrap px-2 py-1 text-left font-normal text-zinc-300">{nome}</th>
                {g.faixasPrazo.map(f => {
                  const q = celula(id, f.ordem)
                  const titulo = `${nome}, prazo ${f.rotulo.toLowerCase()}: ${n(q)}`
                  if (!q) return <td key={f.ordem} title={titulo} className="rounded bg-zinc-800/40 px-2 py-2 text-center text-xs text-zinc-600">0</td>
                  const p = passo(q)
                  const href = id === null ? undefined : linkOportunidades({ ...abertas, situacoes: [id], ...recortePrazo(f) }, { ordem: 'prazo' })
                  const conteudo = <span className={`block rounded px-2 py-2 text-center font-medium tabular-nums ${p >= 4 ? 'text-zinc-950' : 'text-white'}`}
                    style={{ background: RAMPA[p] }}>{n(q)}</span>
                  return <td key={f.ordem} title={titulo + (href ? ' · abrir em Oportunidades' : '')} className="p-0">
                    {href ? <Link href={href} className="block rounded outline-offset-2 hover:ring-2 hover:ring-zinc-100">{conteudo}</Link> : conteudo}
                  </td>
                })}
              </tr>)}
              <tr>
                <th scope="row" className="px-2 pt-2 text-left text-xs font-medium text-zinc-500">Total</th>
                {g.faixasPrazo.map(f => <td key={f.ordem} className="pt-2 text-center text-xs tabular-nums">
                  <Link className="text-zinc-300 hover:underline" href={linkOportunidades({ ...abertas, ...recortePrazo(f) }, { ordem: 'prazo' })}>{n(totalFaixa(f.ordem))}</Link>
                </td>)}
              </tr>
            </tbody>
          </table>
          {situacoes.some(([id]) => id === null) && <p className="mt-2 text-xs text-zinc-500">&quot;Sem situação oficial&quot;: Compras.gov.br e TCE-RJ não informam a situação; a linha não abre filtro próprio, use o total da coluna.</p>}
        </div>}
    </section>

    <div className="grid gap-5 lg:grid-cols-2">
      <section aria-labelledby="ranking-orgaos" className={cartao}>
        <h2 id="ranking-orgaos" className="font-semibold">Órgãos com mais registros</h2>
        <p className="mb-3 text-xs text-zinc-400">Os 10 primeiros, com a soma do valor estimado.</p>
        {!g.orgaos.length ? <p className="text-sm text-zinc-400">Sem dados.</p> : <Barras linhas={g.orgaos.map(o => ({
          chave: o.cnpj ?? o.orgao, rotulo: o.orgao, quantidade: o.quantidade, extra: o.valor ? reaisCurtos(o.valor) : undefined,
          href: linkOportunidades({ ...filtro, orgaos: [o.cnpj ?? o.orgao] }),
        }))} />}
      </section>
      <div className="space-y-5">
        <section aria-labelledby="faixas-valor" className={cartao}>
          <h2 id="faixas-valor" className="font-semibold">Faixas de valor estimado</h2>
          <p className="mb-3 text-xs text-zinc-400">{r.semValor ? `${n(r.semValor)} ${r.semValor === 1 ? 'registro' : 'registros'} sem valor informado não entram nas faixas.` : 'Todos os registros têm valor informado.'}</p>
          <Barras linhas={g.faixasValor.map(f => ({
            chave: String(f.ordem), rotulo: f.rotulo, quantidade: f.quantidade,
            href: linkOportunidades({ ...filtro, valorMin: f.minimo ?? undefined, valorMax: f.maximo ?? undefined }, { ordem: 'valor' }),
          }))} />
        </section>
        <section aria-labelledby="esferas" className={cartao}>
          <h2 id="esferas" className="font-semibold">Esfera do órgão</h2>
          <p className="mb-3 text-xs text-zinc-400">Informada pelo PNCP e pelo Compras.gov.br; o TCE-RJ não informa.</p>
          {!g.esferas.length ? <p className="text-sm text-zinc-400">Sem dados.</p> : <Barras linhas={g.esferas.map(e => ({
            chave: e.esfera ?? '-', rotulo: e.esfera ? ESFERA[e.esfera] ?? e.esfera : 'Não informada', quantidade: e.quantidade,
            extra: e.valor ? reaisCurtos(e.valor) : undefined,
            href: e.esfera && e.esfera in ESFERA ? linkOportunidades({ ...filtro, esferas: [e.esfera] }) : undefined,
          }))} />}
        </section>
      </div>
    </div>
  </div>
}
