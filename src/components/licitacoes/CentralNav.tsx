'use client'

// 2.083 · Navegação da Central de Licitações. Barra fixa no topo de todas as telas da Central, com
// os módulos já liberados (os próximos entram aqui quando forem entregues e testados). Fica no topo, e
// não como um segundo menu lateral, porque o admin já tem o menu lateral geral à esquerda.
// Grupos: gestão (o que a Tyron disputa), procura (oportunidades e dados) e configuração.
import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, Bell, Briefcase, CalendarDays, Columns3, DatabaseZap, FileText, HardDrive, LayoutDashboard, Map as Mapa, Radar, Tags, type LucideIcon } from 'lucide-react'
import { ENDERECO_NOTIFICACOES, rotuloSino } from '@/lib/licitacaoNotificacoes'

export interface ModuloCentral { nome: string; href: string; icone: LucideIcon; tambem?: string[]; exato?: boolean }

const BASE = '/admin/licitacao'
export const MODULOS_CENTRAL: ModuloCentral[][] = [
  [
    { nome: 'Painel', href: BASE, icone: LayoutDashboard, exato: true },
    { nome: 'Minhas licitações', href: `${BASE}/minhas`, icone: Briefcase },
    // 2.069–2.071, 2.038: Minhas licitações nas 14 etapas, com as oportunidades novas da pesquisa.
    { nome: 'Kanban', href: `${BASE}/monitoramento/kanban`, icone: Columns3 },
  ],
  [
    // 2.037: uma só tela de procura; o catálogo e a revisão de localização pertencem a ela.
    { nome: 'Oportunidades', href: `${BASE}/monitoramento`, icone: Radar },
    // 2.079–2.080: prazos das oportunidades com o mesmo filtro, e os compromissos de Minhas licitações.
    { nome: 'Calendário', href: `${BASE}/monitoramento/calendario`, icone: CalendarDays },
    // 1.058, 2.074–2.078: as mesmas oportunidades por município do RJ.
    { nome: 'Mapa', href: `${BASE}/monitoramento/mapa`, icone: Mapa },
    { nome: 'Indicadores', href: `${BASE}/monitoramento/dashboard`, icone: BarChart3 },
    // 2.101: quantidade e valor por período, cidade, órgão e categoria, com exportação.
    { nome: 'Relatórios', href: `${BASE}/monitoramento/relatorios`, icone: FileText },
  ],
  [
    { nome: 'Fontes e coletas', href: `${BASE}/monitoramento/fontes`, icone: DatabaseZap },
    { nome: 'Categorias', href: `${BASE}/monitoramento/categorias`, icone: Tags },
    // 1.041: espaço usado pelos documentos guardados sob pedido e limpeza.
    { nome: 'Armazenamento', href: `${BASE}/monitoramento/armazenamento`, icone: HardDrive },
  ],
]

/** Módulo da página atual: o endereço mais específico que contém o caminho. O Painel só vale no
 *  endereço exato; outra página da Central fora dos módulos (o detalhe antigo /admin/licitacao/[id])
 *  pertence a Minhas licitações. */
export function moduloAtivo(caminho: string): string | null {
  let melhor: string | null = null, tamanho = -1
  for (const m of MODULOS_CENTRAL.flat()) {
    for (const prefixo of [m.href, ...(m.tambem ?? [])]) {
      const casa = caminho === prefixo || (!m.exato && caminho.startsWith(prefixo + '/'))
      if (casa && prefixo.length > tamanho) { melhor = m.href; tamanho = prefixo.length }
    }
  }
  // 2.089 · A central de notificações fica no sino, à direita, e não marca nenhum módulo.
  if (!melhor && (caminho === ENDERECO_NOTIFICACOES || caminho.startsWith(ENDERECO_NOTIFICACOES + '/'))) return null
  return melhor ?? (caminho.startsWith(BASE + '/') ? `${BASE}/minhas` : null)
}

/** Sino da central de notificações (2.089); a contagem vem de SinoNotificacoes, que lê o banco. */
export function SinoLink({ naoLidas, atual }: { naoLidas: number | null; atual: boolean }) {
  const { curto, falado } = rotuloSino(naoLidas)
  return <Link href={ENDERECO_NOTIFICACOES} aria-label={falado} title={falado} aria-current={atual ? 'page' : undefined}
    className={`relative flex shrink-0 items-center border-b-2 px-2 py-3.5 transition-colors ${atual
      ? 'border-[#FF5A1F] text-white' : 'border-transparent text-zinc-400 hover:border-white/20 hover:text-white'}`}>
    <Bell aria-hidden className="h-4 w-4" />
    {curto && <span aria-hidden className="absolute right-0 top-2 min-w-4 rounded-full bg-[#FF5A1F] px-1 text-center text-[10px] font-semibold leading-4 text-white">{curto}</span>}
  </Link>
}

export function CentralNav({ sino }: { sino?: React.ReactNode } = {}) {
  const ativo = moduloAtivo(usePathname() ?? '')
  // 2.102 · Em telas estreitas a barra rola de lado; o módulo atual fica sempre à vista (só a barra rola).
  const barra = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = barra.current, link = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!nav || !link) return
    const n = nav.getBoundingClientRect(), l = link.getBoundingClientRect()
    if (l.right > n.right) nav.scrollLeft += l.right - n.right + 16
    else if (l.left < n.left) nav.scrollLeft -= n.left - l.left + 16
  }, [ativo])
  return <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0f0f0f]">
    <div className="flex items-center gap-4 px-4 sm:px-6">
      <span className="hidden shrink-0 text-sm font-semibold tracking-tight text-white 2xl:block">Central de Licitações</span>
      <nav ref={barra} aria-label="Central de Licitações" className="relative flex w-0 min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
        {MODULOS_CENTRAL.map((grupo, i) => <div key={i} className={`flex shrink-0 items-center gap-0.5 ${i ? 'ml-1 border-l border-white/10 pl-2' : ''}`}>
          {grupo.map(({ nome, href, icone: Icone }) => {
            const atual = ativo === href
            // Configuração (último grupo): só o ícone, com o nome na dica e para leitor de tela, salvo na
            // própria página; assim os dez módulos cabem em 1440 px sem rolar a barra.
            const soIcone = i === MODULOS_CENTRAL.length - 1 && !atual
            return <Link key={href} href={href} aria-current={atual ? 'page' : undefined} title={soIcone ? nome : undefined}
              className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-2 py-3.5 text-sm transition-colors ${atual
                ? 'border-[#FF5A1F] font-medium text-white'
                : 'border-transparent text-zinc-400 hover:border-white/20 hover:text-white'}`}>
              <Icone aria-hidden className="h-4 w-4" />{soIcone ? <span className="sr-only">{nome}</span> : nome}
            </Link>
          })}
        </div>)}
      </nav>
      {sino}
    </div>
  </header>
}
