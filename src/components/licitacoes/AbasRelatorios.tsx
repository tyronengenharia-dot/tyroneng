// 2.101–2.102 · Abas da tela Relatórios: oportunidades (mercado) e participação e resultados (Minhas licitações).
import Link from 'next/link'

export function AbasRelatorios({ atual, oportunidades, desempenho }: { atual: 'oportunidades' | 'desempenho'; oportunidades: string; desempenho: string }) {
  const aba = (id: typeof atual, href: string, rotulo: string) => <Link href={href} aria-current={atual === id ? 'page' : undefined}
    className={`border-b-2 px-3 py-2 text-sm transition-colors ${atual === id ? 'border-[#FF5A1F] text-white' : 'border-transparent text-zinc-400 hover:text-white'}`}>{rotulo}</Link>
  return <nav aria-label="Tipo de relatório" className="flex gap-1 border-b border-zinc-800">
    {aba('oportunidades', oportunidades, 'Oportunidades')}
    {aba('desempenho', desempenho, 'Participação e resultados')}
  </nav>
}
