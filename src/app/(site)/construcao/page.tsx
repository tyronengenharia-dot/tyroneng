import { metadataServico, PaginaServico } from '@/components/site/PaginaServico'
import { servico } from '@/content/servicos'

// Conteúdo em src/content/servicos.ts; modelo em PaginaServico (2.07).
const s = servico('construcao')

export const metadata = metadataServico(s)

export default function Construcao() {
  return <PaginaServico s={s} />
}
