import { imagemOg, TAMANHO_OG, TIPO_OG } from '@/lib/og'

export const alt = 'Obra boa mostra número. · Tyron Engenharia'
export const size = TAMANHO_OG
export const contentType = TIPO_OG

export default function Imagem() {
  return imagemOg({ sobrelinha: 'Obras', titulo: 'Obra boa mostra número.' })
}
