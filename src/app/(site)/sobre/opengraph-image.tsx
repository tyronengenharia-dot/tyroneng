import { imagemOg, TAMANHO_OG, TIPO_OG } from '@/lib/og'

export const alt = 'Obra não precisa ser um ato de fé. · Tyron Engenharia'
export const size = TAMANHO_OG
export const contentType = TIPO_OG

export default function Imagem() {
  return imagemOg({ sobrelinha: 'Sobre a Tyron', titulo: 'Obra não precisa ser um ato de fé.' })
}
