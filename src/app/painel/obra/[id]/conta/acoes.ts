'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabaseServer'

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
