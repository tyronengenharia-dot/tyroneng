'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabaseServer'

export type EstadoRecebimento = { ok?: boolean; erro?: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// O titular confirma que recebeu a obra. Quem pode, o que fica gravado (inclusive
// as pendências abertas como ressalvas) e a trava ficam no banco
// (painel_entrega_receber, migration 0056).
export async function confirmarRecebimento(_: EstadoRecebimento, form: FormData): Promise<EstadoRecebimento> {
  const obraId = String(form.get('obra') ?? '')
  const comentario = String(form.get('comentario') ?? '').slice(0, 1000)
  if (!UUID.test(obraId) || form.get('ciente') !== 'sim') {
    return { erro: 'Marque a confirmação para continuar.' }
  }

  const db = await createSupabaseServer()
  const { error } = await db.rpc('painel_entrega_receber', { p_obra_id: obraId, p_comentario: comentario || null })
  if (error) {
    if (error.code === '42501') return { erro: 'Seu acesso não permite confirmar o recebimento.' }
    if (error.code === '22023') return { erro: error.message }
    console.error('[painel] painel_entrega_receber', error.code, error.message)
    return { erro: 'Não foi possível registrar agora. Tente de novo em instantes.' }
  }

  revalidatePath(`/painel/obra/${obraId}`, 'layout')
  return { ok: true }
}
