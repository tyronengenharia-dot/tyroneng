import type { MetadataRoute } from 'next'
import { CASES } from '@/content/cases'
import { EMPRESA } from '@/content/empresa'
import { OFERTA, ofertaAberta } from '@/content/oferta'
import { SERVICOS } from '@/content/servicos'

// Só páginas públicas do site (brief 6.1). Sem `lastModified`: não temos a
// data real de cada mudança e uma data inventada só confunde o buscador.
// Com o site desligado, o sitemap sai vazio.
export default function sitemap(): MetadataRoute.Sitemap {
  if (process.env.SITE_PUBLICO !== '1') return []

  const url = (caminho: string) => `${EMPRESA.url}${caminho}`
  const paginas: { caminho: string; prioridade: number }[] = [
    { caminho: '', prioridade: 1 },
    { caminho: '/como-funciona', prioridade: 0.8 },
    { caminho: '/obras', prioridade: 0.8 },
    ...CASES.map(c => ({ caminho: `/obras/${c.slug}`, prioridade: 0.7 })),
    ...SERVICOS.map(s => ({ caminho: `/${s.slug}`, prioridade: 0.8 })),
    { caminho: '/sobre', prioridade: 0.6 },
    { caminho: '/contato', prioridade: 0.7 },
    { caminho: '/privacidade', prioridade: 0.2 },
    // 7.04: só com oferta aberta e se o advogado liberou a indexação
    ...(ofertaAberta(OFERTA, new Date()) && OFERTA.indexar ? [{ caminho: '/investimento', prioridade: 0.3 }] : []),
  ]
  return paginas.map(p => ({ url: url(p.caminho), priority: p.prioridade }))
}
