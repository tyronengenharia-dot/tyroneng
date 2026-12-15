'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { enviarEmailConvite, montarConvite } from '@/lib/painel/emailConvite'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// O cliente liga ou desliga os avisos por e-mail desta obra (painel_avisos_preferencia,
// migration 0055). Só muda o acesso do próprio e-mail; a equipe não muda pelo painel.
export async function alterarAvisos(form: FormData) {
  const obraId = String(form.get('obra') ?? '')
  const receber = form.get('receber') === 'sim'
  if (!UUID.test(obraId)) return
  const db = await createSupabaseServer()
  const { error } = await db.rpc('painel_avisos_preferencia', { p_obra_id: obraId, p_receber: receber })
  if (error) console.error('[painel] painel_avisos_preferencia', error.code, error.message)
  revalidatePath(`/painel/obra/${obraId}/conta`)
}

// ── Pessoas (item 5.04, migration 0057) ─────────────────────────────────────────
// O titular convida e remove quem acompanha a obra. Quem pode, o que pode e os
// limites de convite ficam no banco (painel_convidar, painel_remover_pessoa,
// painel_convite_preparar). Aqui só se envia o e-mail.

// valores: o que foi digitado, devolvido no erro para o formulário não perder (o React limpa o form após o envio)
export type EstadoPessoas = { ok?: boolean; erro?: string; aviso?: string; valores?: { nome: string; email: string; papel: string } }

async function base() {
  const h = await headers()
  const origem = h.get('origin') ?? (h.get('host') ? `https://${h.get('host')}` : null)
  return (process.env.PAINEL_URL ?? origem ?? 'https://tyronengenharia.com').replace(/\/+$/, '')
}

function erroDoBanco(onde: string, e: { code?: string; message: string }): string {
  if (e.code === '22023' || e.code === '42501') return e.message
  if (e.code === 'PGRST202') return 'Este recurso ainda não está disponível. Fale com a equipe da obra.'
  console.error(`[painel] ${onde}`, e.code, e.message)
  return 'Não foi possível concluir agora. Tente de novo em instantes.'
}

/** Envia o convite. Devolve um aviso quando o e-mail não sai (a pessoa continua com acesso). */
async function enviarConvite(db: SupabaseClient, acessoId: string): Promise<string | null> {
  const { data, error } = await db.rpc('painel_convite_preparar', { p_acesso_id: acessoId })
  if (error) return erroDoBanco('painel_convite_preparar', error)
  const d = data as { email: string; nome: string; obra_nome: string | null; convidado_por: string }
  const m = montarConvite({ nome: d.nome, email: d.email, obraNome: d.obra_nome ?? 'a obra', base: await base(), convidadoPor: d.convidado_por })
  const r = await enviarEmailConvite(d.email, m)
  if (r !== 'ok') {
    return `O e-mail de convite não saiu agora. ${d.nome.split(' ')[0]} já tem acesso: é só entrar em ${m.link} com o e-mail ${d.email}.`
  }
  const { error: e2 } = await db.rpc('painel_convite_enviado', { p_acesso_id: acessoId })
  if (e2) console.error('[painel] painel_convite_enviado', e2.code, e2.message)
  return null
}

export async function convidarPessoa(_: EstadoPessoas, form: FormData): Promise<EstadoPessoas> {
  const obraId = String(form.get('obra') ?? '')
  const nome = String(form.get('nome') ?? '').slice(0, 120)
  const email = String(form.get('email') ?? '').slice(0, 200)
  const papel = String(form.get('papel') ?? '')
  const valores = { nome, email, papel }
  if (!UUID.test(obraId)) return { erro: 'Pedido inválido. Recarregue a página.', valores }

  const db = await createSupabaseServer()
  const { data: id, error } = await db.rpc('painel_convidar', { p_obra_id: obraId, p_email: email, p_nome: nome, p_papel: papel })
  if (error) return { erro: erroDoBanco('painel_convidar', error), valores }

  const aviso = await enviarConvite(db, id as string)
  revalidatePath(`/painel/obra/${obraId}`, 'layout')
  return { ok: true, aviso: aviso ?? undefined }
}

export async function reenviarConvite(_: EstadoPessoas, form: FormData): Promise<EstadoPessoas> {
  const obraId = String(form.get('obra') ?? '')
  const acessoId = String(form.get('acesso') ?? '')
  if (!UUID.test(obraId) || !UUID.test(acessoId)) return { erro: 'Pedido inválido. Recarregue a página.' }
  const db = await createSupabaseServer()
  const aviso = await enviarConvite(db, acessoId)
  revalidatePath(`/painel/obra/${obraId}/conta`)
  return aviso ? { erro: aviso } : { ok: true }
}

export async function removerPessoa(_: EstadoPessoas, form: FormData): Promise<EstadoPessoas> {
  const obraId = String(form.get('obra') ?? '')
  const acessoId = String(form.get('acesso') ?? '')
  if (!UUID.test(obraId) || !UUID.test(acessoId)) return { erro: 'Pedido inválido. Recarregue a página.' }
  const db = await createSupabaseServer()
  const { error } = await db.rpc('painel_remover_pessoa', { p_acesso_id: acessoId })
  if (error) return { erro: erroDoBanco('painel_remover_pessoa', error) }
  revalidatePath(`/painel/obra/${obraId}`, 'layout')
  return { ok: true }
}

