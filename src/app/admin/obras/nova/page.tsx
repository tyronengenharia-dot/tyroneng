'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createObra } from '@/services/obraService'
import { supabase } from '@/lib/supabaseClient'
import { ObraStatus } from '@/types'
import { OBRA_STATUS } from '@/lib/obraStatus'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// Cadastro de obra (revisto em 15/12/2026, migration 0067). A obra nasce no
// primeiro contato com o cliente: só nome e cliente são obrigatórios. Valor sai
// do orçamento e datas do cronograma, então ficam para depois. Obra "Em orçamento"
// já nasce com o briefing liberado (0066) e abre na aba Briefing.

function Field({
  label,
  required,
  dica,
  error,
  children,
}: {
  label: string
  required?: boolean
  dica?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-white/40 mb-1.5">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      {children}
      {dica && !error && <p className="text-[11px] text-white/25 mt-1">{dica}</p>}
      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
    </div>
  )
}

const inputCls =
  'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white ' +
  'placeholder:text-white/20 focus:outline-none focus:border-white/30 transition-colors'

type FormState = {
  name:        string
  client:      string
  location:    string
  budget:      string
  status:      ObraStatus
  start_date:  string
  end_date:    string
  description: string
}

type Errors = Partial<Record<keyof FormState, string>>

/** "1.234.567,89", "1234567,89" ou "1234567.89" → número; vazio → null; inválido → NaN */
function lerValor(txt: string): number | null {
  const t = txt.trim()
  if (!t) return null
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  return n
}

function validate(form: FormState): Errors {
  const e: Errors = {}
  if (!form.name.trim())   e.name   = 'Informe o nome da obra'
  if (!form.client.trim()) e.client = 'Informe o cliente'
  const v = lerValor(form.budget)
  if (v !== null && (!Number.isFinite(v) || v < 0)) e.budget = 'Valor inválido'
  if (form.end_date && form.start_date && form.end_date < form.start_date)
    e.end_date = 'A entrega deve ser depois do início'
  return e
}

export default function NovaObraPage() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [maisDados, setMaisDados] = useState(false)

  const [form, setForm] = useState<FormState>({
    name:        '',
    client:      '',
    location:    '',
    budget:      '',
    status:      'orcamento',
    start_date:  '',
    end_date:    '',
    description: '',
  })

  function set(k: keyof FormState, v: string) {
    setForm(prev => ({ ...prev, [k]: v }))
    if (errors[k]) setErrors(prev => ({ ...prev, [k]: undefined }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate(form)
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      if (errs.budget || errs.end_date) setMaisDados(true)
      toast.error('Corrija os campos destacados')
      return
    }

    setSaving(true)
    const nova = await createObra({
      name:        form.name.trim(),
      client:      form.client.trim(),
      location:    form.location.trim(),
      budget:      lerValor(form.budget),
      status:      form.status,
      start_date:  form.start_date || null,
      end_date:    form.end_date || null,
      description: form.description.trim(),
    })

    if (!nova) {
      setSaving(false)
      toast.error(
        form.status !== 'andamento' || !form.budget || !form.start_date
          ? 'Não foi possível criar. Se o banco ainda não tem a migration 0067, ele exige valor, data de início e situação Em andamento.'
          : 'Erro ao criar a obra. Tente de novo.',
      )
      return
    }

    // Em orçamento: o briefing já fica liberado (sem a 0066, segue sem ele).
    if (form.status === 'orcamento') {
      const { error } = await supabase.from('obra_briefing').insert({ obra_id: nova.id })
      if (error) console.warn('[nova obra] briefing não liberado', error.code, error.message)
    }
    setSaving(false)
    toast.success('Obra criada')
    router.push(form.status === 'orcamento' ? `/admin/obras/${nova.id}?aba=briefing` : `/admin/obras/${nova.id}`)
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">

      <div className="flex items-center gap-2 text-sm text-white/30 mb-6">
        <Link href="/admin/obras" className="hover:text-white/60 transition-colors">Obras</Link>
        <span>/</span>
        <span className="text-white/60">Nova Obra</span>
      </div>

      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Nova Obra</h1>
        <p className="text-sm text-white/30 mt-1">
          Só o essencial para começar. Valor, datas e o resto entram quando o orçamento e o cronograma estiverem prontos.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Identificação */}
        <div className="bg-[#0d0d0d] border border-white/[0.08] rounded-2xl p-6 space-y-4">
          <p className="text-xs font-semibold text-white/30 uppercase tracking-wider mb-4">Identificação</p>

          <Field label="Nome da obra" required error={errors.name}>
            <input
              className={cn(inputCls, errors.name && 'border-red-500/50')}
              placeholder="Ex.: Casa Recreio — Maria Souza"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              autoFocus
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Cliente" required error={errors.client}>
              <input
                className={cn(inputCls, errors.client && 'border-red-500/50')}
                placeholder="Nome do cliente"
                value={form.client}
                onChange={e => set('client', e.target.value)}
              />
            </Field>

            <Field label="Bairro / Cidade" dica="O endereço completo vem no briefing.">
              <input
                className={inputCls}
                placeholder="Ex.: Recreio, Rio de Janeiro"
                value={form.location}
                onChange={e => set('location', e.target.value)}
              />
            </Field>
          </div>

          <Field label="Observações">
            <textarea
              className={cn(inputCls, 'resize-none h-20')}
              placeholder="Como chegou, o que pediu, próximos passos…"
              value={form.description}
              onChange={e => set('description', e.target.value)}
            />
          </Field>
        </div>

        {/* Situação */}
        <div className="bg-[#0d0d0d] border border-white/[0.08] rounded-2xl p-6">
          <p className="text-xs font-semibold text-white/30 uppercase tracking-wider mb-4">Situação</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {OBRA_STATUS.filter(o => o.inicial).map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => set('status', opt.value)}
                aria-pressed={form.status === opt.value}
                className={cn(
                  'flex items-start gap-2.5 px-4 py-3 rounded-xl border text-left transition-all',
                  form.status === opt.value
                    ? opt.cor
                    : 'border-white/[0.08] bg-white/[0.02] text-white/40 hover:border-white/20 hover:text-white/60'
                )}
              >
                <span className={cn('mt-1.5 w-2 h-2 flex-none rounded-full', form.status === opt.value ? 'bg-current' : 'bg-white/20')} />
                <span>
                  <span className="block text-sm font-medium">{opt.label}</span>
                  <span className="block text-[11px] opacity-70">{opt.descricao}</span>
                </span>
              </button>
            ))}
          </div>
          {form.status === 'orcamento' && (
            <p className="mt-4 text-xs text-violet-300/70">
              A obra abre na aba Briefing, já liberado. Falta só ligar o painel e cadastrar o e-mail do cliente na aba Obra Aberta.
            </p>
          )}
        </div>

        {/* Valor e prazo: opcionais */}
        <div className="bg-[#0d0d0d] border border-white/[0.08] rounded-2xl p-6">
          <button
            type="button"
            onClick={() => setMaisDados(v => !v)}
            aria-expanded={maisDados}
            className="flex w-full items-center justify-between text-left"
          >
            <span>
              <span className="block text-xs font-semibold text-white/30 uppercase tracking-wider">Valor e prazo</span>
              <span className="block text-[11px] text-white/25 mt-1">Opcional. Pode preencher depois, em Editar.</span>
            </span>
            <span className="text-white/40 text-sm">{maisDados ? '−' : '+'}</span>
          </button>

          {maisDados && (
            <div className="mt-5 space-y-4">
              <Field label="Valor contratado (R$)" error={errors.budget}>
                <input
                  inputMode="decimal"
                  className={cn(inputCls, errors.budget && 'border-red-500/50')}
                  placeholder="Ex.: 650.000,00"
                  value={form.budget}
                  onChange={e => set('budget', e.target.value)}
                />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Início previsto">
                  <input type="date" className={inputCls} value={form.start_date} onChange={e => set('start_date', e.target.value)} />
                </Field>
                <Field label="Entrega prevista" error={errors.end_date}>
                  <input
                    type="date"
                    className={cn(inputCls, errors.end_date && 'border-red-500/50')}
                    value={form.end_date}
                    onChange={e => set('end_date', e.target.value)}
                  />
                </Field>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <Link
            href="/admin/obras"
            className="px-5 py-2.5 text-sm font-medium text-white/40 hover:text-white/70 border border-white/10 rounded-xl hover:bg-white/5 transition-colors"
          >
            Cancelar
          </Link>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-white text-black text-sm font-semibold rounded-xl hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {saving ? (
              <>
                <span className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                Criando obra...
              </>
            ) : (
              'Criar Obra →'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
