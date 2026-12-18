'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import Image from "next/image"
import { useRole } from '@/hooks/useRole'
import { useNavV2 } from '@/lib/navV2'
import { MENU, itemAtivo, itensVisiveis, type ItemMenu } from './menuAdmin'
import SidebarV2 from './SidebarV2'

// Os links (e quem vê cada um) ficam em ./menuAdmin.ts, a lista única dos dois menus.
// Menu antigo ou novo: chave NAV_V2 (src/lib/navV2.ts, item OB1.01 do PLANO.obras.md).

export default function Sidebar() {
  const router = useRouter()
  const { role, isAdmin } = useRole()
  const { ligada, escolher } = useNavV2()
  const visiveis = itensVisiveis(MENU, role)

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return ligada ? (
    <SidebarV2 visiveis={visiveis} isAdmin={isAdmin} onSair={handleLogout} onVoltarAoAntigo={() => escolher('v1')} />
  ) : (
    <SidebarAntiga visiveis={visiveis} isAdmin={isAdmin} onSair={handleLogout} onTestarNovo={() => escolher('v2')} />
  )
}

type PropsAntiga = { visiveis: ItemMenu[]; isAdmin: boolean; onSair: () => void; onTestarNovo: () => void }

function SidebarAntiga({ visiveis, isAdmin, onSair, onTestarNovo }: PropsAntiga) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)

  return (
    <aside
      className={`h-screen bg-[#0f0f0f] border-r border-white/10 flex flex-col justify-between transition-all duration-300 ease-in-out flex-shrink-0 ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Top: logo + toggle */}
      <div>
        <div className={`flex items-center p-4 border-b border-white/10 ${collapsed ? 'justify-center' : 'justify-between'}`}>
          {!collapsed && (
            <Image
              src="/logotyronsemfundo.png"
              alt="Tyron Engenharia"
              width={140}
              height={40}
              className="object-contain"
              priority
            />
          )}
          <button
            onClick={() => setCollapsed(p => !p)}
            className="text-white/40 hover:text-white transition p-1.5 rounded-lg hover:bg-white/5"
            title={collapsed ? 'Expandir' : 'Recolher'}
          >
            {collapsed ? '→' : '←'}
          </button>
        </div>

        <nav className="p-2 space-y-1 mt-1">
          {visiveis.map(item => {
            const active = itemAtivo(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.name : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm ${
                  active
                    ? 'bg-white text-black font-medium'
                    : 'text-gray-400 hover:bg-white/5 hover:text-white'
                } ${collapsed ? 'justify-center' : ''}`}
              >
                <span className="text-base flex-shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate">{item.name}</span>}
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Bottom: volta ao menu novo, o padrão desde 17/12 (só admin, OB1.01) + logout */}
      <div className="p-2 border-t border-white/10 space-y-1">
        {isAdmin && (
          <button
            onClick={onTestarNovo}
            title={collapsed ? 'Usar o menu novo' : 'O menu novo é o padrão desde 17/12; o antigo sai em breve'}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-white/40 hover:text-white hover:bg-white/5 transition-all ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <span className="text-base flex-shrink-0">✦</span>
            {!collapsed && <span>Usar o menu novo</span>}
          </button>
        )}
        <button
          onClick={onSair}
          title={collapsed ? 'Sair' : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-all ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <span className="text-base flex-shrink-0">⎋</span>
          {!collapsed && <span>Sair</span>}
        </button>
      </div>
    </aside>
  )
}
