import type { Metadata } from 'next'
import { EMPRESA } from '@/content/empresa'

// Metadados de uma página do site (brief 6.8): título no padrão
// "[Página] | Tyron Engenharia", descrição única, endereço
// canônico e os mesmos dados para WhatsApp, Facebook e LinkedIn (Open Graph).
// A imagem de compartilhamento vem do `opengraph-image.tsx` de cada rota.
export function seo(m: { titulo: string; absoluto?: boolean; descricao: string; caminho: string }): Metadata {
  const completo = m.absoluto ? m.titulo : `${m.titulo} | ${EMPRESA.nome}`
  return {
    title: m.absoluto ? { absolute: m.titulo } : m.titulo,
    description: m.descricao,
    alternates: { canonical: m.caminho },
    openGraph: {
      title: completo,
      description: m.descricao,
      url: m.caminho,
      siteName: EMPRESA.nome,
      locale: 'pt_BR',
      type: 'website',
    },
  }
}
