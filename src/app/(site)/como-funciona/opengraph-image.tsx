import { imagemOg, TAMANHO_OG, TIPO_OG } from '@/lib/og'

export const alt = 'Do primeiro traço às chaves. · Tyron Engenharia'
export const size = TAMANHO_OG
export const contentType = TIPO_OG

export default function Imagem() {
  return imagemOg({ sobrelinha: 'Como funciona', titulo: 'Do primeiro traço às chaves.' })
}
