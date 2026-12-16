'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { FileUp, Link2, Lock, X } from 'lucide-react'
import {
  getDocumentosByObra,
  createDocumento,
  deleteDocumento,
  enviarDocumentoComArquivo,
  usoDocumentos,
  limparDocumentosSoltos,
  type UsoDocumentos,
} from '@/services/equipeService'
import { Documento, DocumentoTipo } from '@/types'
import { Btn, EmptyState, LoadingSpinner, Modal, Input, Select } from '@/components/ui'
import { fmtDate, cn } from '@/lib/utils'
import {
  ACEITA_DOCUMENTO,
  LIMITE_DOCUMENTO,
  TIPOS_DOCUMENTO,
  caminhoDoLink,
  extensao,
  nomeSemExtensao,
  tamanhoLegivel,
} from '@/lib/obraDocumentos'

type Props = { obra_id: string }

// ── Icon por tipo ─────────────────────────────────────────────────────────────

const tipoConfig: Record<DocumentoTipo, { icon: string; bg: string; label: string }> = {
  contrato: { icon: '📋', bg: 'bg-purple-500/15', label: 'Contrato' },
  projeto:  { icon: '📐', bg: 'bg-blue-500/15',   label: 'Projeto' },
  art:      { icon: '🔏', bg: 'bg-amber-500/15',  label: 'ART/RRT' },
  foto:     { icon: '🖼',  bg: 'bg-teal-500/15',   label: 'Foto' },
  planilha: { icon: '📊', bg: 'bg-green-500/15',  label: 'Planilha' },
  outro:    { icon: '📄', bg: 'bg-white/5',        label: 'Outro' },
}

/** Tipo sugerido pelo arquivo escolhido (a equipe pode trocar). */
function tipoPeloArquivo(nome: string, atual: DocumentoTipo): DocumentoTipo {
  if (atual !== 'outro') return atual
  const ext = extensao(nome)
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'foto'
  if (['xls', 'xlsx'].includes(ext)) return 'planilha'
  const n = nome.toLowerCase()
  if (/\bart\b|\brrt\b/.test(n)) return 'art'
  if (n.includes('contrato')) return 'contrato'
  if (n.includes('projeto') || n.includes('planta')) return 'projeto'
  return atual
}

// ── Modal ─────────────────────────────────────────────────────────────────────

function DocumentoModal({
  obra_id,
  onClose,
  onSuccess,
}: {
  obra_id: string
  onClose: () => void
  onSuccess: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [modo, setModo] = useState<'arquivo' | 'link'>('arquivo')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [arrastando, setArrastando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({
    nome:        '',
    tipo:        'outro' as DocumentoTipo,
    descricao:   '',
    url:         '',
    data_upload: new Date().toISOString().slice(0, 10),
  })
  const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }))

  function escolher(f: File | undefined) {
    if (!f) return
    if (!TIPOS_DOCUMENTO[extensao(f.name)]) {
      toast.error('Tipo de arquivo não aceito. Use PDF, imagem, Word ou Excel.')
      return
    }
    if (f.size > LIMITE_DOCUMENTO) {
      toast.error(`Arquivo de ${tamanhoLegivel(f.size)}: o limite é ${tamanhoLegivel(LIMITE_DOCUMENTO)}.`)
      return
    }
    setArquivo(f)
    setForm(p => ({ ...p, nome: p.nome.trim() ? p.nome : nomeSemExtensao(f.name), tipo: tipoPeloArquivo(f.name, p.tipo) }))
  }

  async function handleSave() {
    if (!form.nome.trim()) { toast.error('Informe o nome do documento'); return }
    const base = {
      obra_id,
      nome: form.nome.trim(),
      tipo: form.tipo,
      descricao: form.descricao,
      data_upload: form.data_upload,
    }
    if (modo === 'arquivo') {
      if (!arquivo) { toast.error('Escolha o arquivo'); return }
      setSaving(true)
      const r = await enviarDocumentoComArquivo(base, arquivo)
      setSaving(false)
      if (!r.ok) { toast.error(r.erro); return }
      toast.success('Documento enviado!')
    } else {
      const url = form.url.trim()
      if (url && !/^https?:\/\//i.test(url)) { toast.error('O link precisa começar com https://'); return }
      setSaving(true)
      const ok = await createDocumento({ ...base, url })
      setSaving(false)
      if (!ok) { toast.error('Erro ao salvar'); return }
      toast.success('Documento registrado!')
    }
    onSuccess()
    onClose()
  }

  const aba = (m: typeof modo, rotulo: string, Icone: typeof FileUp) => (
    <button
      type="button"
      role="tab"
      aria-selected={modo === m}
      onClick={() => setModo(m)}
      className={cn(
        'flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
        modo === m ? 'bg-white/10 text-white' : 'text-white/45 hover:text-white/75',
      )}
    >
      <Icone size={14} aria-hidden="true" /> {rotulo}
    </button>
  )

  return (
    <Modal
      title="Adicionar documento"
      subtitle="Envie o arquivo ou registre um link desta obra"
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn variant="primary" size="md" onClick={handleSave} disabled={saving}>
            {saving ? (modo === 'arquivo' ? 'Enviando...' : 'Salvando...') : modo === 'arquivo' ? 'Enviar' : 'Salvar'}
          </Btn>
        </>
      }
    >
      <div role="tablist" aria-label="Como adicionar" className="flex gap-1 rounded-xl border border-white/[0.08] bg-black/20 p-1">
        {aba('arquivo', 'Enviar arquivo', FileUp)}
        {aba('link', 'Colar link', Link2)}
      </div>

      {modo === 'arquivo' ? (
        <div>
          <div
            onDragOver={e => { e.preventDefault(); setArrastando(true) }}
            onDragLeave={() => setArrastando(false)}
            onDrop={e => { e.preventDefault(); setArrastando(false); escolher(e.dataTransfer.files[0]) }}
            className={cn(
              'relative rounded-xl border-2 border-dashed p-5 text-center transition-colors',
              arrastando ? 'border-[#c8f65d] bg-[#c8f65d]/5' : arquivo ? 'border-white/15 bg-white/[0.03]' : 'border-white/10 hover:border-white/25',
            )}
          >
            {arquivo ? (
              <div className="flex items-center gap-3 text-left">
                <FileUp size={20} className="shrink-0 text-[#c8f65d]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{arquivo.name}</p>
                  <p className="text-xs text-white/40">{tamanhoLegivel(arquivo.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setArquivo(null); if (entrada.current) entrada.current.value = '' }}
                  className="rounded-md p-1 text-white/40 transition hover:text-red-400"
                  aria-label="Trocar arquivo"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => entrada.current?.click()} className="w-full text-sm text-white/50">
                Arraste aqui ou <span className="text-[#c8f65d]">escolha o arquivo</span>
                <span className="mt-1 block text-xs text-white/30">PDF, imagem, Word ou Excel · até {tamanhoLegivel(LIMITE_DOCUMENTO)}</span>
              </button>
            )}
            <input
              ref={entrada}
              type="file"
              accept={ACEITA_DOCUMENTO}
              className="sr-only"
              tabIndex={-1}
              aria-label="Arquivo do documento"
              onChange={e => escolher(e.target.files?.[0])}
            />
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-white/35">
            <Lock size={11} aria-hidden="true" /> Guardado em área privada. O cliente só abre se você liberar na aba Obra Aberta.
          </p>
        </div>
      ) : (
        <Input label="Link / URL" type="url" placeholder="https://drive.google.com/..."
          value={form.url} onChange={e => set('url', e.target.value)} />
      )}

      <Input label="Nome do documento" required placeholder="Ex: Contrato Principal Prefeitura RJ"
        value={form.nome} onChange={e => set('nome', e.target.value)} />

      <Select label="Tipo" value={form.tipo} onChange={e => set('tipo', e.target.value)}
        options={Object.entries(tipoConfig).map(([v, c]) => ({ value: v, label: c.label }))} />

      <Input label="Descrição" placeholder="Observações sobre o documento"
        value={form.descricao} onChange={e => set('descricao', e.target.value)} />

      <Input label="Data" type="date"
        value={form.data_upload} onChange={e => set('data_upload', e.target.value)} />
    </Modal>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

const TIPO_ORDER: DocumentoTipo[] = ['contrato', 'art', 'projeto', 'planilha', 'foto', 'outro']

export function DocumentosTab({ obra_id }: Props) {
  const [docs, setDocs]       = useState<Documento[]>([])
  const [uso, setUso]         = useState<UsoDocumentos | 'sem-migracao' | null>(null)
  const [loading, setLoading] = useState(true)
  const [modal, setModal]     = useState(false)
  const [limpando, setLimpando] = useState(false)

  async function load() {
    const [data, u] = await Promise.all([getDocumentosByObra(obra_id), usoDocumentos(obra_id)])
    setDocs(data)
    setUso(u)
    setLoading(false)
  }

  useEffect(() => {
    let active = true
    Promise.all([getDocumentosByObra(obra_id), usoDocumentos(obra_id)]).then(([data, u]) => {
      if (!active) return
      setDocs(data)
      setUso(u)
      setLoading(false)
    })
    return () => { active = false }
  }, [obra_id])

  async function handleDelete(doc: Documento) {
    const temArquivo = !!caminhoDoLink(doc.url)
    if (!confirm(temArquivo ? `Excluir "${doc.nome}" e apagar o arquivo? Não dá para desfazer.` : 'Excluir este documento?')) return
    const ok = await deleteDocumento(doc.id, doc.url)
    if (!ok) { toast.error('Não foi possível excluir'); return }
    toast.success('Documento removido')
    load()
  }

  async function limpar() {
    if (!uso || uso === 'sem-migracao' || !uso.soltos.length) return
    if (!confirm(`Apagar ${uso.soltos.length} arquivo(s) que nenhum documento usa (${tamanhoLegivel(uso.soltos_bytes)})? Não dá para desfazer.`)) return
    setLimpando(true)
    const ok = await limparDocumentosSoltos(uso.soltos)
    setLimpando(false)
    if (!ok) { toast.error('Não foi possível apagar'); return }
    toast.success('Espaço liberado')
    load()
  }

  if (loading) return <LoadingSpinner />

  // Group by tipo
  const groups = TIPO_ORDER
    .map(tipo => ({
      tipo,
      config: tipoConfig[tipo],
      items: docs.filter(d => d.tipo === tipo),
    }))
    .filter(g => g.items.length > 0)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-base font-semibold text-white">Documentos & Contratos</p>
          <p className="text-xs text-white/30 mt-0.5">{docs.length} arquivos registrados</p>
        </div>
        <Btn variant="primary" onClick={() => setModal(true)}>+ Adicionar</Btn>
      </div>

      {/* Espaço dos arquivos enviados (0062) */}
      {uso === 'sem-migracao' ? (
        <p className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-xs text-amber-200/80">
          Para enviar arquivos (além de links), aplique <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/0062_obra_documentos.sql</code> no SQL Editor.
        </p>
      ) : uso && uso.arquivos > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-xs text-white/50">
          <span className="flex items-center gap-1.5">
            <Lock size={12} aria-hidden="true" />
            Arquivos guardados desta obra: <strong className="font-semibold text-white/85">{tamanhoLegivel(uso.bytes)}</strong>
            <span className="text-white/30">· {uso.arquivos} arquivo(s) · projeto inteiro {tamanhoLegivel(uso.total_projeto)}</span>
          </span>
          {uso.soltos.length > 0 && (
            <Btn onClick={limpar} disabled={limpando}>
              {limpando ? 'Apagando…' : `Liberar ${tamanhoLegivel(uso.soltos_bytes)} · ${uso.soltos.length} sem documento`}
            </Btn>
          )}
        </div>
      ) : null}

      {docs.length === 0 ? (
        <EmptyState message="Nenhum documento registrado nesta obra" />
      ) : (
        groups.map(group => (
          <div key={group.tipo}>
            <p className="text-[11px] font-semibold text-white/30 uppercase tracking-wider mb-3">
              {group.config.label}s
            </p>
            <div className="grid grid-cols-2 gap-3">
              {group.items.map(doc => {
                const arquivo = !!caminhoDoLink(doc.url)
                return (
                  <div
                    key={doc.id}
                    className="bg-[#0d0d0d] border border-white/[0.08] rounded-xl p-4 flex gap-3 group hover:border-white/15 transition-colors"
                  >
                    {/* Icon */}
                    <div className={cn(
                      'w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0',
                      group.config.bg
                    )}>
                      {group.config.icon}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white/90 truncate">{doc.nome}</p>
                      {doc.descricao && (
                        <p className="text-xs text-white/40 mt-0.5 truncate">{doc.descricao}</p>
                      )}
                      <p className="text-[11px] text-white/25 mt-1">
                        {fmtDate(doc.data_upload)}
                        {arquivo && (
                          <span> · {extensao(doc.url ?? '').toUpperCase()}{doc.tamanho_kb ? ` · ${tamanhoLegivel(doc.tamanho_kb * 1024)}` : ''}</span>
                        )}
                        {!arquivo && doc.url && <span> · link</span>}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-1.5 shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity items-start">
                      {doc.url && (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 text-[11px] font-medium bg-white/5 border border-white/10 text-white/50 rounded-lg hover:text-white hover:bg-white/10 transition-colors"
                        >
                          Abrir
                        </a>
                      )}
                      <Btn variant="danger" onClick={() => handleDelete(doc)}>✕</Btn>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))
      )}

      {modal && (
        <DocumentoModal
          obra_id={obra_id}
          onClose={() => setModal(false)}
          onSuccess={load}
        />
      )}
    </div>
  )
}
