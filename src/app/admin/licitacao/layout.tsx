import { CentralNav } from '@/components/licitacoes/CentralNav'
import { SinoNotificacoes } from '@/components/licitacoes/SinoNotificacoes'

// Central de Licitações: barra de módulos fixa no topo e o conteúdo rolando abaixo dela.
// O -m-6 ocupa o espaço inteiro da área do admin (que tem p-6), para a barra encostar nas bordas.
export default function CentralLayout({ children }: { children: React.ReactNode }) {
  return <div className="-m-6 flex h-screen flex-col bg-black text-zinc-100">
    <CentralNav sino={<SinoNotificacoes />} />
    <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
  </div>
}
