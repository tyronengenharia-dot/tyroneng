import { metadataServico, PaginaServico } from '@/components/site/PaginaServico'
import { servico } from '@/content/servicos'

// Conteúdo em src/content/servicos.ts; modelo em PaginaServico (2.07).
const s = servico('comercial')

export const metadata = metadataServico(s)

export default function Comercial() {
  return <PaginaServico s={s} />
}
