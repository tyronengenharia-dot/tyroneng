'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import Image from "next/image"
import { useRole } from '@/hooks/useRole'

// roles disponíveis: 'admin' | 'gestor' | 'viewer'
// se não tiver 'roles', aparece para todos

const menu = [
  { name: 'Início',                href: '/admin',             icon: '⌂', roles: ['admin'] },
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

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [collapsed, setCollapsed] = useState(false)
  const { role } = useRole()

  // Filtra o menu: mostra o item se não tiver 'roles' definido,
  // ou se o role do usuário estiver na lista
  const menuVisivel = menu.filter(item =>
    !item.roles || (role && item.roles.includes(role))
  )

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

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
          {menuVisivel.map(item => {
            const active = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href + '/'))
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

      {/* Bottom: logout */}
      <div className="p-2 border-t border-white/10">
        <button
          onClick={handleLogout}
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