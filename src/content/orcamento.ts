// Opções do formulário de orçamento (brief 6.7). Os valores (chaves) são os
// mesmos aceitos pela tabela `leads` (migration 0029); mudar aqui exige mudar lá.

export const TIPOS_OBRA = [
  { valor: 'reforma_apartamento', rotulo: 'Reforma de apartamento' },
  { valor: 'reforma_casa', rotulo: 'Reforma de casa' },
  { valor: 'construcao', rotulo: 'Construção de residência' },
  { valor: 'comercial', rotulo: 'Obra comercial' },
  // A Tyron não vende mais projeto de arquitetura (12/12/2026). O valor fica aqui
  // para o admin e os avisos ainda nomearem pedidos antigos; o formulário usa
  // TIPOS_OBRA_FORMULARIO, sem ele.
  { valor: 'arquitetura', rotulo: 'Projeto de arquitetura' },
] as const

export const TIPOS_OBRA_FORMULARIO = TIPOS_OBRA.filter(t => t.valor !== 'arquitetura')

export const PRAZOS_INICIO = [
  { valor: 'ate_1_mes', rotulo: 'Em até 1 mês' },
  { valor: '1_a_3_meses', rotulo: '1 a 3 meses' },
  { valor: 'mais_3_meses', rotulo: 'Mais de 3 meses' },
  { valor: 'pesquisando', rotulo: 'Só pesquisando' },
] as const

// Faixas aprovadas pelo Rodrigo em 11/12/2026
export const INVESTIMENTOS = [
  { valor: 'ate_200k', rotulo: 'Até R$ 200 mil' },
  { valor: '200k_500k', rotulo: 'R$ 200 mil a R$ 500 mil' },
  { valor: '500k_1mi', rotulo: 'R$ 500 mil a R$ 1 milhão' },
  { valor: 'acima_1mi', rotulo: 'Acima de R$ 1 milhão' },
  { valor: 'nao_sei', rotulo: 'Ainda não sei' },
] as const

export const TEM_PROJETO = [
  { valor: 'sim', rotulo: 'Sim' },
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'em_andamento', rotulo: 'Em andamento' },
] as const

type Opcao = { readonly valor: string; readonly rotulo: string }
export function rotuloDe(lista: readonly Opcao[], valor: string | null | undefined) {
  return lista.find(o => o.valor === valor)?.rotulo ?? valor ?? '—'
}
