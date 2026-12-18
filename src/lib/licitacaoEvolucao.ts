// 2.022 · Evolução do valor estimado e comparação entre períodos, nos Indicadores. A série vem da mesma
// leitura por período do 2.021 (licitacao_relatorio, 0074), com os períodos vazios preenchidos; a
// comparação põe o período atual até hoje ao lado do mesmo trecho do período anterior e de um ano antes,
// para não comparar um mês pela metade com um mês inteiro. Sem acesso a banco.
import { nomePeriodo, recorteDaLinha, type Escala, type LinhaRelatorioBanco } from '@/lib/licitacaoRelatorios'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'
import type { FiltroLicitacoes } from '@/lib/licitacaoFiltros'

// ── Datas (AAAA-MM-DD, calendário de Brasília; contas ao meio-dia UTC) ───────
const data = (iso: string) => new Date(iso + 'T12:00:00Z')
const iso = (d: Date) => d.toISOString().slice(0, 10)
export const somarDias = (dia: string, n: number) => { const d = data(dia); d.setUTCDate(d.getUTCDate() + n); return iso(d) }
const diasEntre = (de: string, ate: string) => Math.round((data(ate).getTime() - data(de).getTime()) / 864e5)

/** Primeiro dia do período que contém `dia` (semana começa na segunda, como no banco). */
export function inicioPeriodo(dia: string, escala: Escala): string {
  if (escala === 'dia') return dia
  if (escala === 'semana') return somarDias(dia, -((data(dia).getUTCDay() + 6) % 7))
  return escala === 'mes' ? `${dia.slice(0, 7)}-01` : `${dia.slice(0, 4)}-01-01`
}
/** Início do período `n` períodos depois (ou antes, com n negativo). */
export function deslocarPeriodo(inicio: string, escala: Escala, n: number): string {
  if (escala === 'dia') return somarDias(inicio, n)
  if (escala === 'semana') return somarDias(inicio, 7 * n)
  const [a, m] = inicio.split('-').map(Number)
  if (escala === 'ano') return `${a + n}-01-01`
  const t = a * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}-01`
}
export const fimPeriodo = (inicio: string, escala: Escala) => somarDias(deslocarPeriodo(inicio, escala, 1), -1)

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const dma = (d: string) => `${dm(d)}/${d.slice(0, 4)}`
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** Rótulo curto do eixo: "16/12", "14/12", "dez/26", "2026". */
export function rotuloEixo(inicio: string, escala: Escala) {
  if (escala === 'ano') return inicio.slice(0, 4)
  if (escala === 'mes') return `${MESES[Number(inicio.slice(5, 7)) - 1]}/${inicio.slice(2, 4)}`
  return dm(inicio)
}
/** "16/12/2026" ou "01/12 a 16/12/2026" (ano repetido só quando muda). */
export const nomeTrecho = (de: string, ate: string) =>
  de === ate ? dma(de) : de.slice(0, 4) === ate.slice(0, 4) ? `${dm(de)} a ${dma(ate)}` : `${dma(de)} a ${dma(ate)}`

// ── Variação ────────────────────────────────────────────────────────────────
/** (atual − base) ÷ base; sem base (zero) não há variação. */
export const variacao = (atual: number, base: number) => (base > 0 ? (atual - base) / base : null)
/** "+32%", "−15%", "0%", "—"; acima de 10× vira "+1.234%" sem casas. */
export function formatarVariacao(v: number | null): string {
  if (v === null) return '—'
  const p = Math.round(v * 100)
  return p === 0 ? '0%' : `${p > 0 ? '+' : '−'}${Math.abs(p).toLocaleString('pt-BR')}%`
}

// ── Série ───────────────────────────────────────────────────────────────────
export const COLUNAS_EVOLUCAO: Record<Escala, number> = { dia: 30, semana: 12, mes: 12, ano: 10 }
export interface ColunaEvolucao {
  inicio: string; fim: string
  /** Nome completo ("dezembro de 2026") e rótulo do eixo ("dez/26"). */
  rotulo: string; eixo: string
  quantidade: number; valor: number; semValor: number
  /** Período em andamento (o de hoje). */
  parcial: boolean
  /** Variação do valor sobre a coluna anterior. */
  variacao: number | null
  link: string | null
}
export interface SerieEvolucao {
  escala: Escala
  colunas: ColunaEvolucao[]
  /** Valor no topo do gráfico; menor que o maior quando a coluna dele é cortada. */
  topo: number
  /** Início da coluna cortada para não achatar as outras. */
  cortada: string | null
  /** Último período completo e a variação sobre o anterior. */
  ultimoCompleto: ColunaEvolucao | null
  /** Nenhuma publicação na janela. */
  vazia: boolean
}

const numero = (v: number | string | null | undefined) => (v === null || v === undefined || v === '' ? 0 : Number(v))

export function serieEvolucao(banco: LinhaRelatorioBanco[], filtro: FiltroLicitacoes, escala: Escala, hoje: string): SerieEvolucao {
  const porInicio = new Map(banco.filter(l => /^\d{4}-\d{2}-\d{2}$/.test(l.grupo)).map(l => [l.grupo, l]))
  const atual = inicioPeriodo(hoje, escala)
  let quantas = COLUNAS_EVOLUCAO[escala]
  // Ano: começa no primeiro ano com publicação, se for mais recente que a janela.
  if (escala === 'ano') {
    const primeiro = [...porInicio.keys()].sort()[0] ?? atual
    quantas = Math.max(1, Math.min(quantas, Number(atual.slice(0, 4)) - Number(primeiro.slice(0, 4)) + 1))
  }
  const colunas: ColunaEvolucao[] = []
  for (let i = quantas - 1; i >= 0; i--) {
    const inicio = deslocarPeriodo(atual, escala, -i), fim = fimPeriodo(inicio, escala)
    const l = porInicio.get(inicio)
    const quantidade = numero(l?.quantidade), valor = numero(l?.valor)
    const recorte = quantidade ? recorteDaLinha(filtro, 'periodo', { grupo: inicio, rotulo: inicio, de: inicio, ate: fim }) : null
    const anterior = colunas.at(-1)
    colunas.push({
      inicio, fim, rotulo: nomePeriodo(escala, inicio, fim, inicio), eixo: rotuloEixo(inicio, escala),
      quantidade, valor, semValor: numero(l?.sem_valor), parcial: inicio === atual,
      variacao: anterior ? variacao(valor, anterior.valor) : null,
      link: recorte ? linkOportunidades(recorte) : null,
    })
  }
  const valores = colunas.map(c => c.valor).sort((a, b) => b - a)
  const [maior = 0, segundo = 0] = valores
  // Uma coluna mais de 3× a segunda achataria as outras: corta e mostra o número em cima.
  const corta = segundo > 0 && maior > 3 * segundo
  const completos = colunas.filter(c => !c.parcial)
  const vazia = colunas.every(c => !c.quantidade)
  return {
    escala, colunas,
    topo: corta ? segundo * 1.25 : Math.max(1, maior),
    cortada: corta ? colunas.find(c => c.valor === maior)!.inicio : null,
    ultimoCompleto: vazia ? null : completos.at(-1) ?? null,
    vazia,
  }
}

// ── Comparação pelo mesmo trecho ────────────────────────────────────────────
export type IdTrecho = 'atual' | 'anterior' | 'anoAntes'
export interface Trecho { id: IdTrecho; titulo: string; de: string; ate: string; nome: string }

const TITULOS: Record<Escala, Record<IdTrecho, string>> = {
  dia: { atual: 'Ontem', anterior: 'Mesmo dia da semana anterior', anoAntes: 'Mesmo dia da semana, um ano antes' },
  semana: { atual: 'Esta semana até hoje', anterior: 'Mesmo trecho da semana anterior', anoAntes: 'Mesmo trecho, um ano antes' },
  mes: { atual: 'Este mês até hoje', anterior: 'Mesmo trecho do mês anterior', anoAntes: 'Mesmo trecho, um ano antes' },
  ano: { atual: 'Este ano até hoje', anterior: 'Mesmo trecho do ano anterior', anoAntes: '' },
}

/** Trechos comparáveis: o período atual até hoje e o mesmo número de dias desde o início do período
 *  anterior e do mesmo período um ano antes (sem passar do fim dele). Por dia, hoje ainda está em
 *  andamento: compara ontem com o mesmo dia da semana anterior e com o de 52 semanas antes. */
export function trechosComparacao(escala: Escala, hoje: string): Trecho[] {
  const t = (id: IdTrecho, de: string, ate: string): Trecho => ({ id, titulo: TITULOS[escala][id], de, ate, nome: nomeTrecho(de, ate) })
  if (escala === 'dia') {
    const ontem = somarDias(hoje, -1)
    return [t('atual', ontem, ontem), t('anterior', somarDias(ontem, -7), somarDias(ontem, -7)), t('anoAntes', somarDias(ontem, -364), somarDias(ontem, -364))]
  }
  const inicio = inicioPeriodo(hoje, escala), passados = diasEntre(inicio, hoje)
  const mesmoTrecho = (ini: string, id: IdTrecho) => {
    const fim = fimPeriodo(ini, escala), ate = somarDias(ini, passados)
    return t(id, ini, ate > fim ? fim : ate)
  }
  // Semana um ano antes: 52 semanas, para cair no mesmo dia da semana.
  const umAnoAntes = escala === 'semana' ? somarDias(inicio, -364) : escala === 'mes' ? deslocarPeriodo(inicio, 'mes', -12) : null
  return [
    t('atual', inicio, hoje),
    mesmoTrecho(deslocarPeriodo(inicio, escala, -1), 'anterior'),
    ...(umAnoAntes ? [mesmoTrecho(umAnoAntes, 'anoAntes')] : []),
  ]
}

/** Filtro do trecho: o filtro atual com a publicação limitada às datas dele; null se o filtro de
 *  publicação já existente não deixa nenhum dia do trecho. */
export function filtroDoTrecho(filtro: FiltroLicitacoes, t: Pick<Trecho, 'de' | 'ate'>): FiltroLicitacoes | null {
  const de = filtro.publicadaDe && filtro.publicadaDe > t.de ? filtro.publicadaDe : t.de
  const ate = filtro.publicadaAte && filtro.publicadaAte < t.ate ? filtro.publicadaAte : t.ate
  return de > ate ? null : { ...filtro, publicadaDe: de, publicadaAte: ate }
}

export interface TotalTrecho { quantidade: number; valor: number; semValor: number }
export interface ComparacaoTrecho extends Trecho {
  /** null: fora do filtro de publicação, ou a leitura falhou. */
  total: TotalTrecho | null
  link: string | null
  /** Variação do trecho atual sobre este (só nos de referência). */
  variacaoValor: number | null
  variacaoQuantidade: number | null
}

/** Total de uma leitura da função do relatório (a linha "total"). */
export function totalDaLeitura(banco: LinhaRelatorioBanco[] | null | undefined): TotalTrecho | null {
  const t = banco?.find(l => l.grupo === 'total')
  return t ? { quantidade: numero(t.quantidade), valor: numero(t.valor), semValor: numero(t.sem_valor) } : null
}

export function montarComparacao(trechos: Trecho[], filtro: FiltroLicitacoes, totais: (TotalTrecho | null)[]): ComparacaoTrecho[] {
  const atual = totais[0]
  return trechos.map((t, i) => {
    const total = totais[i] ?? null, recorte = filtroDoTrecho(filtro, t)
    const ref = i > 0 && atual && total
    return {
      ...t, total,
      link: recorte && total?.quantidade ? linkOportunidades(recorte) : null,
      variacaoValor: ref ? variacao(atual.valor, total.valor) : null,
      variacaoQuantidade: ref ? variacao(atual.quantidade, total.quantidade) : null,
    }
  })
}
