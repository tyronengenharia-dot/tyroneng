import { createSupabaseServer } from '@/lib/supabaseServer'
import { INVESTIMENTOS, PRAZOS_INICIO, TEM_PROJETO, TIPOS_OBRA, rotuloDe } from '@/content/orcamento'

// Pedidos de orçamento vindos do formulário do site (/contato). Só leitura por
// enquanto; o funil (status, observações) entra quando o Rodrigo pedir.
export const dynamic = 'force-dynamic'

type Lead = {
  id: string
  criado_em: string
  nome: string
  whatsapp: string
  email: string | null
  tipo_obra: string
  local: string
  metragem: string | null
  prazo_inicio: string
  investimento: string
  tem_projeto: string | null
  mensagem: string | null
  origem_pagina: string | null
  referrer: string | null
  utm: Record<string, string> | null
  status: string
}

const dataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})

function linkWhatsApp(numero: string) {
  return `https://wa.me/${numero.length <= 11 ? '55' + numero : numero}`
}

export default async function LeadsPage() {
  const db = await createSupabaseServer()
  const { data, error } = await db
    .from('leads')
    .select('id, criado_em, nome, whatsapp, email, tipo_obra, local, metragem, prazo_inicio, investimento, tem_projeto, mensagem, origem_pagina, referrer, utm, status')
    .order('criado_em', { ascending: false })
    .limit(200)

  if (error) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-zinc-400">Erro ao carregar os pedidos de orçamento</p>
        <p className="mt-1 font-mono text-xs text-zinc-600">
          {error.code === '42P01' || error.code === 'PGRST205' ? 'Tabela leads não existe: aplicar a migration 0029_leads.sql.' : error.message}
        </p>
      </div>
    )
  }

  const leads = (data ?? []) as Lead[]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">Pedidos de orçamento</h1>
        <p className="mt-1 text-sm text-zinc-500">Formulário do site · {leads.length} pedido(s), mais recentes primeiro</p>
      </div>

      {leads.length === 0 ? (
        <p className="rounded-lg border border-zinc-800 p-8 text-center text-sm text-zinc-500">Nenhum pedido ainda.</p>
      ) : (
        <ul className="space-y-3">
          {leads.map(l => (
            <li key={l.id} className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-zinc-100">
                  {l.nome} <span className="font-normal text-zinc-500">· {rotuloDe(TIPOS_OBRA, l.tipo_obra)} · {l.local}</span>
                </p>
                <p className="font-mono text-xs text-zinc-500">{dataHora.format(new Date(l.criado_em))}</p>
              </div>
              <div className="mt-3 grid gap-x-6 gap-y-1 text-sm text-zinc-300 sm:grid-cols-2 lg:grid-cols-4">
                <p><span className="text-zinc-500">WhatsApp </span><a href={linkWhatsApp(l.whatsapp)} className="underline underline-offset-2" target="_blank" rel="noreferrer">{l.whatsapp}</a></p>
                <p><span className="text-zinc-500">E-mail </span>{l.email ? <a href={`mailto:${l.email}`} className="underline underline-offset-2">{l.email}</a> : '—'}</p>
                <p><span className="text-zinc-500">Começar </span>{rotuloDe(PRAZOS_INICIO, l.prazo_inicio)}</p>
                <p><span className="text-zinc-500">Investimento </span>{rotuloDe(INVESTIMENTOS, l.investimento)}</p>
                <p><span className="text-zinc-500">Metragem </span>{l.metragem ?? '—'}</p>
                <p><span className="text-zinc-500">Projeto </span>{rotuloDe(TEM_PROJETO, l.tem_projeto)}</p>
                <p className="lg:col-span-2"><span className="text-zinc-500">Origem </span>{[l.origem_pagina, l.referrer, l.utm && Object.values(l.utm).join(' / ')].filter(Boolean).join(' · ') || '—'}</p>
              </div>
              {l.mensagem && <p className="mt-3 whitespace-pre-line border-l-2 border-zinc-700 pl-3 text-sm text-zinc-400">{l.mensagem}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
