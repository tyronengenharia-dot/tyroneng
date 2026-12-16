import { imagemOg, TAMANHO_OG, TIPO_OG } from '@/lib/og'
import { servico } from '@/content/servicos'

const s = servico('construcao-para-investidores')

export const alt = `${s.titulo.join(' ')} · Tyron Engenharia`
export const size = TAMANHO_OG
export const contentType = TIPO_OG

export default function Imagem() {
  return imagemOg({ sobrelinha: s.nome, titulo: s.titulo.join(' ') })
}
