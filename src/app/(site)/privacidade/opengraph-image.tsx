import { imagemOg, TAMANHO_OG, TIPO_OG } from '@/lib/og'

export const alt = 'Política de privacidade · Tyron Engenharia'
export const size = TAMANHO_OG
export const contentType = TIPO_OG

export default function Imagem() {
  return imagemOg({ sobrelinha: 'Privacidade', titulo: 'Política de privacidade' })
}
