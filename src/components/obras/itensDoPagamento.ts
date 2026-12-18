import { normalizar } from '@/lib/buscaRapida'
import { totalDaLinha } from '@/lib/totaisPlanilha'
import type { PlanilhaCategoria, PlanilhaItem } from '@/types'

// Escolha do item do Custo Real para "+ Pagamento" (OB1.07 do PLANO.obras.md): as linhas na
// ordem e com a numeração da planilha ("2.4"), o total como aparece nela (D11) e quanto já foi
// pago. Puro, testado em scripts/testes-obras/teste-acoes.ts.

export type LinhaDoPagamento = {
  item: PlanilhaItem
  /** Como na planilha: posição do grupo e do item dentro dele ("2.4"). */
  numero: string
  grupo: string
  /** Quantidade × preço, arredondado como a linha aparece. */
  total: number
  /** Soma das parcelas com situação "pago". */
  pago: number
}

/**
 * Grupos na ordem recebida (a da planilha: `ordem`, depois `id`), e os itens de cada grupo na
 * ordem recebida. Item de um grupo que não veio fica de fora, como na planilha.
 */
export function linhasDoCustoReal(
  grupos: readonly PlanilhaCategoria[],
  itens: readonly PlanilhaItem[],
  pagos: Readonly<Record<string, { pago: number }>>,
): LinhaDoPagamento[] {
  const doGrupo = new Map<string, PlanilhaItem[]>()
  for (const it of itens) {
    const lista = doGrupo.get(it.categoria_id)
    if (lista) lista.push(it)
    else doGrupo.set(it.categoria_id, [it])
  }
  return grupos.flatMap((g, gi) =>
    (doGrupo.get(g.id) ?? []).map((it, ii) => ({
      item: it,
      numero: `${gi + 1}.${ii + 1}`,
      grupo: g.nome,
      total: totalDaLinha(it.quantidade, it.valor_unitario),
      pago: pagos[it.id]?.pago ?? 0,
    })),
  )
}

const NUMERO_DA_PLANILHA = /^\d+\.\d+$/

/**
 * Todas as palavras digitadas precisam aparecer (em qualquer parte, como na busca rápida) no
 * código, na descrição ou no grupo. Ignora acento e maiúscula. Um número no formato da planilha
 * ("2.1") vale como o número exato da linha: sem isso, viraria "2" e "1" e acharia o 1.2 também.
 */
export function filtrarLinhas(linhas: readonly LinhaDoPagamento[], digitado: string): LinhaDoPagamento[] {
  const partes = digitado.trim().split(/\s+/).filter(Boolean)
  const numeros = partes.filter(p => NUMERO_DA_PLANILHA.test(p))
  const termos = normalizar(partes.filter(p => !NUMERO_DA_PLANILHA.test(p)).join(' ')).split(' ').filter(Boolean)
  if (numeros.length === 0 && termos.length === 0) return [...linhas]
  return linhas.filter(l => {
    if (!numeros.every(n => n === l.numero)) return false
    const texto = normalizar(`${l.item.codigo} ${l.item.descricao} ${l.grupo}`)
    return termos.every(t => texto.includes(t))
  })
}
