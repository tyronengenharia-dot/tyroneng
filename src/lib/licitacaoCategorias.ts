// 1.044 · Categorias e subcategorias da triagem de licitações (tabela licitacao_categorias, migração 0042).

export interface CategoriaLicitacao {
  id: number
  pai_id: number | null
  nome: string
  descricao: string | null
  ordem: number
  ativa: boolean
  atualizada_em: string
}

export interface AlteracaoCriterio {
  versao: number
  alterada_em: string
  operacao: 'inclusão' | 'alteração' | 'exclusão'
  antes: Partial<CategoriaLicitacao> | null
  depois: Partial<CategoriaLicitacao> | null
}

export type CategoriaComSubcategorias = CategoriaLicitacao & { subcategorias: CategoriaLicitacao[] }

const porOrdem = (a: CategoriaLicitacao, b: CategoriaLicitacao) =>
  a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' })

/** Categorias principais com as subcategorias, ambas pela ordem e depois pelo nome. */
export function arvoreCategorias(lista: CategoriaLicitacao[]): CategoriaComSubcategorias[] {
  return lista.filter(c => c.pai_id === null).sort(porOrdem)
    .map(c => ({ ...c, subcategorias: lista.filter(s => s.pai_id === c.id).sort(porOrdem) }))
}

/** Frase curta de uma alteração para o histórico da tela. */
export function descreverAlteracao(a: AlteracaoCriterio): string {
  const nome = a.depois?.nome ?? a.antes?.nome ?? 'Categoria'
  if (a.operacao === 'inclusão') return `"${nome}" incluída`
  if (a.operacao === 'exclusão') return `"${nome}" excluída`
  const mudancas: string[] = []
  if (a.antes?.nome !== a.depois?.nome) mudancas.push(`renomeada de "${a.antes?.nome}"`)
  if (a.antes?.ativa !== a.depois?.ativa) mudancas.push(a.depois?.ativa ? 'ativada' : 'desativada')
  if (a.antes?.pai_id !== a.depois?.pai_id) mudancas.push('mudou de nível')
  if ((a.antes?.descricao ?? null) !== (a.depois?.descricao ?? null)) mudancas.push('descrição alterada')
  if (a.antes?.ordem !== a.depois?.ordem) mudancas.push('ordem alterada')
  return `"${nome}" ${mudancas.join(', ') || 'alterada'}`
}
