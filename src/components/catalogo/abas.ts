import type { LucideIcon } from 'lucide-react'
import { BookOpen, BrickWall, Wrench } from 'lucide-react'

// Abas do Catálogo (OB1.03 do PLANO.obras.md): Insumos, Serviços e Referências numa
// página só, /admin/catalogo, com a aba na URL (?aba=servicos). `antigo` é a página de
// cada uma no menu antigo. O menu novo usa esta lista para pôr 1 item no lugar de 3.

export const ENDERECO_CATALOGO = '/admin/catalogo'

export const ABAS_CATALOGO = [
  { id: 'insumos', nome: 'Insumos', icone: BrickWall, antigo: '/admin/insumos' },
  { id: 'servicos', nome: 'Serviços', icone: Wrench, antigo: '/admin/servicos' },
  { id: 'referencias', nome: 'Referências', icone: BookOpen, antigo: '/admin/referencias' },
] as const satisfies readonly { id: string; nome: string; icone: LucideIcon; antigo: string }[]

export type AbaCatalogo = (typeof ABAS_CATALOGO)[number]['id']

/** A aba pedida na URL; sem aba ou com uma que não existe, Insumos. */
export function abaDoCatalogo(valor: string | null | undefined): AbaCatalogo {
  return ABAS_CATALOGO.find(a => a.id === valor)?.id ?? 'insumos'
}

export function linkDaAba(aba: AbaCatalogo): string {
  return `${ENDERECO_CATALOGO}?aba=${aba}`
}
