'use client'

import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabaseClient'
import {
  getLicitacoes,
  createLicitacao,
  updateLicitacao,
  updateStatus,
  addChecklistItem,
  updateChecklistItem,
  deleteChecklistItem,
} from '@/services/licitacaoService'
import { Licitacao, LicitacaoFormData, LicitacaoStatus, ChecklistItem, ChecklistCategoria } from '@/types/licitacao'
import { LicitacaoSidebar } from '@/components/licitacoes/LicitacaoSidebar'
import { LicitacaoTopbar } from '@/components/licitacoes/LicitacaoTopbar'
import { LicitacaoMetrics } from '@/components/licitacoes/LicitacaoMetrics'
import { LicitacaoDisputa } from '@/components/licitacoes/LicitacaoDisputa'
import { ChecklistTable } from '@/components/licitacoes/ChecklistTable'
import { LicitacaoForm } from '@/components/licitacoes/LicitacaoForm'
import { HistoricoLicitacao } from '@/components/licitacoes/HistoricoLicitacao'
import { TarefasLicitacao } from '@/components/licitacoes/TarefasLicitacao'
import { CustosLicitacao } from '@/components/licitacoes/CustosLicitacao'
import { lerSessaoCentral, comNovaTentativa, mensagemFalhaLeitura } from '@/lib/licitacaoSessao'
import { mensagemErroMover, statusDaEtapa, type Etapa } from '@/lib/licitacaoKanban'


export default function LicitacoesPage() {
  const [licitacoes, setLicitacoes] = useState<Licitacao[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Licitacao | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [papel, setPapel] = useState<string | null>(null)
  const isAdmin = papel === 'admin'
  const [falha, setFalha] = useState<string | null>(null)
  // Muda a cada movimentação feita aqui, para o histórico recarregar.
  const [versaoHistorico, setVersaoHistorico] = useState(0)

  const selected = licitacoes.find(l => l.id === selectedId) ?? null

  // Uma leitura só da sessão guardada (sem ida ao servidor de login): menos tempo segurando a trava do Supabase.
  useEffect(() => {
    lerSessaoCentral(supabase)
      .then(s => { setUserId(s.userId); setPapel(s.papel) })
      .catch(() => { /* sem sessão legível: a página segue só com leitura */ })
  }, [])

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setFalha(null)
      // Falha da trava de login ("Lock broken… steal") é repetida; antes, ela deixava a lista vazia sem aviso.
      const data = await comNovaTentativa(() => getLicitacoes())
      setLicitacoes(data)
      // O Painel abre uma licitação específica com ?id=.
      const pedida = new URLSearchParams(window.location.search).get('id')
      if (!selectedId && data.length > 0) setSelectedId(data.find(l => l.id === pedida)?.id ?? data[0].id)
    } catch (e) {
      console.error('Minhas licitações: leitura falhou', e)
      setFalha(mensagemFalhaLeitura(e))
    } finally {
      setLoading(false)
    }
  }, []) // eslint-disable-line

  useEffect(() => { load() }, []) // eslint-disable-line

  // Atualiza o checklist de uma licitação no estado local
  function patchChecklist(fn: (items: ChecklistItem[]) => ChecklistItem[]) {
    setLicitacoes(prev =>
      prev.map(l => l.id === selectedId ? { ...l, checklist: fn(l.checklist) } : l)
    )
  }

  // ─── licitação ──────────────────────────────────────────────────────────────

  async function handleSave(data: LicitacaoFormData) {
    if (!userId) return
    setSaving(true)
    try {
      if (editTarget) {
        await updateLicitacao(editTarget.id, data, editTarget.checklist)
        setLicitacoes(prev =>
          prev.map(l => l.id === editTarget.id ? { ...l, ...data } : l)
        )
      } else {
        const nova = await createLicitacao(data, userId)
        setLicitacoes(prev => [nova, ...prev])
        setSelectedId(nova.id)
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(status: LicitacaoStatus) {
    if (!selectedId) return
    // A data do resultado acompanha a etapa, como no banco (migração 0043).
    const decidida = status === 'ganhou' || status === 'perdeu'
    const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
    setLicitacoes(prev => prev.map(l => l.id === selectedId
      ? { ...l, status, resultadoEm: decidida ? (l.resultadoEm || hoje) : '' } : l))
    await updateStatus(selectedId, status)
  }

  // 2.069 · Mesma movimentação do Kanban (licitacao_mover, 0051): confere a etapa que a tela mostrava.
  async function handleEtapaChange(para: Etapa, motivo: string | null): Promise<string | null> {
    const lic = licitacoes.find(l => l.id === selectedId)
    if (!lic) return null
    const de = lic.etapa ?? null
    const decidida = statusDaEtapa(para) === 'ganhou' || statusDaEtapa(para) === 'perdeu'
    const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
    setLicitacoes(prev => prev.map(l => l.id === lic.id ? { ...l, etapa: para, etapaDesde: new Date().toISOString(),
      status: statusDaEtapa(para), resultadoEm: decidida ? (l.resultadoEm || hoje) : '' } : l))
    const { error } = await supabase.rpc('licitacao_mover', { p_id: lic.id, p_de: de, p_para: para, p_motivo: motivo })
    if (error) {
      // Volta ao que o banco tem (no conflito, a etapa em que outra pessoa deixou).
      setLicitacoes(prev => prev.map(l => l.id === lic.id ? lic : l))
      getLicitacoes().then(setLicitacoes).catch(() => {})
      return mensagemErroMover(error)
    }
    setVersaoHistorico(v => v + 1)
    return null
  }

  // ─── checklist ──────────────────────────────────────────────────────────────

  async function handleAddItem(nome: string, categoria: ChecklistCategoria) {
    if (!selectedId) return
    const item = await addChecklistItem(selectedId, {
      nome, categoria, status: 'pendente',
      descricao: undefined,
      observacao: undefined
    })
    patchChecklist(items => [...items, item])
  }

  async function handleCycleStatus(itemId: string) {
    const cycle: Record<string, ChecklistItem['status']> = {
      pendente: 'andamento', andamento: 'concluido', concluido: 'pendente',
    }
    const item = selected?.checklist.find(i => i.id === itemId)
    if (!item) return
    const next = cycle[item.status]
    patchChecklist(items => items.map(i => i.id === itemId ? { ...i, status: next } : i))
    await updateChecklistItem(itemId, { status: next })
  }

  async function handleChangeStatus(itemId: string, status: ChecklistItem['status']) {
    patchChecklist(items => items.map(i => i.id === itemId ? { ...i, status } : i))
    await updateChecklistItem(itemId, { status })
  }

  async function handleDeleteItem(itemId: string) {
    patchChecklist(items => items.filter(i => i.id !== itemId))
    await deleteChecklistItem(itemId)
  }

  // ─── render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-zinc-500">Carregando licitações...</p>
        </div>
      </div>
    )
  }

  if (falha) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div role="alert" className="max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-center">
          <p className="text-sm text-amber-200">{falha}</p>
          <button onClick={() => load()}
            className="mt-4 bg-blue-600 hover:bg-blue-700 text-white text-sm px-5 py-2 rounded-lg transition-colors">
            Tentar de novo
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full text-white overflow-hidden">
      <LicitacaoSidebar
        licitacoes={licitacoes}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onNew={() => { setEditTarget(null); setModalOpen(true) }}
      />

      <main className="flex-1 flex flex-col overflow-hidden">
        {selected ? (
          <>
            <LicitacaoTopbar
              lic={selected}
              onStatusChange={handleStatusChange}
              onEtapaChange={handleEtapaChange}
              onEdit={() => { setEditTarget(selected); setModalOpen(true) }}
            />
            <div className="flex-1 overflow-y-auto p-7 space-y-5">
              <LicitacaoMetrics lic={selected} onEdit={() => { setEditTarget(selected); setModalOpen(true) }} />
              <LicitacaoDisputa
                lic={selected}
                onEdit={() => { setEditTarget(selected); setModalOpen(true) }}
              />
              <ChecklistTable
                items={selected.checklist}
                onAddItem={handleAddItem}
                onCycleStatus={handleCycleStatus}
                onChangeStatus={handleChangeStatus}
                onDelete={handleDeleteItem}
              />
              <TarefasLicitacao licitacaoId={selected.id} meuId={userId} isAdmin={isAdmin}
                datas={{ entrega: selected.dataEntrega || null, disputa: selected.dataDisputa || null }} />
              <CustosLicitacao licitacaoId={selected.id} meuId={userId} isAdmin={isAdmin} />
              <HistoricoLicitacao licitacaoId={selected.id} meuId={userId} versao={versaoHistorico} isAdmin={isAdmin} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-zinc-600">
            <span className="text-5xl opacity-30">📋</span>
            <p className="text-sm">Nenhuma licitação ainda.</p>
            <button
              onClick={() => { setEditTarget(null); setModalOpen(true) }}
              className="mt-2 bg-blue-600 hover:bg-blue-700 text-white text-sm px-5 py-2 rounded-lg transition-colors"
            >
              + Nova Licitação
            </button>
          </div>
        )}
      </main>

      {modalOpen && (
        <LicitacaoForm
          licitacao={editTarget}
          saving={saving}
          onSave={handleSave}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  )
}
