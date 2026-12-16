import { gravarPreferencia, usePreferencia } from '@/lib/preferenciaTela'

// OB1.01 do PLANO.obras.md — "Mostrar antes de trocar". A navegação nova (menu em
// grupos; depois, a obra em áreas) convive com a antiga até o OK do Rodrigo:
//   * padrão para todos: NEXT_PUBLIC_NAV_V2=1 no build (sem a variável, vale a antiga);
//   * cada pessoa pode trocar no próprio navegador, pelo botão no pé do menu (só admin).
// Aprovada a nova: ligar o padrão, usar uns dias e apagar a antiga junto com esta chave.

export const CHAVE_NAV_V2 = 'tyron:navegacao'

// Precisa ser escrito assim, por extenso: o Next troca o valor na hora do build.
const PADRAO_DO_BUILD = process.env.NEXT_PUBLIC_NAV_V2 === '1'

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
