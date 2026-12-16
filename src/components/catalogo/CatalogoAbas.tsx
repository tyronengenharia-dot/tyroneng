'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'
import TabelaInsumos from '@/components/insumos/TabelaInsumos'
import TabelaServicos from '@/components/servicos/TabelaServicos'
import TabelaReferencias from '@/components/referencias/TabelaReferencias'
import { ABAS_CATALOGO, abaDoCatalogo, linkDaAba } from './abas'

// Catálogo (OB1.03): a barra de abas na cara da marca (D9, como o menu novo) e, embaixo,
// a mesma tela que o menu antigo abre. Trocar de aba troca a URL sem empilhar histórico:
// F5 fica na aba, e "voltar" sai do Catálogo. A linha de baixo é sombra interna, não borda:
// o sublinhado laranja fica por cima dela sem sair da barra (sair 1 px criava rolagem).
// ?busca=<código> (vindo da busca rápida, OB1.04) abre a tabela já filtrada; a `key` refaz a
// tabela quando a busca muda com o Catálogo já aberto.

export default function CatalogoAbas() {
  const parametros = useSearchParams()
  const aba = abaDoCatalogo(parametros.get('aba'))
  const busca = parametros.get('busca') ?? ''

  return (
    <div>
      <div className="marca mx-auto max-w-7xl px-6 pt-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-texto-escuro-2">Catálogo</p>
        <nav aria-label="Abas do catálogo" className="mt-3 flex overflow-x-auto shadow-[inset_0_-1px_0_var(--color-linha-escura)]">
          {ABAS_CATALOGO.map(a => {
            const ativa = a.id === aba
            const Icone = a.icone
            return (
              <Link
                key={a.id}
                href={linkDaAba(a.id)}
                replace
                scroll={false}
                aria-current={ativa ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-2 whitespace-nowrap px-4 py-2.5 text-[12px] font-medium uppercase tracking-[0.12em] transition-colors',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sinal',
                  ativa ? 'text-papel' : 'text-texto-escuro-2 hover:text-papel',
                )}
              >
                <Icone size={15} strokeWidth={1.75} aria-hidden="true" className={ativa ? 'text-sinal' : undefined} />
                {a.nome}
                <span
                  aria-hidden="true"
                  className={cn('absolute inset-x-0 bottom-0 h-[2px] bg-sinal transition-opacity', ativa ? 'opacity-100' : 'opacity-0')}
                />
              </Link>
            )
          })}
        </nav>
      </div>

      {aba === 'insumos' && <TabelaInsumos key={busca} buscaInicial={busca} />}
      {aba === 'servicos' && <TabelaServicos key={busca} buscaInicial={busca} />}
      {aba === 'referencias' && <TabelaReferencias />}
    </div>
  )
}
