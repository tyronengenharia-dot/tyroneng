// 2.030 · Histórico das oportunidades por primeira observação (migração 0058): contas da tela, sem banco.
export interface DiaObservacao { dia: string; recentes: number; antigas: number; semData: number }
export interface HistoricoObservacoes { inicio: string | null; de: string; ate: string; dias: DiaObservacao[] }

export type ParteObservacao = 'recentes' | 'antigas' | 'semData'
/** Cores validadas juntas no fundo escuro (as da Central). Sempre com texto: legenda, dica e tabela. */
export const PARTES_OBSERVACAO: { id: ParteObservacao; rotulo: string; curto: string; um: string; cor: string }[] = [
  { id: 'recentes', rotulo: 'Publicadas até 7 dias antes de vistas', curto: 'publicadas na semana', um: 'publicada na semana', cor: '#338ced' },
  { id: 'antigas', rotulo: 'Publicadas antes (carga inicial ou coleta do passado)', curto: 'publicadas antes', um: 'publicada antes', cor: '#e76624' },
  { id: 'semData', rotulo: 'Sem data de publicação', curto: 'sem data', um: 'sem data', cor: '#00a888' },
]

export const totalDia = (d: DiaObservacao) => d.recentes + d.antigas + d.semData
export const diaCurto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

export function resumirObservacoes(h: HistoricoObservacoes) {
  const soma = (lista: DiaObservacao[]) => ({
    recentes: lista.reduce((s, d) => s + d.recentes, 0),
    antigas: lista.reduce((s, d) => s + d.antigas, 0),
    semData: lista.reduce((s, d) => s + d.semData, 0),
  })
  const total = soma(h.dias)
  const semana = soma(h.dias.slice(-7))
  // O dia do início da coleta traz tudo o que já estava publicado: fica fora da escala, com o corte indicado,
  // para não achatar os outros dias. Só se houver outro dia com dados.
  const outros = h.dias.filter(d => d.dia !== h.inicio)
  const maiorOutros = Math.max(0, ...outros.map(totalDia))
  const cortado = !!h.inicio && h.dias.some(d => d.dia === h.inicio && totalDia(d) > maiorOutros) && maiorOutros > 0
  const escala = Math.max(1, cortado ? maiorOutros : Math.max(0, ...h.dias.map(totalDia)))
  return {
    total, semana,
    vistas: total.recentes + total.antigas + total.semData,
    vistasSemana: semana.recentes + semana.antigas + semana.semData,
    escala, cortado,
    /** Dias exibidos começam no início da coleta (a janela já vem cortada pelo banco). */
    comecaNaColeta: !!h.inicio && h.de === h.inicio,
  }
}

/** Dica de cada coluna: "13/12: 386 vistas pela primeira vez — 1 publicada na semana, 385 publicadas antes". */
export function dicaDia(d: DiaObservacao, inicio: string | null): string {
  const n = totalDia(d)
  if (!n) return `${diaCurto(d.dia)}: nenhuma vista pela primeira vez`
  const partes = PARTES_OBSERVACAO.filter(p => d[p.id]).map(p => `${d[p.id].toLocaleString('pt-BR')} ${d[p.id] === 1 ? p.um : p.curto}`)
  return `${diaCurto(d.dia)}${d.dia === inicio ? ' (início da coleta)' : ''}: ${n.toLocaleString('pt-BR')} ${n === 1 ? 'vista' : 'vistas'} pela primeira vez — ${partes.join(', ')}`
}
