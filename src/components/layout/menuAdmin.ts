import type { LucideIcon } from 'lucide-react'
import {
  Building2, CalendarDays, FileSignature, FolderOpen, Gavel, HandCoins, HardHat, House,
  Images, Inbox, Landmark, Library, Link2, Settings, ShoppingCart, Users, Wallet, Warehouse,
} from 'lucide-react'
import { ABAS_CATALOGO, ENDERECO_CATALOGO } from '@/components/catalogo/abas'

// Links do menu lateral do admin: UMA lista para o menu antigo e o novo (OB1.01 e
// OB1.02 do PLANO.obras.md). `roles` decide quem vê, igual nos dois menus; sem `roles`,
// todos veem. Papéis: 'admin' | 'gestor' | 'funcionario' | 'viewer'.
// Link novo: entra aqui (é o menu antigo, na ordem de hoje) e, para o menu novo, num
// grupo de GRUPOS_V2. Se ficar sem grupo, aparece em "Outros": nunca some.
// No menu novo, um item pode juntar vários links antigos (`junta`): o Catálogo (OB1.03)
// fica no lugar de Insumos, Serviços e Referências.

export type ItemMenu = { name: string; href: string; icon: string; roles?: string[] }

export const MENU: ItemMenu[] = [
  { name: 'Início',                href: '/admin',                   icon: '⌂', roles: ['admin'] },
  { name: 'Agenda',                href: '/admin/agenda',            icon: '📅', roles: ['admin'] },
  { name: 'Financeiro',            href: '/admin/financeiro',        icon: '💰', roles: ['admin'] },
  { name: 'Bancos',                href: '/admin/bancos',            icon: '🏦', roles: ['admin'] },
  { name: 'Empréstimos',           href: '/admin/emprestimos',       icon: '🤝', roles: ['admin'] },
  { name: 'Empreendimentos',       href: '/admin/empreendimentos',   icon: '🏘️', roles: ['admin'] },
  { name: 'Gestão de Pessoas',     href: '/admin/gestao-de-pessoas', icon: '👥', roles: ['admin'] },
  { name: 'Obras',                 href: '/admin/obras',             icon: '🏗️', roles: ['admin','funcionario']  },
  { name: 'Licitações',            href: '/admin/licitacao',         icon: '📋', roles: ['admin','gestor'] },
  { name: 'Documentos Gerais',     href: '/admin/acervotecnico',     icon: '📁', roles: ['admin','gestor']  },
  { name: 'Pedidos do site',       href: '/admin/leads',             icon: '📨', roles: ['admin'] },
  { name: 'Obras do site',         href: '/admin/site/obras',        icon: '🖼️', roles: ['admin'] },
  { name: 'Propostas e Contratos', href: '/admin/propostas',         icon: '📝', roles: ['admin'] },
  { name: 'Estoque da Empresa',    href: '/admin/estoque',           icon: '📦', roles: ['admin','funcionario']  },
  { name: 'Compras',               href: '/admin/compras',           icon: '🛒', roles: ['admin','funcionario']  },
  { name: 'Insumos',               href: '/admin/insumos',           icon: '🧱', roles: ['admin','funcionario']  },
  { name: 'Serviços',              href: '/admin/servicos',          icon: '🛠️', roles: ['admin','funcionario']  },
  { name: 'Referências',           href: '/admin/referencias',       icon: '📑', roles: ['admin','funcionario']  },
  { name: 'Configurações',         href: '/admin/configuracoes',     icon: '⚙️', roles: ['admin'] },
]

/** O que o papel vê, na ordem do menu antigo (a mesma regra de antes da OB1.01). */
export function itensVisiveis(menu: readonly ItemMenu[], role: string | null): ItemMenu[] {
  return menu.filter(item => !item.roles || (!!role && item.roles.includes(role)))
}

/** Item aceso: a própria página ou uma página dentro dela ("Início" só na própria). */
export function itemAtivo(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/admin' && pathname.startsWith(href + '/'))
}

// ── Menu novo (OB1.02, seção A1 do plano) ────────────────────────────────────────

type LinkV2 = { href: string; icone: LucideIcon; nome?: string; junta?: readonly string[] }

export const INICIO_V2: LinkV2 = { href: '/admin', icone: House }

export const GRUPOS_V2: { id: string; nome: string; links: LinkV2[] }[] = [
  {
    id: 'obras', nome: 'Obras', links: [
      { href: '/admin/obras', icone: HardHat },
      { href: '/admin/empreendimentos', icone: Building2 },
      { href: ENDERECO_CATALOGO, icone: Library, nome: 'Catálogo', junta: ABAS_CATALOGO.map(a => a.antigo) },
    ],
  },
  {
    id: 'suprimentos', nome: 'Suprimentos', links: [
      { href: '/admin/compras', icone: ShoppingCart },
      { href: '/admin/estoque', icone: Warehouse, nome: 'Estoque' },
    ],
  },
  {
    id: 'financeiro', nome: 'Financeiro', links: [
      { href: '/admin/financeiro', icone: Wallet },
      { href: '/admin/bancos', icone: Landmark },
      { href: '/admin/emprestimos', icone: HandCoins },
    ],
  },
  {
    id: 'comercial', nome: 'Comercial', links: [
      { href: '/admin/leads', icone: Inbox },
      { href: '/admin/site/obras', icone: Images },
      { href: '/admin/propostas', icone: FileSignature },
      { href: '/admin/licitacao', icone: Gavel },
    ],
  },
  {
    id: 'empresa', nome: 'Empresa', links: [
      { href: '/admin/agenda', icone: CalendarDays },
      { href: '/admin/gestao-de-pessoas', icone: Users },
      { href: '/admin/acervotecnico', icone: FolderOpen },
      { href: '/admin/configuracoes', icone: Settings },
    ],
  },
]

/** Item do menu novo. `cobre`: os links antigos que ele representa (o Catálogo cobre 3). */
export type ItemV2 = { href: string; nome: string; icone: LucideIcon; cobre: string[] }
export type GrupoV2 = { id: string; nome: string; itens: ItemV2[] }

/**
 * Menu novo de quem vê `visiveis`: Início no topo e os grupos na ordem do plano. Um item
 * aparece se a pessoa vê ao menos um dos links que ele cobre. Grupo sem nenhum item
 * visível some; link visível sem grupo vai para "Outros".
 */
export function montarMenuV2(visiveis: readonly ItemMenu[]): { topo: ItemV2[]; grupos: GrupoV2[] } {
  const porHref = new Map(visiveis.map(i => [i.href, i]))
  const usados = new Set<string>()
  const montar = (l: LinkV2): ItemV2[] => {
    const cobre = (l.junta ?? [l.href]).filter(h => porHref.has(h) && !usados.has(h))
    if (cobre.length === 0) return []
    cobre.forEach(h => usados.add(h))
    return [{ href: l.href, nome: l.nome ?? porHref.get(l.href)?.name ?? l.href, icone: l.icone, cobre }]
  }
  const topo = montar(INICIO_V2)
  const grupos = GRUPOS_V2
    .map(g => ({ id: g.id, nome: g.nome, itens: g.links.flatMap(montar) }))
    .filter(g => g.itens.length > 0)
  const soltos = visiveis.filter(i => !usados.has(i.href))
  if (soltos.length > 0)
    grupos.push({ id: 'outros', nome: 'Outros', itens: soltos.map(i => ({ href: i.href, nome: i.name, icone: Link2, cobre: [i.href] })) })
  return { topo, grupos }
}

/** Item do menu novo aceso: a página dele ou a de um link antigo que ele cobre. */
export function itemV2Ativo(pathname: string, item: ItemV2): boolean {
  return itemAtivo(pathname, item.href) || item.cobre.some(h => itemAtivo(pathname, h))
}

/** Grupo da página aberta (o que tem o item aceso), ou null. */
export function grupoDaRota(pathname: string, grupos: readonly GrupoV2[]): string | null {
  return grupos.find(g => g.itens.some(i => itemV2Ativo(pathname, i)))?.id ?? null
}

/**
 * Só um grupo aberto por vez. Vale o que a pessoa abriu ou fechou nesta página; ao
 * trocar de página, abre o grupo da página nova.
 */
export function grupoAberto(
  escolha: { rota: string; grupo: string | null } | null,
  pathname: string,
  grupoAtual: string | null,
): string | null {
  return escolha && escolha.rota === pathname ? escolha.grupo : grupoAtual
}
