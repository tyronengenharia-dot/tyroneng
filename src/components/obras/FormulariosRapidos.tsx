'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { cn, fmtCurrency } from '@/lib/utils'
import { hojeISO } from '@/lib/painel/calculos'
import { lerDiarioDeHoje } from '@/services/diarioRiscoService'
import { getPlanilhasStatus } from '@/services/planilhaEstadoService'
import { getCategoriasByObra, getItensByObra } from '@/services/planilhaService'
import { getPagamentosByObra, mapaPagamentosPorItem } from '@/services/custoRealPagamentoService'
import { getContas } from '@/services/bancoService'
import type { PlanilhaItem } from '@/types'
import type { DiarioObra } from '@/types/diario-riscos'
import { DiarioModal } from './diario/DiarioTab'
import { ModalDecisao, type Aditivo } from './obra-aberta/ObraAbertaTab'
import { BoletimMedicaoModal } from './medicao/BoletimMedicaoModal'
import { PagamentosModal } from './planilhas/PagamentosModal'
import { contextoDasPlanilhas, escolherDiario, type AcaoRapida } from './acoesRapidas'
import { filtrarLinhas, linhasDoCustoReal, type LinhaDoPagamento } from './itensDoPagamento'
import type { ObraTab } from './areasObra'

// Formulários das ações rápidas do topo da obra (OB1.07 do PLANO.obras.md, A4). Cada ação abre
// o formulário que já existe, sem trocar de subaba: o RDO do Diário, a decisão da Obra Aberta,
// o boletim das Medições e os pagamentos do Custo Real (depois de escolher o item). A página
// desenha isto fora do topo fixo e recarrega a subaba aberta, se ela mostra o que foi gravado.

type Props = {
  obra_id: string
  acao: AcaoRapida
  /** Fechou. `mudou`: gravou alguma coisa. */
  onFechar: (mudou: boolean) => void
  /** Vai para uma subaba (no Custo Real vazio, "Abrir o Custo Real"). */
  onIrPara: (aba: ObraTab) => void
}

export function FormulariosRapidos({ obra_id, acao, onFechar, onIrPara }: Props) {
  // Ref, e não estado: os formulários avisam que gravaram e fecham no mesmo clique, e um estado
  // ainda não estaria atualizado ao fechar.
  const mudou = useRef(false)
  const marcar = () => {
    mudou.current = true
  }
  const fechar = () => onFechar(mudou.current)

  switch (acao) {
    case 'diario':
      return <DiarioDeHoje obra_id={obra_id} onSalvo={marcar} onFechar={fechar} />
    case 'decisao':
      return <NovaDecisao obra_id={obra_id} onCriada={marcar} onFechar={fechar} />
    case 'medicao':
      return <BoletimMedicaoModal obra_id={obra_id} boletim={null} onSaved={marcar} onClose={fechar} />
    case 'pagamento':
      return (
        <NovoPagamento
          obra_id={obra_id}
          onMudou={marcar}
          onFechar={fechar}
          onIrPara={aba => {
            fechar()
            onIrPara(aba)
          }}
        />
      )
  }
}

// ── Diário de hoje ───────────────────────────────────────────────────────────────

type Escolha = { inicial: DiarioObra | null; numero: number }

/** Abre o RDO de hoje, se já existe (um por dia); senão, um novo com o número seguinte. */
function DiarioDeHoje({ obra_id, onSalvo, onFechar }: { obra_id: string; onSalvo: () => void; onFechar: () => void }) {
  const [lido, setLido] = useState<Escolha | 'erro' | null>(null)

  useEffect(() => {
    let ativo = true
    lerDiarioDeHoje(obra_id, hojeISO()).then(
      r => {
        if (ativo) setLido(r ? escolherDiario(r.ultimoNumero, r.deHoje) : 'erro')
      },
      () => {
        if (ativo) setLido('erro')
      },
    )
    return () => {
      ativo = false
    }
  }, [obra_id])

  if (lido === null) return <Aviso titulo="Diário de hoje" carregando onFechar={onFechar}>Abrindo o RDO de hoje…</Aviso>
  if (lido === 'erro')
    return (
      <Aviso titulo="Diário de hoje" onFechar={onFechar}>
        Não consegui ler os diários desta obra. Confira a conexão e tente de novo.
      </Aviso>
    )
  return <DiarioModal obra_id={obra_id} inicial={lido.inicial} numero={lido.numero} onSuccess={onSalvo} onClose={onFechar} />
}

// ── Decisão para o cliente ───────────────────────────────────────────────────────

/** O formulário abre na hora; a lista de aditivos (para ligar a decisão a um) chega em seguida. */
function NovaDecisao({ obra_id, onCriada, onFechar }: { obra_id: string; onCriada: () => void; onFechar: () => void }) {
  const [aditivos, setAditivos] = useState<Aditivo[]>([])

  useEffect(() => {
    let ativo = true
    getPlanilhasStatus(obra_id).then(planilhas => {
      if (!ativo) return
      setAditivos(
        planilhas
          .filter(p => p.tipo === 'aditivo')
          .map(p => ({ id: p.id, aditivo_numero: p.aditivo_numero ?? 0, status: p.status }))
          .sort((a, b) => a.aditivo_numero - b.aditivo_numero),
      )
    })
    return () => {
      ativo = false
    }
  }, [obra_id])

  return <ModalDecisao obra_id={obra_id} aditivos={aditivos} onClose={onFechar} onCriada={onCriada} />
}

// ── Pagamento ────────────────────────────────────────────────────────────────────

type DadosDoPagamento = { linhas: LinhaDoPagamento[]; editavel: boolean; contas: { id: string; nome: string }[] }

/** Escolhe o item do Custo Real e abre os pagamentos dele, como o clique em "Pago / Total". */
function NovoPagamento({ obra_id, onMudou, onFechar, onIrPara }: {
  obra_id: string
  onMudou: () => void
  onFechar: () => void
  onIrPara: (aba: ObraTab) => void
}) {
  const [dados, setDados] = useState<DadosDoPagamento | 'erro' | null>(null)
  const [item, setItem] = useState<PlanilhaItem | null>(null)

  useEffect(() => {
    let ativo = true
    Promise.all([
      getCategoriasByObra(obra_id, 'custo_real'),
      getItensByObra(obra_id, 'custo_real'),
      getPagamentosByObra(obra_id),
      getPlanilhasStatus(obra_id),
      getContas(),
    ]).then(
      ([grupos, itens, pagamentos, planilhas, contas]) => {
        if (!ativo) return
        setDados({
          linhas: linhasDoCustoReal(grupos, itens, mapaPagamentosPorItem(pagamentos)),
          editavel: contextoDasPlanilhas(planilhas).custoRealLiberado,
          contas,
        })
      },
      () => {
        if (ativo) setDados('erro')
      },
    )
    return () => {
      ativo = false
    }
  }, [obra_id])

  if (item && dados && dados !== 'erro')
    return (
      <PagamentosModal item={item} obra_id={obra_id} editavel={dados.editavel} contas={dados.contas} onClose={onFechar} onChanged={onMudou} />
    )
  return <EscolherItem dados={dados} onEscolher={setItem} onFechar={onFechar} onIrPara={onIrPara} />
}

function EscolherItem({ dados, onEscolher, onFechar, onIrPara }: {
  dados: DadosDoPagamento | 'erro' | null
  onEscolher: (item: PlanilhaItem) => void
  onFechar: () => void
  onIrPara: (aba: ObraTab) => void
}) {
  const [digitado, setDigitado] = useState('')
  const [escolhido, setEscolhido] = useState(0)
  const idLista = useId()
  const lidos = dados !== null && dados !== 'erro' ? dados : null
  const linhas = lidos ? filtrarLinhas(lidos.linhas, digitado) : []
  const indice = Math.min(escolhido, Math.max(linhas.length - 1, 0))

  function teclar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (linhas.length === 0) return
      const passo = e.key === 'ArrowDown' ? 1 : -1
      setEscolhido((indice + passo + linhas.length) % linhas.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const linha = linhas[indice]
      if (linha) onEscolher(linha.item)
    }
  }

  let vazio: ReactNode = null
  if (dados === null) vazio = 'Lendo o Custo Real…'
  else if (dados === 'erro') vazio = 'Não consegui ler o Custo Real. Confira a conexão e tente de novo.'
  else if (dados.linhas.length === 0)
    vazio = (
      <>
        O Custo Real desta obra ainda não tem itens.{' '}
        <button type="button" onClick={() => onIrPara('custo-real')} className="text-sinal underline-offset-2 hover:underline">
          Abrir o Custo Real
        </button>
      </>
    )
  else if (linhas.length === 0) vazio = `Nenhum item com “${digitado.trim()}”.`

  return (
    <Dialogo titulo="Novo pagamento" largura="w-[min(680px,calc(100vw-2rem))]" onFechar={onFechar}>
      <div className="border-b border-linha-escura px-4 pb-1 pt-4">
        <h2 className="text-[15px] font-semibold text-papel">Novo pagamento</h2>
        <p className="text-xs text-texto-escuro-2">Escolha o item do Custo Real para lançar o pagamento.</p>
        {lidos && !lidos.editavel && (
          <p className="mt-1 text-xs text-atencao-escuro">O Custo Real está travado: os pagamentos abrem só para consulta.</p>
        )}
      </div>
      <div className="flex items-center gap-3 border-b border-linha-escura px-4">
        <Search size={18} strokeWidth={1.75} aria-hidden="true" className="flex-shrink-0 text-texto-escuro-2" />
        <input
          role="combobox"
          aria-expanded={linhas.length > 0}
          aria-controls={idLista}
          aria-activedescendant={linhas.length > 0 ? `${idLista}-${indice}` : undefined}
          aria-autocomplete="list"
          aria-label="Buscar o item do Custo Real"
          placeholder="Descrição, código, grupo ou número (ex.: 2.4)"
          value={digitado}
          onChange={e => {
            setDigitado(e.target.value)
            setEscolhido(0)
          }}
          onKeyDown={teclar}
          spellCheck={false}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 bg-transparent text-[14px] text-papel placeholder:text-texto-escuro-2 focus:outline-none"
        />
        <kbd className="flex-shrink-0 border border-linha-escura px-1.5 py-px font-mono text-[10px] text-texto-escuro-2">Esc</kbd>
      </div>

      <ul id={idLista} role="listbox" aria-label="Itens do Custo Real" className="max-h-[50vh] overflow-y-auto py-1.5 empty:hidden">
        {linhas.map((l, i) => {
          const ativo = i === indice
          return (
            <li
              key={l.item.id}
              id={`${idLista}-${i}`}
              role="option"
              aria-selected={ativo}
              ref={ativo ? el => el?.scrollIntoView({ block: 'nearest' }) : undefined}
              onMouseMove={() => setEscolhido(i)}
              onMouseDown={e => e.preventDefault()}
              onClick={() => onEscolher(l.item)}
              className={cn('relative flex cursor-pointer items-center gap-3 px-4 py-2', ativo && 'bg-grafite-2')}
            >
              <span aria-hidden="true" className={cn('absolute inset-y-1 left-0 w-[3px] bg-sinal', ativo ? 'opacity-100' : 'opacity-0')} />
              <span className="w-10 flex-shrink-0 font-mono text-xs text-texto-escuro-2">{l.numero}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] text-papel">{l.item.descricao}</span>
                <span className="block truncate text-xs text-texto-escuro-2">
                  {[l.grupo, l.item.codigo].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="flex-shrink-0 text-right font-mono text-xs leading-snug">
                <span className={cn('block', l.pago > 0 ? 'text-ok-escuro' : 'text-texto-escuro-2')}>
                  {l.pago > 0 ? `pago ${fmtCurrency(l.pago)}` : 'nada pago'}
                </span>
                <span className="block text-texto-escuro-2">de {fmtCurrency(l.total)}</span>
              </span>
            </li>
          )
        })}
      </ul>

      {vazio && (
        <p role="status" className="px-4 py-6 text-[13px] text-texto-escuro-2">
          {vazio}
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {lidos && digitado.trim() ? `${linhas.length} ite${linhas.length === 1 ? 'm' : 'ns'}` : ''}
      </p>

      <div className="flex items-center gap-4 border-t border-linha-escura px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-texto-escuro-2">
        <span>↑ ↓ escolher</span>
        <span>Enter abrir os pagamentos</span>
        <span>Esc fechar</span>
        {lidos && <span className="ml-auto normal-case tracking-normal">{lidos.linhas.length} itens no Custo Real</span>}
      </div>
    </Dialogo>
  )
}

// ── Peças ───────────────────────────────────────────────────────────────────────

/**
 * Janela da marca, como a busca rápida (BuscaRapida.tsx): <dialog> nativo, que prende o foco,
 * fecha com Esc e devolve o foco ao "+ Novo" ao fechar. Clicar fora também fecha.
 */
function Dialogo({ titulo, largura, onFechar, children }: { titulo: string; largura: string; onFechar: () => void; children: ReactNode }) {
  return (
    <dialog
      ref={d => {
        if (!d || d.open) return
        d.showModal()
        d.querySelector<HTMLElement>('input, button')?.focus()
      }}
      onClose={onFechar}
      onClick={e => {
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
      aria-label={titulo}
      className={cn(
        'marca mx-auto mb-auto mt-[12vh] max-w-none overflow-hidden border border-linha-escura bg-grafite p-0 text-papel shadow-2xl backdrop:bg-black/60',
        largura,
      )}
    >
      {children}
    </dialog>
  )
}

/** Enquanto lê (ou se a leitura falhou), antes de abrir o formulário. */
function Aviso({ titulo, carregando = false, onFechar, children }: { titulo: string; carregando?: boolean; onFechar: () => void; children: ReactNode }) {
  return (
    <Dialogo titulo={titulo} largura="w-[min(420px,calc(100vw-2rem))]" onFechar={onFechar}>
      <div className="flex items-center gap-3 px-5 py-4" role="status">
        {carregando && (
          <span aria-hidden="true" className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-white/15 border-t-sinal" />
        )}
        <p className="text-[13px] text-texto-escuro-3">{children}</p>
      </div>
      <div className="flex justify-end border-t border-linha-escura px-5 py-3">
        <button
          type="button"
          onClick={onFechar}
          className="h-8 border border-linha-escura px-3 text-[13px] text-texto-escuro-3 transition-colors hover:bg-grafite-2 hover:text-papel focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sinal"
        >
          {carregando ? 'Cancelar' : 'Fechar'}
        </button>
      </div>
    </Dialogo>
  )
}
