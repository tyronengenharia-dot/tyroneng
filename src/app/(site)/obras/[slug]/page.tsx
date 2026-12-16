import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PaginaCase } from '@/components/site/PaginaCase'
import { ehPendente } from '@/content/pendente'
import { seo } from '@/lib/seo'
import { casePorSlug, listarCases } from '@/lib/siteObrasDados'

// Página de cada obra do portfólio. As obras vêm do banco (site_obras, 0069) e são
// lidas no build: cada publicação gera de novo estas páginas. Endereço que não é de
// obra publicada dá 404.

export const dynamicParams = false

export async function generateStaticParams() {
  return (await listarCases()).map(c => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await casePorSlug((await params).slug)
  if (!c) return {}
  const resumo = ehPendente(c.resumo) ? `${c.categoria} em ${c.cidade}` : c.resumo
  return seo({
    titulo: `${c.nome}: ${resumo}`,
    descricao: `${c.nome}, ${c.categoria.toLowerCase()} em ${c.cidade}. Ficha técnica, prazo previsto e realizado, e fotos da obra da Tyron.`,
    caminho: `/obras/${c.slug}`,
  })
}

export default async function Pagina({ params }: { params: Promise<{ slug: string }> }) {
  const c = await casePorSlug((await params).slug)
  if (!c) notFound()
  return <PaginaCase c={c} />
}
