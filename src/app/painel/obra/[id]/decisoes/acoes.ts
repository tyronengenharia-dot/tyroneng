'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabaseServer'

export type EstadoDecisao = { ok?: boolean; erro?: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// O cliente aprova ou recusa. Quem pode, o que fica gravado e a trava contra
// alteração depois de decidida ficam no banco (painel_decidir, migration 0048).
export async function decidir(_: EstadoDecisao, form: FormData): Promise<EstadoDecisao> {
  const obraId = String(form.get('obra') ?? '')
  const decisaoId = String(form.get('decisao') ?? '')
  const escolha = String(form.get('escolha') ?? '')
  const comentario = String(form.get('comentario') ?? '').slice(0, 1000)
  if (!UUID.test(obraId) || !UUID.test(decisaoId) || !['aprovar', 'recusar'].includes(escolha)) {
    return { erro: 'Pedido inválido. Recarregue a página e tente de novo.' }
  }

  const db = await createSupabaseServer()
  const { error } = await db.rpc('painel_decidir', {
    p_decisao_id: decisaoId,
    p_aprovar: escolha === 'aprovar',
    p_comentario: comentario || null,
  })
  if (error) {
    if (error.code === '42501') return { erro: 'Seu acesso não permite decidir nesta obra.' }
    if (error.code === '22023') return { erro: error.message }
    console.error('[painel] painel_decidir', error.code, error.message)
    return { erro: 'Não foi possível registrar agora. Tente de novo em instantes.' }
  }

  revalidatePath(`/painel/obra/${obraId}`, 'layout')
  return { ok: true }
}
