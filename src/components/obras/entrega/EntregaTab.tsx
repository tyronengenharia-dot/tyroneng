'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabaseClient'
import { Btn, Input, LoadingSpinner, Modal, Select } from '@/components/ui'
import { cn, fmtDate } from '@/lib/utils'
import { MODELO_SISTEMAS } from '@/lib/entregaModelo'
import { duracao, periodicidade, type GarantiaItem, type ManutencaoItem } from '@/lib/painel/entrega'

// Aba "Entrega" da obra (item 5.03, migration 0056): vistoria final, termo,
// garantias e manual de uso e manutenção. A equipe monta aqui; o cliente vê no
// painel (/painel/obra/<id>/entrega) e confirma o recebimento por lá.

type Props = { obra_id: string }

type Entrega = {
  obra_id: string
  status: 'preparando' | 'vistoria' | 'entregue'
  vistoria_em: string | null
  entregue_em: string | null
  mensagem: string | null
  termo_documento_id: string | null
  manual_documento_id: string | null
  manual_publicado_em: string | null
  recebido_em: string | null
  recebido_por_nome: string | null
  recebido_comentario: string | null
  recebido_ressalvas: { descricao: string }[] | null
}
type Pendencia = { id: string; ambiente: string | null; descricao: string; prazo: string | null; resolvida_em: string | null; ordem: number }
type Sistema = {
  id: string
  nome: string
  fornecedor: string | null
  cuidados: string | null
  garantias: GarantiaItem[]
  manutencoes: ManutencaoItem[]
  ordem: number
}
type Doc = { id: string; nome: string; visivel_cliente: boolean }

const STATUS = [
  { value: 'preparando', label: 'Preparando (só a equipe vê)' },
  { value: 'vistoria', label: 'Vistoria final' },
  { value: 'entregue', label: 'Entregue' },
]

const areaCls =
  'w-full resize-y bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-white/30'

const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })

function falha(onde: string, e: { code?: string; message?: string }) {
  console.error(`[entrega] ${onde}`, e)
  if (e.code === '23514') return toast.error('Confira os campos: algum valor está fora do permitido')
  if (e.code === '42501') return toast.error(e.message ?? 'Sem permissão')
  toast.error(`Não foi possível salvar (${e.code ?? 'erro'})`)
}

function Bloco({ titulo, sub, acao, children }: { titulo: string; sub?: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-white">{titulo}</p>
          {sub && <p className="mt-0.5 max-w-2xl text-xs text-white/35">{sub}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  )
}

export function EntregaTab({ obra_id }: Props) {
  const [carregando, setCarregando] = useState(true)
  const [semMigracao, setSemMigracao] = useState(false)
  const [entrega, setEntrega] = useState<Entrega | null>(null)
  const [pendencias, setPendencias] = useState<Pendencia[]>([])
  const [sistemas, setSistemas] = useState<Sistema[]>([])
  const [docs, setDocs] = useState<Doc[]>([])
  const [editando, setEditando] = useState<Sistema | 'novo' | null>(null)

  const carregar = useCallback(async () => {
    const [e, p, s, d] = await Promise.all([
      supabase.from('obra_entrega').select('*').eq('obra_id', obra_id).maybeSingle(),
      supabase.from('obra_vistoria_pendencias').select('id, ambiente, descricao, prazo, resolvida_em, ordem').eq('obra_id', obra_id).order('ordem').order('criado_em'),
      supabase.from('obra_entrega_sistemas').select('id, nome, fornecedor, cuidados, garantias, manutencoes, ordem').eq('obra_id', obra_id).order('ordem').order('criado_em'),
      supabase.from('documentos_obras').select('id, nome, visivel_cliente').eq('obra_id', obra_id).order('created_at', { ascending: false }),
    ])
    if (e.error && (e.error.code === 'PGRST205' || e.error.code === '42P01')) {
      setSemMigracao(true)
      setCarregando(false)
      return
    }
    for (const [onde, r] of [['entrega', e], ['pendências', p], ['sistemas', s]] as const) {
      if (r.error) {
        console.error(`[entrega] ler ${onde}`, r.error)
        toast.error(`Não foi possível ler ${onde} (${r.error.code})`)
      }
    }
    setEntrega((e.data as Entrega | null) ?? null)
    setPendencias((p.data as Pendencia[]) ?? [])
    setSistemas((s.data as Sistema[]) ?? [])
    // documentos_obras.visivel_cliente vem da 0051; sem ela, a lista fica vazia
    setDocs((d.data as Doc[] | null) ?? [])
    setCarregando(false)
  }, [obra_id])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial da aba (busca no banco e preenche o estado)
    carregar()
  }, [carregar])

  if (carregando) return <LoadingSpinner />

  if (semMigracao) {
    return (
      <div className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-6">
        <p className="text-sm font-semibold text-amber-200">Entrega da obra: falta aplicar uma migration no banco</p>
        <p className="mt-2 text-sm text-amber-200/70">
          Aplique <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/0056_obra_entrega.sql</code> no SQL Editor do Supabase e
          recarregue esta página.
        </p>
      </div>
    )
  }

  async function comecar() {
    const { error } = await supabase.from('obra_entrega').insert({ obra_id })
    if (error) return falha('criar', error)
    carregar()
  }

  if (!entrega) {
    return (
      <Bloco titulo="Entrega da obra" sub="Vistoria final com o cliente, termo de entrega, garantias e manual de uso e manutenção, tudo dentro do painel Obra Aberta.">
        <p className="mb-4 max-w-2xl text-sm text-white/50">
          Comece quando a obra estiver perto do fim. Enquanto a entrega estiver em &ldquo;Preparando&rdquo;, só a equipe vê. Ela aparece para o cliente
          na vistoria final.
        </p>
        <Btn variant="primary" onClick={comecar}>Começar a entrega</Btn>
      </Bloco>
    )
  }

  return (
    <div className="space-y-5">
      <Situacao entrega={entrega} docs={docs} onSalvo={carregar} obra_id={obra_id} />
      <Pendencias obra_id={obra_id} lista={pendencias} onMudou={carregar} />
      <Bloco
        titulo="Manual, garantias e manutenções"
        sub="Um cartão por sistema da casa: cuidados de uso, prazos de garantia (contados da data de entrega) e manutenções com a frequência. O cliente vê as próximas manutenções com data."
        acao={
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => usarModelo(obra_id, sistemas, carregar)}>Usar modelo Tyron</Btn>
            <Btn variant="primary" onClick={() => setEditando('novo')}>+ Sistema</Btn>
          </div>
        }
      >
        {sistemas.length === 0 ? (
          <p className="text-sm text-white/35">
            Nenhum sistema ainda. &ldquo;Usar modelo Tyron&rdquo; cria 8 sistemas com cuidados, manutenções e prazos sugeridos para você revisar.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {sistemas.map(s => (
              <div key={s.id} className="rounded-xl border border-white/[0.08] bg-black/20 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{s.nome}</p>
                    {s.fornecedor && <p className="truncate text-xs text-white/35">{s.fornecedor}</p>}
                  </div>
                  <div className="flex flex-none gap-1.5">
                    <Btn onClick={() => setEditando(s)}>Editar</Btn>
                    <Btn variant="danger" onClick={() => excluirSistema(s, carregar)}>Excluir</Btn>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-xs text-white/55">
                  {s.garantias.map((g, i) => (
                    <li key={i}>
                      <span className="text-white/30">Garantia · </span>
                      {g.item}: <span className="text-white/80">{duracao(g.meses)}</span>
                    </li>
                  ))}
                  {s.manutencoes.map((m, i) => (
                    <li key={`m${i}`}>
                      <span className="text-white/30">Manutenção · </span>
                      {m.atividade} ({periodicidade(m.meses)})
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        <Publicacao entrega={entrega} temSistemas={sistemas.length > 0} onMudou={carregar} />
      </Bloco>

      {editando && (
        <ModalSistema
          obra_id={obra_id}
          sistema={editando === 'novo' ? null : editando}
          ordem={sistemas.length + 1}
          onClose={() => setEditando(null)}
          onSalvo={() => {
            setEditando(null)
            carregar()
          }}
        />
      )}
    </div>
  )
}

// ── Situação, datas, termo e recebimento ───────────────────────────────────────

function Situacao({ entrega, docs, onSalvo, obra_id }: { entrega: Entrega; docs: Doc[]; onSalvo: () => void; obra_id: string }) {
  const [f, setF] = useState(entrega)
  const [salvando, setSalvando] = useState(false)
  const recebida = !!entrega.recebido_em
  const set = <K extends keyof Entrega>(k: K, v: Entrega[K]) => setF(x => ({ ...x, [k]: v }))

  const opcoesDoc = [{ value: '', label: '— nenhum —' }, ...docs.map(d => ({ value: d.id, label: d.visivel_cliente ? d.nome : `${d.nome} (escondido do cliente)` }))]
  const escondido = (id: string | null) => !!id && docs.some(d => d.id === id && !d.visivel_cliente)

  async function salvar() {
    if (f.status === 'entregue' && !f.entregue_em) return toast.error('Informe a data da entrega')
    setSalvando(true)
    const dados: Partial<Entrega> = {
      vistoria_em: f.vistoria_em || null,
      mensagem: f.mensagem?.trim() || null,
      termo_documento_id: f.termo_documento_id || null,
      manual_documento_id: f.manual_documento_id || null,
    }
    if (!recebida) {
      dados.status = f.status
      dados.entregue_em = f.entregue_em || null
    }
    const { error } = await supabase.from('obra_entrega').update(dados).eq('obra_id', obra_id)
    setSalvando(false)
    if (error) return falha('salvar situação', error)
    toast.success('Entrega salva')
    onSalvo()
  }

  return (
    <Bloco
      titulo="Situação da entrega"
      sub="Em “Vistoria final” o cliente passa a ver a página Entrega no painel, com as pendências. Em “Entregue”, as garantias começam a contar e o titular pode confirmar o recebimento."
      acao={
        <a href={`/painel/obra/${obra_id}/entrega`} target="_blank" rel="noreferrer" className="text-xs text-white/50 underline underline-offset-4 hover:text-white">
          Ver como o cliente
        </a>
      }
    >
      {recebida && (
        <div className="mb-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4 text-sm text-emerald-100/90">
          Recebida por <strong>{entrega.recebido_por_nome}</strong> em {new Date(entrega.recebido_em!).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
          {entrega.recebido_ressalvas?.length ? `, com ${entrega.recebido_ressalvas.length} ressalva(s)` : ', sem ressalvas'}.
          {entrega.recebido_comentario && <span className="mt-1 block text-emerald-100/60">&ldquo;{entrega.recebido_comentario}&rdquo;</span>}
          <span className="mt-1 block text-xs text-emerald-100/50">Situação e data da entrega ficam travadas depois do recebimento.</span>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <Select label="Situação" value={f.status} disabled={recebida} options={STATUS} onChange={e => set('status', e.target.value as Entrega['status'])} />
        <Input label="Vistoria final" type="date" value={f.vistoria_em ?? ''} onChange={e => set('vistoria_em', e.target.value || null)} />
        <Input label="Data da entrega" type="date" value={f.entregue_em ?? ''} disabled={recebida} onChange={e => set('entregue_em', e.target.value || null)} />
      </div>
      <div className="mt-4">
        <label className="mb-1.5 block text-xs font-medium text-white/40">Mensagem da equipe na entrega (opcional)</label>
        <textarea
          rows={3}
          maxLength={1200}
          value={f.mensagem ?? ''}
          onChange={e => set('mensagem', e.target.value)}
          placeholder="Ex.: Foi um prazer construir com vocês. Qualquer coisa, estamos a uma mensagem de distância."
          className={areaCls}
        />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <Select label="Termo assinado (PDF, de Docs & Contratos)" value={f.termo_documento_id ?? ''} options={opcoesDoc} onChange={e => set('termo_documento_id', e.target.value || null)} />
          {escondido(f.termo_documento_id) && <p className="mt-1 text-xs text-amber-300/80">Este documento está escondido do cliente. Libere na aba Obra Aberta.</p>}
        </div>
        <div>
          <Select label="Manual em PDF (opcional)" value={f.manual_documento_id ?? ''} options={opcoesDoc} onChange={e => set('manual_documento_id', e.target.value || null)} />
          {escondido(f.manual_documento_id) && <p className="mt-1 text-xs text-amber-300/80">Este documento está escondido do cliente. Libere na aba Obra Aberta.</p>}
        </div>
      </div>
      <p className="mt-3 text-xs text-white/30">
        O painel já gera o termo de entrega com os dados da obra, as ressalvas da vistoria e o recebimento digital. O PDF assinado é opcional.
      </p>
      <div className="mt-4 flex justify-end">
        <Btn variant="primary" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Btn>
      </div>
    </Bloco>
  )
}

// ── Pendências da vistoria ─────────────────────────────────────────────────────

function Pendencias({ obra_id, lista, onMudou }: { obra_id: string; lista: Pendencia[]; onMudou: () => void }) {
  const [nova, setNova] = useState({ ambiente: '', descricao: '', prazo: '' })
  const abertas = lista.filter(p => !p.resolvida_em).length

  async function adicionar() {
    if (nova.descricao.trim().length < 3) return toast.error('Descreva a pendência')
    const { error } = await supabase.from('obra_vistoria_pendencias').insert({
      obra_id,
      ambiente: nova.ambiente.trim() || null,
      descricao: nova.descricao.trim(),
      prazo: nova.prazo || null,
      ordem: lista.length + 1,
    })
    if (error) return falha('adicionar pendência', error)
    setNova({ ambiente: '', descricao: '', prazo: '' })
    onMudou()
  }
  async function alternar(p: Pendencia) {
    const { error } = await supabase.from('obra_vistoria_pendencias').update({ resolvida_em: p.resolvida_em ? null : hoje() }).eq('id', p.id)
    if (error) return falha('atualizar pendência', error)
    onMudou()
  }
  async function excluir(p: Pendencia) {
    if (!confirm(`Excluir a pendência "${p.descricao}"?`)) return
    const { error } = await supabase.from('obra_vistoria_pendencias').delete().eq('id', p.id)
    if (error) return falha('excluir pendência', error)
    onMudou()
  }

  return (
    <Bloco
      titulo="Pendências da vistoria final"
      sub="O que a vistoria com o cliente apontou para corrigir. O cliente acompanha cada uma no painel. As abertas na hora do recebimento entram como ressalvas no termo."
      acao={lista.length ? <span className="text-xs text-white/40">{lista.length - abertas} de {lista.length} resolvidas</span> : undefined}
    >
      {lista.length > 0 && (
        <ul className="mb-4 divide-y divide-white/[0.06]">
          {lista.map(p => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <button
                onClick={() => alternar(p)}
                aria-label={p.resolvida_em ? 'Reabrir pendência' : 'Marcar como resolvida'}
                className={cn('grid size-5 flex-none place-items-center rounded border text-[11px]', p.resolvida_em ? 'border-emerald-400/50 bg-emerald-400/20 text-emerald-200' : 'border-white/20')}
              >
                {p.resolvida_em ? '✓' : ''}
              </button>
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm', p.resolvida_em ? 'text-white/35 line-through' : 'text-white/85')}>
                  {p.ambiente && <span className="text-white/40">{p.ambiente} · </span>}
                  {p.descricao}
                </p>
                <p className="text-xs text-white/30">
                  {p.resolvida_em ? `Resolvida em ${fmtDate(p.resolvida_em)}` : p.prazo ? `Prazo: ${fmtDate(p.prazo)}` : 'Sem prazo'}
                </p>
              </div>
              <button onClick={() => excluir(p)} className="text-xs text-white/30 hover:text-red-300">Excluir</button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 md:grid-cols-[160px_1fr_160px_auto] md:items-end">
        <Input label="Ambiente" placeholder="Suíte" maxLength={60} value={nova.ambiente} onChange={e => setNova(n => ({ ...n, ambiente: e.target.value }))} />
        <Input label="Pendência" placeholder="Ajustar a porta do armário" maxLength={300} value={nova.descricao} onChange={e => setNova(n => ({ ...n, descricao: e.target.value }))} />
        <Input label="Prazo" type="date" value={nova.prazo} onChange={e => setNova(n => ({ ...n, prazo: e.target.value }))} />
        <Btn onClick={adicionar} className="h-[42px]">Adicionar</Btn>
      </div>
    </Bloco>
  )
}

// ── Publicação de garantias e manual ───────────────────────────────────────────

function Publicacao({ entrega, temSistemas, onMudou }: { entrega: Entrega; temSistemas: boolean; onMudou: () => void }) {
  const [conferi, setConferi] = useState(false)
  async function mudar(publicar: boolean) {
    const { data: u } = await supabase.auth.getUser()
    const { error } = await supabase
      .from('obra_entrega')
      .update(publicar ? { manual_publicado_em: new Date().toISOString(), manual_publicado_por: u.user?.id ?? null } : { manual_publicado_em: null, manual_publicado_por: null })
      .eq('obra_id', entrega.obra_id)
    if (error) return falha('publicar', error)
    toast.success(publicar ? 'Garantias e manual publicados no painel' : 'Garantias e manual tirados do painel')
    setConferi(false)
    onMudou()
  }

  if (entrega.manual_publicado_em) {
    return (
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-4">
        <p className="text-sm text-emerald-100/85">Publicado no painel do cliente em {new Date(entrega.manual_publicado_em).toLocaleDateString('pt-BR')}.</p>
        <Btn onClick={() => mudar(false)}>Tirar do painel</Btn>
      </div>
    )
  }
  return (
    <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-4">
      <p className="text-sm text-amber-100/90">O cliente ainda não vê garantias nem manual.</p>
      <p className="mt-1 text-xs text-amber-100/60">
        Os prazos do modelo são sugestões e não foram conferidos item a item com a norma. Antes de publicar, confira cada prazo com o contrato da obra e com a
        ABNT NBR 17170:2022 (garantias de edificações). Solidez e segurança: 5 anos pelo Código Civil, art. 618.
      </p>
      <label className="mt-3 flex items-center gap-2 text-sm text-white/70">
        <input type="checkbox" checked={conferi} onChange={e => setConferi(e.target.checked)} className="size-4 accent-white" />
        Conferi os prazos com o contrato e a NBR 17170
      </label>
      <div className="mt-3">
        <Btn variant="primary" disabled={!conferi || !temSistemas} onClick={() => mudar(true)}>Publicar para o cliente</Btn>
      </div>
    </div>
  )
}

// ── Sistemas ─────────────────────────────────────────────────────────────────

async function usarModelo(obra_id: string, existentes: Sistema[], onMudou: () => void) {
  const nomes = new Set(existentes.map(s => s.nome.trim().toLowerCase()))
  const novos = MODELO_SISTEMAS.filter(m => !nomes.has(m.nome.toLowerCase()))
  if (!novos.length) return toast('Todos os sistemas do modelo já estão na obra')
  const { error } = await supabase.from('obra_entrega_sistemas').insert(
    novos.map((m, i) => ({ obra_id, nome: m.nome, cuidados: m.cuidados, garantias: m.garantias, manutencoes: m.manutencoes, ordem: existentes.length + i + 1 })),
  )
  if (error) return falha('usar modelo', error)
  toast.success(`${novos.length} sistema(s) criados. Revise os prazos antes de publicar.`)
  onMudou()
}

async function excluirSistema(s: Sistema, onMudou: () => void) {
  if (!confirm(`Excluir o sistema "${s.nome}" com as garantias e manutenções dele?`)) return
  const { error } = await supabase.from('obra_entrega_sistemas').delete().eq('id', s.id)
  if (error) return falha('excluir sistema', error)
  onMudou()
}

function ModalSistema({ obra_id, sistema, ordem, onClose, onSalvo }: { obra_id: string; sistema: Sistema | null; ordem: number; onClose: () => void; onSalvo: () => void }) {
  const [nome, setNome] = useState(sistema?.nome ?? '')
  const [fornecedor, setFornecedor] = useState(sistema?.fornecedor ?? '')
  const [cuidados, setCuidados] = useState(sistema?.cuidados ?? '')
  const [garantias, setGarantias] = useState<GarantiaItem[]>(sistema?.garantias ?? [])
  const [manutencoes, setManutencoes] = useState<ManutencaoItem[]>(sistema?.manutencoes ?? [])
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    if (nome.trim().length < 2) return toast.error('Dê um nome ao sistema')
    const g = garantias.map(x => ({ item: x.item.trim(), meses: Math.round(Number(x.meses)) }))
    const m = manutencoes.map(x => ({ atividade: x.atividade.trim(), meses: Math.round(Number(x.meses)), quem: x.quem }))
    if (g.some(x => x.item.length < 2 || !(x.meses >= 1 && x.meses <= 360))) return toast.error('Cada garantia precisa de um item e de 1 a 360 meses')
    if (m.some(x => x.atividade.length < 3 || !(x.meses >= 1 && x.meses <= 120))) return toast.error('Cada manutenção precisa de uma atividade e de 1 a 120 meses')
    setSalvando(true)
    const dados = { nome: nome.trim(), fornecedor: fornecedor.trim() || null, cuidados: cuidados.trim() || null, garantias: g, manutencoes: m }
    const { error } = sistema
      ? await supabase.from('obra_entrega_sistemas').update(dados).eq('id', sistema.id)
      : await supabase.from('obra_entrega_sistemas').insert({ ...dados, obra_id, ordem })
    setSalvando(false)
    if (error) return falha('salvar sistema', error)
    onSalvo()
  }

  return (
    <Modal
      title={sistema ? `Editar ${sistema.nome}` : 'Novo sistema'}
      subtitle="Garantias contam da data de entrega. Manutenções aparecem para o cliente com a próxima data."
      onClose={onClose}
      width="max-w-2xl"
      footer={
        <div className="flex justify-end gap-2">
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn variant="primary" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Btn>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Sistema" required maxLength={80} value={nome} onChange={e => setNome(e.target.value)} placeholder="Impermeabilização" />
          <Input label="Fornecedor / marca (opcional)" maxLength={160} value={fornecedor} onChange={e => setFornecedor(e.target.value)} placeholder="Ex.: Manta asfáltica Viapol, instalada por…" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-white/40">Uso e cuidados (o que fazer e o que evitar)</label>
          <textarea rows={4} maxLength={3000} value={cuidados} onChange={e => setCuidados(e.target.value)} className={areaCls} />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-medium text-white/40">Garantias</p>
            <Btn onClick={() => setGarantias(l => [...l, { item: '', meses: 12 }])}>+ Garantia</Btn>
          </div>
          {garantias.map((g, i) => (
            <div key={i} className="mb-2 grid grid-cols-[1fr_110px_auto] items-center gap-2">
              <Input aria-label="O que a garantia cobre" placeholder="O que cobre" value={g.item} maxLength={140} onChange={e => setGarantias(l => l.map((x, j) => (j === i ? { ...x, item: e.target.value } : x)))} />
              <Input aria-label="Meses de garantia" type="number" min={1} max={360} value={g.meses} onChange={e => setGarantias(l => l.map((x, j) => (j === i ? { ...x, meses: Number(e.target.value) } : x)))} />
              <button onClick={() => setGarantias(l => l.filter((_, j) => j !== i))} className="px-2 text-xs text-white/30 hover:text-red-300" aria-label="Remover garantia">✕</button>
            </div>
          ))}
          {garantias.length > 0 && <p className="text-[11px] text-white/30">Prazo em meses (60 = 5 anos).</p>}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-medium text-white/40">Manutenções</p>
            <Btn onClick={() => setManutencoes(l => [...l, { atividade: '', meses: 12, quem: 'proprietario' }])}>+ Manutenção</Btn>
          </div>
          {manutencoes.map((m, i) => (
            <div key={i} className="mb-2 grid grid-cols-[1fr_90px_150px_auto] items-center gap-2">
              <Input aria-label="Atividade" placeholder="Atividade" value={m.atividade} maxLength={200} onChange={e => setManutencoes(l => l.map((x, j) => (j === i ? { ...x, atividade: e.target.value } : x)))} />
              <Input aria-label="A cada quantos meses" type="number" min={1} max={120} value={m.meses} onChange={e => setManutencoes(l => l.map((x, j) => (j === i ? { ...x, meses: Number(e.target.value) } : x)))} />
              <Select
                aria-label="Quem faz"
                value={m.quem}
                options={[{ value: 'proprietario', label: 'Proprietário' }, { value: 'especializada', label: 'Especializada' }]}
                onChange={e => setManutencoes(l => l.map((x, j) => (j === i ? { ...x, quem: e.target.value as ManutencaoItem['quem'] } : x)))}
              />
              <button onClick={() => setManutencoes(l => l.filter((_, j) => j !== i))} className="px-2 text-xs text-white/30 hover:text-red-300" aria-label="Remover manutenção">✕</button>
            </div>
          ))}
          {manutencoes.length > 0 && <p className="text-[11px] text-white/30">Frequência em meses (1 = todo mês, 12 = todo ano).</p>}
        </div>
      </div>
    </Modal>
  )
}
