'use client'

import { useEffect, useState, type KeyboardEvent } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight, BrickWall, HardHat, PanelTop, Plus, Search, Wrench } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { lerTudo } from '@/lib/lerTudo'
import { cn } from '@/lib/utils'
import { semAbrir } from '@/components/obras/acoesRapidas'
import {
  acoesDaBusca, buscar, paginasDaBusca, permissoesDaBusca,
  type AcaoDaBusca, type DadosBusca, type ItemDoCatalogo, type ObraDaBusca, type PermissoesDaBusca,
  type Resultado, type TipoResultado,
} from '@/lib/buscaRapida'
import type { ItemMenu } from './menuAdmin'

// Caixa da busca rápida (OB1.04 do PLANO.obras.md). Abre com Ctrl+K, com "/" ou pelo botão
// Buscar do menu novo. O que ela acha, e em que ordem, está em src/lib/buscaRapida.ts; aqui
// ela lê os dados, desenha e navega. Teclado: ↑ ↓ escolhem, Enter abre, Esc fecha.
//
// Na mesma página (outra aba da obra aberta, outra aba do Catálogo) só o endereço muda, pelo
// histórico do navegador, que o Next acompanha: troca na hora, sem pedir a página ao servidor,
// e "voltar" desfaz.
//
// Obras e catálogo são lidos quando a caixa abre e ficam na memória. O catálogo tem uns 230
// itens, e a busca no navegador ignora acento ("abracadeira" acha "Abraçadeira"), o que o
// ilike do banco não faz. A caixa abre na hora com a última leitura e relê os dados em
// segundo plano.

type Lido = Pick<DadosBusca, 'obras' | 'insumos' | 'servicos'>
let ultimaLeitura: Lido | null = null

/** Lê o que o papel pode ver. Se uma parte falhar, fica a leitura anterior dela. */
async function lerDados(p: PermissoesDaBusca): Promise<{ lido: Lido; erro: string | null }> {
  const nada = Promise.resolve({ data: [] as never[], error: null })
  const [obras, insumos, servicos] = await Promise.all([
    p.obras
      ? lerTudo((de, ate) => supabase.from('obras').select('id, name, client, location, status', { count: 'exact' })
          .order('name').order('id').range(de, ate))
      : nada,
    p.insumos
      ? lerTudo((de, ate) => supabase.from('insumos').select('id, codigo, descricao, unidade, ativo', { count: 'exact' })
          .order('codigo').order('id').range(de, ate))
      : nada,
    p.servicos
      ? lerTudo((de, ate) => supabase.from('servicos').select('id, codigo, descricao, unidade, ativo', { count: 'exact' })
          .order('codigo').order('id').range(de, ate))
      : nada,
  ])
  const anterior = ultimaLeitura
  const lido: Lido = {
    obras: obras.error ? anterior?.obras ?? [] : (obras.data as ObraDaBusca[]),
    insumos: insumos.error ? anterior?.insumos ?? [] : (insumos.data as ItemDoCatalogo[]),
    servicos: servicos.error ? anterior?.servicos ?? [] : (servicos.data as ItemDoCatalogo[]),
  }
  ultimaLeitura = lido
  const falhou = [obras.error && 'as obras', insumos.error && 'os insumos', servicos.error && 'os serviços'].filter(Boolean)
  return { lido, erro: falhou.length ? `Não deu para ler ${falhou.join(', ')}.` : null }
}

const ICONE: Record<TipoResultado, LucideIcon> = { acao: Plus, pagina: ArrowRight, obra: HardHat, aba: PanelTop, insumo: BrickWall, servico: Wrench }
const ROTULO: Record<TipoResultado, string> = { acao: 'Ação', pagina: 'Página', obra: 'Obra', aba: 'Aba da obra', insumo: 'Insumo', servico: 'Serviço' }

type Props = {
  visiveis: ItemMenu[]
  onFechar: () => void
  /** Ação que abre um formulário sem sair da tela ("Novo insumo"). */
  onAcao: (acao: AcaoDaBusca) => void
}

export default function BuscaRapida({ visiveis, onFechar, onAcao }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [consulta, setConsulta] = useState('')
  const [escolhido, setEscolhido] = useState(0)
  const [lido, setLido] = useState<Lido | null>(ultimaLeitura)
  const [erro, setErro] = useState<string | null>(null)

  const permissoes = permissoesDaBusca(visiveis)
  const { obras: leObras, insumos: leInsumos, servicos: leServicos } = permissoes

  useEffect(() => {
    let vivo = true
    lerDados({ obras: leObras, insumos: leInsumos, servicos: leServicos }).then(r => {
      if (!vivo) return
      setLido(r.lido)
      setErro(r.erro)
    })
    return () => {
      vivo = false
    }
  }, [leObras, leInsumos, leServicos])

  // Dentro de uma obra, as abas dela aparecem só com o nome da aba ("custo").
  const naObra = pathname.match(/^\/admin\/obras\/([^/]+)/)
  const obraAtual = naObra && naObra[1] !== 'nova' ? decodeURIComponent(naObra[1]) : null

  const resultados = buscar(consulta, {
    paginas: paginasDaBusca(visiveis),
    acoes: acoesDaBusca(permissoes),
    obras: lido?.obras ?? [],
    insumos: lido?.insumos ?? [],
    servicos: lido?.servicos ?? [],
    obraAtual,
  })
  const indice = Math.min(escolhido, Math.max(resultados.length - 1, 0))

  function abrir(r: Resultado | undefined) {
    if (!r) return
    if (r.acao) {
      onAcao(r.acao)
      return
    }
    if (r.href) {
      const destino = new URL(r.href, window.location.href)
      if (destino.pathname === window.location.pathname) {
        // Mesma tela e só muda o "abrir" (o Diário de hoje com o Diário já aberto): sem passo novo
        // no histórico, que ficaria repetido depois que a página tira o "abrir" (OB1.07).
        const url = destino.pathname + destino.search
        if (semAbrir(destino.search) === semAbrir(window.location.search)) window.history.replaceState(null, '', url)
        else window.history.pushState(null, '', url)
      } else router.push(r.href)
    }
    onFechar()
  }

  function aoTeclar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (resultados.length === 0) return
      const passo = e.key === 'ArrowDown' ? 1 : -1
      setEscolhido((indice + passo + resultados.length) % resultados.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      abrir(resultados[indice])
    }
  }

  const carregando = lido === null

  return (
    <dialog
      ref={d => {
        if (!d || d.open) return
        d.showModal()
        d.querySelector('input')?.focus()
      }}
      onClose={onFechar}
      onClick={e => {
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
      aria-label="Busca rápida"
      className="marca mx-auto mb-auto mt-[12vh] w-[min(640px,calc(100vw-2rem))] max-w-none overflow-hidden border border-linha-escura bg-grafite p-0 text-papel shadow-2xl backdrop:bg-black/60"
    >
      <div className="flex items-center gap-3 border-b border-linha-escura px-4">
        <Search size={18} strokeWidth={1.75} aria-hidden="true" className="flex-shrink-0 text-texto-escuro-2" />
        <input
          role="combobox"
          aria-expanded={resultados.length > 0}
          aria-controls="busca-rapida-lista"
          aria-activedescendant={resultados.length > 0 ? `busca-rapida-${indice}` : undefined}
          aria-autocomplete="list"
          aria-label="Buscar obra, aba de obra, insumo, serviço ou página"
          placeholder="Obra, aba (“magari custo”), insumo, serviço ou página"
          value={consulta}
          onChange={e => {
            setConsulta(e.target.value)
            setEscolhido(0)
          }}
          onKeyDown={aoTeclar}
          spellCheck={false}
          autoComplete="off"
          className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-papel placeholder:text-texto-escuro-2 focus:outline-none"
        />
        <kbd className="flex-shrink-0 border border-linha-escura px-1.5 py-px font-mono text-[10px] text-texto-escuro-2">Esc</kbd>
      </div>

      <ul id="busca-rapida-lista" role="listbox" aria-label="Resultados" className="max-h-[52vh] overflow-y-auto py-1.5 empty:hidden">
        {resultados.map((r, i) => {
          const Icone = ICONE[r.tipo]
          const ativo = i === indice
          return (
            <li
              key={r.chave}
              id={`busca-rapida-${i}`}
              role="option"
              aria-selected={ativo}
              ref={ativo ? el => el?.scrollIntoView({ block: 'nearest' }) : undefined}
              onMouseMove={() => setEscolhido(i)}
              onMouseDown={e => e.preventDefault()}
              onClick={() => abrir(r)}
              className={cn('relative flex cursor-pointer items-center gap-3 px-4 py-2.5', ativo && 'bg-grafite-2')}
            >
              <span aria-hidden="true" className={cn('absolute inset-y-1 left-0 w-[3px] bg-sinal', ativo ? 'opacity-100' : 'opacity-0')} />
              <Icone size={16} strokeWidth={1.75} aria-hidden="true" className={cn('flex-shrink-0', ativo ? 'text-sinal' : 'text-texto-escuro-2')} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] text-papel">{r.titulo}</span>
                {r.detalhe && <span className="block truncate text-[12px] text-texto-escuro-2">{r.detalhe}</span>}
              </span>
              <span className="flex-shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-texto-escuro-2">{ROTULO[r.tipo]}</span>
            </li>
          )
        })}
      </ul>

      {resultados.length === 0 && (
        <p className="px-4 py-6 text-[13px] text-texto-escuro-2">
          {carregando ? 'Carregando obras e catálogo…' : `Nada encontrado para “${consulta.trim()}”.`}
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {consulta.trim() ? `${resultados.length} resultado${resultados.length === 1 ? '' : 's'}` : ''}
      </p>

      <div className="flex items-center gap-4 border-t border-linha-escura px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-texto-escuro-2">
        <span>↑ ↓ escolher</span>
        <span>Enter abrir</span>
        <span>Esc fechar</span>
        {erro ? (
          <span className="ml-auto normal-case tracking-normal text-atraso-escuro">{erro}</span>
        ) : (
          carregando && <span className="ml-auto">Carregando…</span>
        )}
      </div>
    </dialog>
  )
}
