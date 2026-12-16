// 2.029 · Série de vitórias e perdas de Minhas licitações: por mês do resultado (resultado_em, 0043) e
// em sequência, do mais recente para trás. Descartada (0051) não entra: não houve disputa.
// Sem acesso a banco, para a tela e os testes.
import type { LinhaLicitacao } from '@/lib/licitacaoPainel'

export type Resultado = 'ganhou' | 'perdeu'
/** Cores validadas juntas no fundo escuro (as mesmas do Calendário). Sempre com texto ao lado. */
export const CORES_RESULTADO: Record<Resultado, { rotulo: string; plural: string; cor: string }> = {
  ganhou: { rotulo: 'Ganha', plural: 'Ganhas', cor: '#00a888' },
  perdeu: { rotulo: 'Perdida', plural: 'Perdidas', cor: '#e76624' },
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const numero = (v: unknown) => { const n = Number(v); return v === null || v === undefined || v === '' || !Number.isFinite(n) ? null : n }

export interface MesResultado { mes: string; rotulo: string; ganhas: number; perdidas: number; valorGanho: number }
export interface ResultadoRecente { id: string; titulo: string; resultado: Resultado; dia: string | null }
export interface SerieResultados {
  meses: MesResultado[]
  ganhas: number
  perdidas: number
  /** Decididas fora da janela de meses (antes dela) ou sem data do resultado. */
  foraDaJanela: number
  semData: number
  /** Do mais recente para trás; sem data vão para o fim. */
  recentes: ResultadoRecente[]
  /** Sequência atual: resultado mais recente e quantas vezes seguidas. */
  sequencia: { resultado: Resultado; vezes: number } | null
  maiorSequenciaVitorias: number
}

/** "2026-12" → "dez/26". */
export const rotuloMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]}/${mes.slice(2, 4)}`

export function serieResultados(linhas: LinhaLicitacao[], hoje: string, quantosMeses = 12, quantosRecentes = 10): SerieResultados {
  const decididas = linhas
    .filter(l => (l.status === 'ganhou' || l.status === 'perdeu') && l.etapa !== 'descartada')
    .map(l => ({ l, resultado: l.status as Resultado, dia: /^\d{4}-\d{2}-\d{2}/.test(l.resultado_em ?? '') ? l.resultado_em!.slice(0, 10) : null }))

  // Janela: os últimos `quantosMeses` meses de Brasília, do mais antigo ao atual.
  const [ano, mesAtual] = [Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7))]
  const meses: MesResultado[] = Array.from({ length: quantosMeses }, (_, i) => {
    const total = ano * 12 + (mesAtual - 1) - (quantosMeses - 1 - i)
    const mes = `${Math.floor(total / 12)}-${String(total % 12 + 1).padStart(2, '0')}`
    return { mes, rotulo: rotuloMes(mes), ganhas: 0, perdidas: 0, valorGanho: 0 }
  })
  const porMes = new Map(meses.map(m => [m.mes, m]))
  let foraDaJanela = 0
  for (const d of decididas) {
    const m = d.dia ? porMes.get(d.dia.slice(0, 7)) : undefined
    if (!m) { foraDaJanela++; continue }
    if (d.resultado === 'ganhou') { m.ganhas++; m.valorGanho += numero(d.l.valor_contratado) ?? 0 } else m.perdidas++
  }

  // Mais recente primeiro; empate no dia pelo id, para a ordem não mudar entre cargas.
  const ordenadas = [...decididas].sort((a, b) =>
    a.dia === b.dia ? String(a.l.id).localeCompare(String(b.l.id)) : !a.dia ? 1 : !b.dia ? -1 : b.dia.localeCompare(a.dia))
  const comData = ordenadas.filter(d => d.dia)
  let sequencia: SerieResultados['sequencia'] = null
  if (comData.length) {
    let vezes = 0
    while (vezes < comData.length && comData[vezes].resultado === comData[0].resultado) vezes++
    sequencia = { resultado: comData[0].resultado, vezes }
  }
  let maior = 0, atual = 0
  for (const d of [...comData].reverse()) { atual = d.resultado === 'ganhou' ? atual + 1 : 0; maior = Math.max(maior, atual) }

  return {
    meses,
    ganhas: decididas.filter(d => d.resultado === 'ganhou').length,
    perdidas: decididas.filter(d => d.resultado === 'perdeu').length,
    foraDaJanela,
    semData: decididas.filter(d => !d.dia).length,
    recentes: ordenadas.slice(0, quantosRecentes).map(d => ({ id: String(d.l.id), titulo: d.l.titulo, resultado: d.resultado, dia: d.dia })),
    sequencia,
    maiorSequenciaVitorias: maior,
  }
}

/** "3 vitórias seguidas", "1 derrota". */
export function textoSequencia(s: SerieResultados['sequencia']): string {
  if (!s) return 'Nenhum resultado com data ainda.'
  const nome = s.resultado === 'ganhou' ? (s.vezes === 1 ? 'vitória' : 'vitórias') : (s.vezes === 1 ? 'derrota' : 'derrotas')
  return s.vezes === 1 ? `Último resultado: 1 ${nome}` : `Sequência atual: ${s.vezes} ${nome} seguidas`
}
