import { imagemOg, TAMANHO_OG, TIPO_OG } from '@/lib/og'
import { CASES, casePorSlug } from '@/content/cases'

export const alt = 'Case de obra da Tyron Engenharia'
export const size = TAMANHO_OG
export const contentType = TIPO_OG

export function generateStaticParams() {
  return CASES.map(c => ({ slug: c.slug }))
}

export default async function Imagem({ params }: { params: Promise<{ slug: string }> }) {
  const c = casePorSlug((await params).slug)
  return imagemOg({
    sobrelinha: c ? `${c.categoria} · ${c.cidade} · ${c.ano}` : 'Obras',
    titulo: c?.nome ?? 'Obras da Tyron',
  })
}
