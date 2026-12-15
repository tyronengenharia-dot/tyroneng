// Custos médios de referência mostrados ao cliente no briefing (etapa Investimento),
// só como informação, com o botão "Estou ciente". Valores por m², em reais.
// Fonte: Rodrigo. null = não mostrar a linha.
//
// Construção: R$ 4.000/m² (base que o Rodrigo usa para estimar, 15/12/2026).
// Reforma: AGUARDANDO o valor do Rodrigo.
export const CUSTO_REFERENCIA = {
  construcao: 4000 as number | null,
  reforma: null as number | null,
  /** Mês/ano dos valores, mostrado ao cliente */
  referencia: 'dezembro de 2026',
}
