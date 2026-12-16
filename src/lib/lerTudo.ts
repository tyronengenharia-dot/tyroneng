// Lê todas as linhas de uma consulta do Supabase, em páginas (OB0.09).
//
// O banco devolve no máximo 1000 linhas por consulta (max_rows do PostgREST).
// Sem isto, uma planilha com 1500 itens aparece com 1000, sem aviso, e os
// totais saem menores. Testado em scripts/testes-obras/teste-ler-tudo.ts.
//
// Uso:
//   const { data, error } = await lerTudo((de, ate) =>
//     supabase.from('planilha_itens').select('*', { count: 'exact' })
//       .eq('obra_id', id).order('ordem').order('id').range(de, ate))
//
// - A ordem precisa ser estável: termine numa coluna única (em geral `id`),
//   senão uma linha pode pular de página e sumir ou repetir.
// - Com { count: 'exact' }, as páginas seguintes saem em paralelo e o limite
//   do banco pode ser qualquer um (o passo é o tamanho da 1ª página).
// - Sem count, lê uma página por vez até vir uma incompleta (supõe o limite
//   padrão de 1000 linhas).
// - Se qualquer página falhar, devolve a lista vazia e o erro: nunca um total
//   pela metade.

export const TAMANHO_PAGINA = 1000
const EM_PARALELO = 6
const MAX_LINHAS = 200_000

type ErroLeitura = { message: string }

type Pagina<T, E extends ErroLeitura> = {
  data: T[] | null
  error: E | null
  count?: number | null
}

const erroGrande = (n: number): ErroLeitura => ({
  message: `Leitura interrompida: a consulta passa de ${MAX_LINHAS.toLocaleString('pt-BR')} linhas (${n.toLocaleString('pt-BR')}).`,
})

export async function lerTudo<T, E extends ErroLeitura>(
  pagina: (de: number, ate: number) => PromiseLike<Pagina<T, E>>,
): Promise<{ data: T[]; error: E | ErroLeitura | null }> {
  const primeira = await pagina(0, TAMANHO_PAGINA - 1)
  if (primeira.error) return { data: [], error: primeira.error }
  const linhas: T[] = [...(primeira.data ?? [])]
  if (linhas.length === 0) return { data: linhas, error: null }

  const total = primeira.count
  if (total != null) {
    if (total > MAX_LINHAS) return { data: [], error: erroGrande(total) }
    const passo = linhas.length
    const inicios: number[] = []
    for (let de = passo; de < total; de += passo) inicios.push(de)
    for (let i = 0; i < inicios.length; i += EM_PARALELO) {
      const lote = await Promise.all(inicios.slice(i, i + EM_PARALELO).map(de => pagina(de, de + passo - 1)))
      for (const r of lote) {
        if (r.error) return { data: [], error: r.error }
        linhas.push(...(r.data ?? []))
      }
    }
    return { data: linhas, error: null }
  }

  // Sem contagem: uma página por vez, até vir uma incompleta.
  let ultima = linhas.length
  while (ultima === TAMANHO_PAGINA) {
    if (linhas.length >= MAX_LINHAS) return { data: [], error: erroGrande(linhas.length) }
    const r = await pagina(linhas.length, linhas.length + TAMANHO_PAGINA - 1)
    if (r.error) return { data: [], error: r.error }
    const lote = r.data ?? []
    linhas.push(...lote)
    ultima = lote.length
  }
  return { data: linhas, error: null }
}
