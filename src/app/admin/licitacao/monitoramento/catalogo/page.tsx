import { redirect } from 'next/navigation'
import { lerFiltro } from '@/lib/licitacaoFiltros'
import { lerVista, linkOportunidades } from '@/lib/licitacaoOportunidades'

// 2.037 · O catálogo passou a ser a tela única de Oportunidades. Links antigos (favoritos do
// navegador, indicadores) chegam com os mesmos filtros; sem filtro, o catálogo mostrava tudo.
export default async function Catalogo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const filtro = lerFiltro(params)
  redirect(linkOportunidades(filtro, { pagina: lerVista(params, filtro).pagina }))
}
