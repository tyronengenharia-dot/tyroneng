import { createClient } from '@supabase/supabase-js'
import type { Fonte } from '@/lib/coletasComplementares'
import { FONTES_SINCRONIZAVEIS, sincronizarManual } from '@/lib/sincronizacaoManual'
import { createSupabaseServer } from '@/lib/supabaseServer'

// 1.033 · Sincronização manual de uma fonte por admin ou gestor.
// Corpo JSON {"fonte": "PNCP" | "Compras.gov.br" | "TCE-RJ"}. Exigir JSON obriga o navegador
// a fazer a checagem de CORS em pedidos de outros sites, que são recusados.
export const maxDuration = 300
export const preferredRegion = 'gru1'

export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return Response.json({ erro: 'Envie o pedido em JSON.' }, { status: 415 })
  }
  const supabase = await createSupabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ erro: 'Entre no sistema para sincronizar.' }, { status: 401 })
  const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!perfil || !['admin', 'gestor'].includes(perfil.role)) {
    return Response.json({ erro: 'Acesso restrito a administradores e gestores.' }, { status: 403 })
  }

  const corpo: unknown = await request.json().catch(() => null)
  const fonte = corpo && typeof corpo === 'object' && 'fonte' in corpo ? (corpo as { fonte: unknown }).fonte : null
  if (typeof fonte !== 'string' || !(FONTES_SINCRONIZAVEIS as readonly string[]).includes(fonte)) {
    return Response.json({ erro: 'Fonte inválida.' }, { status: 400 })
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return Response.json({ erro: 'Credencial da coleta indisponível.' }, { status: 503 })

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const referencia = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  try {
    const resposta = await sincronizarManual(db, fonte as Fonte, user.id, referencia)
    const status = resposta.resultado === 'recusada' ? 409 : resposta.resultado === 'erro' ? 502 : 200
    return Response.json(resposta, { status })
  } catch (error) {
    console.error('Falha na sincronização manual', error)
    return Response.json({ erro: 'Não foi possível iniciar a sincronização.' }, { status: 500 })
  }
}
