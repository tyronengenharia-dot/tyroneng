// 2.053 · Seleção de várias oportunidades na tela Oportunidades (cards, tabela ou lista), para agir
// sobre todas de uma vez. A seleção vale para uma pesquisa: guardada na aba do navegador
// (sessionStorage) com a consulta sem vista, ordem e página, para sobreviver à troca de página e de
// forma de ver, e recomeçar vazia quando o filtro muda. Aqui só regras puras, testadas no Node.

/** Teto da seleção: o mesmo número de linhas que o banco devolve de uma vez (PostgREST). */
export const LIMITE_SELECAO = 1000
/** Quantas chaves vão em cada pedido ao banco (a lista vai no endereço do pedido). */
export const TAMANHO_LOTE = 100

const PREFIXO = 'tyron-selecao:'
export const chaveArmazenada = (consulta: string) => PREFIXO + consulta

/** Lê a seleção guardada; qualquer coisa estranha vira seleção vazia. */
export function lerSelecao(texto: string | null): string[] {
  if (!texto) return []
  let valor: unknown
  try { valor = JSON.parse(texto) } catch { return [] }
  if (!Array.isArray(valor)) return []
  const vistas = new Set<string>()
  for (const v of valor) {
    if (typeof v !== 'string') continue
    const chave = v.trim()
    if (chave && chave.length <= 200) vistas.add(chave)
    if (vistas.size >= LIMITE_SELECAO) break
  }
  return [...vistas]
}

/** Marca ou desmarca uma chave, sem passar do limite. */
export function alternarChave(selecao: readonly string[], chave: string): string[] {
  if (selecao.includes(chave)) return selecao.filter(c => c !== chave)
  return selecao.length >= LIMITE_SELECAO ? [...selecao] : [...selecao, chave]
}

/** Marca (ou desmarca) várias de uma vez, mantendo a ordem em que foram marcadas e o limite. */
export function marcarVarias(selecao: readonly string[], chaves: readonly string[], marcar: boolean): string[] {
  if (!marcar) {
    const tirar = new Set(chaves)
    return selecao.filter(c => !tirar.has(c))
  }
  const resultado = [...selecao]
  const ja = new Set(selecao)
  for (const c of chaves) {
    if (resultado.length >= LIMITE_SELECAO) break
    if (!ja.has(c)) { ja.add(c); resultado.push(c) }
  }
  return resultado
}

export type EstadoPagina = 'nenhuma' | 'parte' | 'todas'
export function estadoDaPagina(selecao: readonly string[], chavesDaPagina: readonly string[]): EstadoPagina {
  if (!chavesDaPagina.length) return 'nenhuma'
  const s = new Set(selecao)
  const marcadas = chavesDaPagina.filter(c => s.has(c)).length
  return marcadas === 0 ? 'nenhuma' : marcadas === chavesDaPagina.length ? 'todas' : 'parte'
}

export function emLotes<T>(lista: readonly T[], tamanho = TAMANHO_LOTE): T[][] {
  const lotes: T[][] = []
  for (let i = 0; i < lista.length; i += tamanho) lotes.push(lista.slice(i, i + tamanho))
  return lotes
}

const n = (v: number) => v.toLocaleString('pt-BR')
const oportunidades = (v: number) => `${n(v)} ${v === 1 ? 'oportunidade' : 'oportunidades'}`

export function textoSelecionadas(quantas: number, foraDaPagina: number): string {
  const base = `${n(quantas)} ${quantas === 1 ? 'selecionada' : 'selecionadas'}`
  return foraDaPagina ? `${base} (${n(foraDaPagina)} em outras páginas)` : base
}

/** Se cabe oferecer "selecionar todas com estes filtros". */
export function podeSelecionarTodas(total: number, selecionadas: number): boolean {
  return total > 0 && total <= LIMITE_SELECAO && selecionadas < total
}

export function resumoFavoritar(novas: number, jaEram: number): string {
  if (!novas && !jaEram) return 'Nada para favoritar.'
  if (!novas) return jaEram === 1 ? 'Ela já estava nas suas favoritas.' : `Todas as ${n(jaEram)} já estavam nas suas favoritas.`
  const feito = novas === 1 ? '1 oportunidade favoritada' : `${n(novas)} oportunidades favoritadas`
  return jaEram ? `${feito}; ${n(jaEram)} já ${jaEram === 1 ? 'era' : 'eram'} favorita${jaEram === 1 ? '' : 's'}.` : `${feito}.`
}

export function resumoRemover(removidas: number, pedidas: number): string {
  if (!removidas) return pedidas === 1 ? 'Ela não estava nas suas favoritas.' : 'Nenhuma delas estava nas suas favoritas.'
  const feito = `${oportunidades(removidas)} ${removidas === 1 ? 'saiu' : 'saíram'} das suas favoritas`
  const fora = pedidas - removidas
  return fora > 0 ? `${feito}; ${n(fora)} não ${fora === 1 ? 'era' : 'eram'} favorita${fora === 1 ? '' : 's'}.` : `${feito}.`
}
