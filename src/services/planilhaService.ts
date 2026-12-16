import { supabase } from '@/lib/supabaseClient'
import { lerTudo } from '@/lib/lerTudo'
import { centavosDaLinha, somaDasLinhas } from '@/lib/totaisPlanilha'
import { PlanilhaCategoria, PlanilhaItem, PlanilhaTipo } from '@/types'

// As leituras de lista usam lerTudo: o banco devolve no máximo 1000 linhas por
// consulta, e uma planilha maior apareceria cortada (OB0.09).

// ── Categorias ──────────────────────────────────────────────────────────────

export async function getCategoriasByObra(
  obra_id: string,
  tipo: PlanilhaTipo,
  planilhaId?: string
): Promise<PlanilhaCategoria[]> {
  const { data, error } = await lerTudo((de, ate) => {
    let query = supabase.from('planilha_categorias').select('*', { count: 'exact' })
    // Aditivos: escopo por planilha_id (vários compartilham tipo='aditivo').
    query = planilhaId
      ? query.eq('planilha_id', planilhaId)
      : query.eq('obra_id', obra_id).eq('tipo', tipo)
    return query.order('ordem', { ascending: true }).order('id', { ascending: true }).range(de, ate)
  })

  if (error) {
    console.error('getCategoriasByObra error:', error)
    return []
  }
  return data as PlanilhaCategoria[]
}

export async function createCategoria(
  payload: Omit<PlanilhaCategoria, 'id' | 'created_at'>
): Promise<PlanilhaCategoria | null> {
  const { data, error } = await supabase
    .from('planilha_categorias')
    .insert(payload)
    .select()
    .single()

  if (error) {
    console.error('createCategoria error:', error)
    return null
  }
  return data
}

export async function updateCategoria(
  id: string,
  payload: Partial<Omit<PlanilhaCategoria, 'id' | 'created_at'>>
): Promise<PlanilhaCategoria | null> {
  const { data, error } = await supabase
    .from('planilha_categorias')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('updateCategoria error:', error)
    return null
  }
  return data
}

export async function deleteCategoria(id: string): Promise<boolean> {
  const { error } = await supabase
    .from('planilha_categorias')
    .delete()
    .eq('id', id)

  if (error) return false
  return true
}

// ── Itens ───────────────────────────────────────────────────────────────────

export async function getItensByCategoria(
  categoria_id: string
): Promise<PlanilhaItem[]> {
  const { data, error } = await lerTudo((de, ate) =>
    supabase
      .from('planilha_itens')
      .select('*', { count: 'exact' })
      .eq('categoria_id', categoria_id)
      .order('ordem', { ascending: true })
      .order('id', { ascending: true })
      .range(de, ate)
  )

  if (error) {
    console.error('getItensByCategoria error:', error)
    return []
  }
  return data as PlanilhaItem[]
}

export async function getItensByObra(
  obra_id: string,
  tipo: PlanilhaTipo,
  planilhaId?: string
): Promise<PlanilhaItem[]> {
  const { data, error } = await lerTudo((de, ate) => {
    let query = supabase.from('planilha_itens').select('*', { count: 'exact' })
    query = planilhaId
      ? query.eq('planilha_id', planilhaId)
      : query.eq('obra_id', obra_id).eq('tipo', tipo)
    return query.order('ordem', { ascending: true }).order('id', { ascending: true }).range(de, ate)
  })

  if (error) {
    console.error('getItensByObra error:', error)
    return []
  }
  return data as PlanilhaItem[]
}

export type TotaisCusto = { custoPlanejado: number; custoReal: number }

/**
 * Totais de Custo Planejado e Custo Real da obra (quantidade × preço) numa
 * leitura só, em páginas (lerTudo). Devolve null se a leitura falhar: o topo
 * mostra "—" em vez de um número errado.
 */
export async function getTotaisCusto(obra_id: string): Promise<TotaisCusto | null> {
  const { data, error } = await lerTudo((de, ate) =>
    supabase
      .from('planilha_itens')
      .select('tipo, quantidade, valor_unitario', { count: 'exact' })
      .eq('obra_id', obra_id)
      .in('tipo', ['custo_planejado', 'custo_real'])
      .order('id', { ascending: true })
      .range(de, ate)
  )

  if (error) {
    console.error('getTotaisCusto error:', error)
    return null
  }
  // Soma das linhas como aparecem, em centavos inteiros (D11).
  let planejado = 0, real = 0
  for (const it of data) {
    const centavos = centavosDaLinha(it.quantidade, it.valor_unitario)
    if (it.tipo === 'custo_planejado') planejado += centavos
    else real += centavos
  }
  return { custoPlanejado: planejado / 100, custoReal: real / 100 }
}

export async function createItem(
  payload: Omit<PlanilhaItem, 'id' | 'created_at'>
): Promise<PlanilhaItem | null> {
  const { data, error } = await supabase
    .from('planilha_itens')
    .insert(payload)
    .select()
    .single()

  if (error) {
    console.error('createItem error:', error)
    return null
  }
  return data
}

export async function updateItem(
  id: string,
  payload: Partial<Omit<PlanilhaItem, 'id' | 'created_at'>>
): Promise<PlanilhaItem | null> {
  const { data, error } = await supabase
    .from('planilha_itens')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('updateItem error:', error)
    return null
  }
  return data
}

export async function deleteItem(id: string): Promise<boolean> {
  const { error } = await supabase
    .from('planilha_itens')
    .delete()
    .eq('id', id)

  if (error) return false
  return true
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Total de uma lista de itens: soma das linhas como aparecem (D11). */
export function calcTotalItens(itens: PlanilhaItem[]): number {
  return somaDasLinhas(itens)
}
