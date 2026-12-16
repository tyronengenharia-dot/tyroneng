import { metadataServico, PaginaServico } from '@/components/site/PaginaServico'
import { servico } from '@/content/servicos'

// Conteúdo em src/content/servicos.ts; modelo em PaginaServico (2.07).
// Item 7.x: serviço de construção para quem investe em imóvel (não é oferta de investimento).
const s = servico('construcao-para-investidores')

export const metadata = metadataServico(s)

export default function ConstrucaoParaInvestidores() {
  return <PaginaServico s={s} />
}
