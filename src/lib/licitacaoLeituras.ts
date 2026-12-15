// 2.087 · Estados de leitura da Central: uma leitura que falha nunca vira lista vazia ou zero calado.
// As telas avisam quais partes não carregaram (AvisoLeitura) e oferecem "Tentar de novo". Partes que
// dependem de uma migração ainda não aplicada (tabela, coluna ou função que não existe) não contam como
// falha: a tela já funciona sem elas e, quando é o caso, tem aviso próprio da migração.
// Sem imports: serve ao servidor, ao navegador e aos testes em Node.

export type ErroLeitura = { code?: string | null; message?: string | null } | null | undefined
type Leitura = { data?: unknown; error?: ErroLeitura } | null | undefined

const CODIGOS_ESTRUTURA = new Set(['42P01', '42703', '42883', 'PGRST200', 'PGRST202', 'PGRST204', 'PGRST205'])

/** Tabela, coluna, relação ou função que ainda não existe no banco (migração não aplicada). */
export function faltaEstrutura(erro: ErroLeitura): boolean {
  if (!erro) return false
  if (CODIGOS_ESTRUTURA.has(erro.code ?? '')) return true
  return /does not exist|schema cache|Could not find the/i.test(erro.message ?? '')
}

/**
 * Nomes das partes cuja leitura falhou, na ordem dada e sem repetir. Uma parte opcional (que depende de
 * migração) só conta quando a falha não é de estrutura.
 */
export function partesComFalha(partes: [nome: string, leitura: Leitura | Leitura[], opcional?: boolean][]): string[] {
  const nomes: string[] = []
  for (const [nome, leitura, opcional] of partes) {
    const erros = (Array.isArray(leitura) ? leitura : [leitura]).map(l => l?.error).filter(e => !!e)
    if (erros.some(e => !(opcional && faltaEstrutura(e))) && !nomes.includes(nome)) nomes.push(nome)
  }
  return nomes
}

/**
 * Partes com falha de uma tela, como partesComFalha, e o erro de cada uma no log (no servidor, o log do
 * Worker; a tela mostra só o nome da parte). Sem falha, não registra nada.
 */
export function falhasDaTela(tela: string, partes: Parameters<typeof partesComFalha>[0]): string[] {
  const nomes = partesComFalha(partes)
  if (nomes.length) console.error(`Leitura incompleta em ${tela}`, partes.filter(([n]) => nomes.includes(n)).map(([nome, leitura]) =>
    ({ nome, erros: (Array.isArray(leitura) ? leitura : [leitura]).map(l => l?.error).filter(e => !!e).map(e => ({ code: e?.code, message: e?.message })) })))
  return nomes
}

/** "as favoritas", "as favoritas e as tarefas", "a, b e c". */
export const listaFalada = (itens: string[]) =>
  itens.length > 1 ? `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}` : (itens[0] ?? '')

/** Frase do aviso: o que não carregou e o efeito disso na tela. */
export const fraseFalhaLeitura = (partes: string[]) =>
  `Não foi possível ler ${listaFalada(partes)}. O que aparece nesta tela pode estar incompleto.`
