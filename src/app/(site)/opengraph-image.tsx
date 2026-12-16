import { imagemOg, TAMANHO_OG, TIPO_OG } from '@/lib/og'

export const alt = 'Sua obra, sem caixa-preta. · Tyron Engenharia'
export const size = TAMANHO_OG
export const contentType = TIPO_OG

export default function Imagem() {
  return imagemOg({ sobrelinha: 'Obras de alto padrão', titulo: 'Sua obra, sem caixa-preta.' })
}
