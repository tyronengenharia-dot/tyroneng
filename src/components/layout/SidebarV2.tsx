'use client'

import Image from 'next/image'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ChevronDown, LogOut, PanelLeftClose, PanelLeftOpen, Search, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { gravarPreferencia, usePreferencia } from '@/lib/preferenciaTela'
import { linkDaAba } from '@/components/catalogo/abas'
import type { AcaoDaBusca } from '@/lib/buscaRapida'
import { grupoAberto, grupoDaRota, itemV2Ativo, montarMenuV2, type ItemMenu, type ItemV2 } from './menuAdmin'
import BuscaRapida from './BuscaRapida'

// A busca vem junto com o menu: baixada só ao abrir, as letras digitadas logo depois do
// Ctrl+K se perdiam enquanto ela chegava. Os formulários só baixam quando alguém abre.
const InsumoModal = dynamic(() => import('@/components/insumos/InsumoModal').then(m => m.InsumoModal), { ssr: false })
const ServicoModal = dynamic(() => import('@/components/servicos/ServicoModal').then(m => m.ServicoModal), { ssr: false })

// Menu novo (OB1.02 do PLANO.obras.md, seção A1), atrás da chave NAV_V2 (OB1.01).
// Grupos recolhíveis, um aberto por vez (o da página atual), ícones lucide e a cara
// da marca (D9): fonte Archivo (.marca), fundo noite e o laranja `sinal` só como
// marcador. Texto claro sobre escuro, sem texto branco sobre o laranja (3,1:1 reprova).
// Fixo ao rolar a página; lembra se estava recolhido (preferência do navegador).
// Busca rápida (OB1.04): botão Buscar, Ctrl+K (⌘K no Mac) ou "/" fora de um campo de texto.

const CHAVE_RECOLHIDO = 'tyron:menu-recolhido'

type Props = {
  visiveis: ItemMenu[]
  isAdmin: boolean
  onSair: () => void
  onVoltarAoAntigo: () => void
}

export default function SidebarV2({ visiveis, isAdmin, onSair, onVoltarAoAntigo }: Props) {
  const pathname = usePathname()
  const router = useRouter()
  const recolhido = usePreferencia(CHAVE_RECOLHIDO) === '1'
  const [escolha, setEscolha] = useState<{ rota: string; grupo: string | null } | null>(null)
  const [buscaAberta, setBuscaAberta] = useState(false)
  const [formulario, setFormulario] = useState<AcaoDaBusca | null>(null)

  const { topo, grupos } = montarMenuV2(visiveis)
  const aberto = grupoAberto(escolha, pathname, grupoDaRota(pathname, grupos))
  const podeBuscar = visiveis.length > 0

  // Atalhos da busca. Com um formulário aberto, ficam desligados.
  useEffect(() => {
    if (!podeBuscar || formulario) return
    function aoTeclar(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing) return
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault()
        setBuscaAberta(a => !a)
      } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !estaDigitando(e.target)) {
        e.preventDefault()
        setBuscaAberta(true)
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [podeBuscar, formulario])

  function cadastrado(aba: 'insumos' | 'servicos') {
    setFormulario(null)
    toast.success(aba === 'insumos' ? 'Insumo cadastrado' : 'Serviço cadastrado', {
      action: { label: 'Ver no Catálogo', onClick: () => router.push(linkDaAba(aba)) },
    })
  }

  return (
    <>
      <aside
        className={cn(
          'marca sticky top-0 flex h-screen flex-shrink-0 flex-col self-start border-r border-linha-escura bg-noite transition-[width] duration-200',
          recolhido ? 'w-16' : 'w-64',
        )}
      >
        <div className={cn('flex items-center border-b border-linha-escura p-4', recolhido ? 'justify-center' : 'justify-between')}>
          {!recolhido && (
            <Image src="/logotyronsemfundo.png" alt="Tyron Engenharia" width={140} height={40} className="object-contain" priority />
          )}
          <button
            type="button"
            onClick={() => gravarPreferencia(CHAVE_RECOLHIDO, recolhido ? null : '1')}
            aria-label={recolhido ? 'Expandir o menu' : 'Recolher o menu'}
            title={recolhido ? 'Expandir' : 'Recolher'}
            className={cn('p-1.5 text-texto-escuro-2 transition-colors hover:bg-grafite-2 hover:text-papel', foco)}
          >
            {recolhido ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
          </button>
        </div>

        {podeBuscar && (
          <div className={recolhido ? 'pt-2' : 'px-3 pt-3'}>
            <button
              type="button"
              onClick={() => setBuscaAberta(true)}
              aria-haspopup="dialog"
              aria-keyshortcuts="Control+K Meta+K /"
              title={recolhido ? 'Buscar (Ctrl+K)' : 'Obra, aba de obra, insumo, serviço ou página'}
              className={cn(
                'flex w-full items-center gap-3 text-[13px] text-texto-escuro-2 transition-colors hover:text-papel',
                recolhido ? 'justify-center py-2 hover:bg-grafite' : 'border border-linha-escura bg-grafite px-3 py-2 hover:border-texto-escuro-2',
                foco,
              )}
            >
              <Search size={16} strokeWidth={1.75} aria-hidden="true" />
              {recolhido ? (
                <span className="sr-only">Buscar</span>
              ) : (
                <>
                  <span className="flex-1 text-left">Buscar</span>
                  <kbd className="border border-linha-escura px-1.5 py-px font-mono text-[10px] text-texto-escuro-2">Ctrl K</kbd>
                </>
              )}
            </button>
          </div>
        )}

        <nav aria-label="Menu principal" className="flex-1 overflow-y-auto py-3">
          {topo.length > 0 && (
            <ul>
              {topo.map(item => (
                <li key={item.href}>
                  <LinkDoMenu item={item} ativo={itemV2Ativo(pathname, item)} recolhido={recolhido} />
                </li>
              ))}
            </ul>
          )}

          {grupos.map(grupo => {
            const estaAberto = recolhido || aberto === grupo.id
            const temAtivo = grupo.itens.some(i => itemV2Ativo(pathname, i))
            return (
              <div key={grupo.id} className={recolhido ? 'mt-2 border-t border-linha-escura pt-2' : 'mt-1'}>
                {!recolhido && (
                  <button
                    type="button"
                    aria-expanded={estaAberto}
                    aria-controls={`menu-grupo-${grupo.id}`}
                    onClick={() => setEscolha({ rota: pathname, grupo: aberto === grupo.id ? null : grupo.id })}
                    className={cn(
                      'flex w-full items-center justify-between px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors hover:text-papel',
                      temAtivo ? 'text-papel' : 'text-texto-escuro-2',
                      foco,
                    )}
                  >
                    <span className="flex items-center gap-2">
                      {grupo.nome}
                      {temAtivo && !estaAberto && <span aria-hidden="true" className="size-1.5 bg-sinal" />}
                    </span>
                    <ChevronDown size={14} aria-hidden="true" className={cn('transition-transform', estaAberto && 'rotate-180')} />
                  </button>
                )}
                <ul id={`menu-grupo-${grupo.id}`} hidden={!estaAberto}>
                  {grupo.itens.map(item => (
                    <li key={item.href}>
                      <LinkDoMenu item={item} ativo={itemV2Ativo(pathname, item)} recolhido={recolhido} />
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </nav>

        <div className="border-t border-linha-escura py-2">
          {isAdmin && (
            <button
              type="button"
              onClick={onVoltarAoAntigo}
              title={recolhido ? 'Voltar ao menu antigo' : 'O menu antigo fica por uns dias, até a troca definitiva'}
              className={cn(
                'flex w-full items-center gap-3 py-2 text-[12px] text-texto-escuro-2 transition-colors hover:bg-grafite hover:text-papel',
                recolhido ? 'justify-center' : 'px-5',
                foco,
              )}
            >
              <Undo2 size={16} aria-hidden="true" />
              {!recolhido && <span>Voltar ao menu antigo</span>}
              {recolhido && <span className="sr-only">Voltar ao menu antigo</span>}
            </button>
          )}
          <button
            type="button"
            onClick={onSair}
            title={recolhido ? 'Sair' : undefined}
            className={cn(
              'flex w-full items-center gap-3 py-2 text-[13px] text-atraso-escuro transition-colors hover:bg-grafite',
              recolhido ? 'justify-center' : 'px-5',
              foco,
            )}
          >
            <LogOut size={16} aria-hidden="true" />
            {recolhido ? <span className="sr-only">Sair</span> : <span>Sair</span>}
          </button>
        </div>
      </aside>

      {/* Fora do <aside>: o menu fixo cria uma camada própria e prenderia os formulários atrás da página. */}
      {buscaAberta && (
        <BuscaRapida
          visiveis={visiveis}
          onFechar={() => setBuscaAberta(false)}
          onAcao={acao => {
            setBuscaAberta(false)
            setFormulario(acao)
          }}
        />
      )}
      {formulario && (
        // Aberto pelo teclado: o cursor vai ao primeiro campo e Esc fecha (o formulário sozinho não faz isso).
        <div ref={focarPrimeiroCampo} onKeyDown={e => { if (e.key === 'Escape') setFormulario(null) }}>
          {formulario === 'novo-insumo' && <InsumoModal insumo={null} onClose={() => setFormulario(null)} onSaved={() => cadastrado('insumos')} />}
          {formulario === 'novo-servico' && <ServicoModal servico={null} onClose={() => setFormulario(null)} onSaved={() => cadastrado('servicos')} />}
        </div>
      )}
    </>
  )
}

const foco = 'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sinal'

/**
 * Põe o cursor no primeiro campo assim que o formulário aparece (ele baixa sob demanda, então
 * pode chegar depois da caixa que o envolve). Fora do componente para não repetir a cada render.
 */
function focarPrimeiroCampo(caixa: HTMLDivElement | null) {
  if (!caixa) return
  const focar = () => {
    const campo = caixa.querySelector<HTMLElement>('input, select, textarea')
    campo?.focus()
    return !!campo
  }
  if (focar()) return
  const vigia = new MutationObserver(() => {
    if (focar()) vigia.disconnect()
  })
  vigia.observe(caixa, { childList: true, subtree: true })
  return () => vigia.disconnect()
}

/** Foco num campo de texto: aí "/" é só uma barra. */
function estaDigitando(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false
  return alvo.isContentEditable || alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT'
}

function LinkDoMenu({ item, ativo, recolhido }: { item: ItemV2; ativo: boolean; recolhido: boolean }) {
  const Icone = item.icone
  return (
    <Link
      href={item.href}
      aria-current={ativo ? 'page' : undefined}
      title={recolhido ? item.nome : undefined}
      className={cn(
        'relative flex items-center gap-3 py-2 text-[13px] transition-colors',
        recolhido ? 'justify-center' : 'px-5',
        ativo ? 'bg-grafite-2 text-papel' : 'text-texto-escuro-3 hover:bg-grafite hover:text-papel',
        foco,
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-y-1 left-0 w-[3px] bg-sinal transition-opacity', ativo ? 'opacity-100' : 'opacity-0')}
      />
      <Icone size={16} strokeWidth={1.75} aria-hidden="true" className={ativo ? 'text-sinal' : 'text-texto-escuro-2'} />
      {recolhido ? <span className="sr-only">{item.nome}</span> : <span className="truncate">{item.nome}</span>}
    </Link>
  )
}
