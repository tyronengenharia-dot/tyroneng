import { gravarPreferencia, usePreferencia } from '@/lib/preferenciaTela'

// OB1.01 do PLANO.obras.md — "Mostrar antes de trocar". O Rodrigo aprovou a navegação nova
// (menu em grupos, Catálogo, busca rápida e obra em áreas) em 17/12/2026, e ela virou o padrão:
//   * para todos, sem nada no build; NEXT_PUBLIC_NAV_V2=0 no build devolve todo mundo ao menu
//     antigo (chave de emergência, sem mexer no código);
//   * o admin ainda troca no próprio navegador, pelo botão no pé do menu.
// Falta: usar uns dias e apagar o menu antigo junto com esta chave.

export const CHAVE_NAV_V2 = 'tyron:navegacao'

/** Padrão de quem não escolheu: o menu novo, a não ser que o build traga NEXT_PUBLIC_NAV_V2=0. */
export function padraoDoBuild(valor: string | undefined): boolean {
  return valor !== '0'
}

// Precisa ser escrito assim, por extenso: o Next troca o valor na hora do build.
const PADRAO_DO_BUILD = padraoDoBuild(process.env.NEXT_PUBLIC_NAV_V2)

export type VersaoNav = 'v1' | 'v2'

/** A escolha da pessoa vale mais que o padrão do build; qualquer outro valor é ignorado. */
export function navV2Ligada(escolha: string | null, padrao: boolean = PADRAO_DO_BUILD): boolean {
  if (escolha === 'v2') return true
  if (escolha === 'v1') return false
  return padrao
}

export function useNavV2(): { ligada: boolean; escolher: (versao: VersaoNav) => void } {
  const escolha = usePreferencia(CHAVE_NAV_V2)
  return {
    ligada: navV2Ligada(escolha),
    escolher: versao => gravarPreferencia(CHAVE_NAV_V2, versao),
  }
}
