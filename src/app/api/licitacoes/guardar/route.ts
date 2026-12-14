import type { NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { verificarGuarda } from '@/lib/licitacaoGuarda'

export const preferredRegion = 'gru1'
export const maxDuration = 120

const FALTA_MIGRACAO = ['42P01', 'PGRST205', 'PGRST202', '42883']

// 1.041 · "Guardar documentos desta licitação" e "Atualizar agora": registra o pedido (uma vez) e
// baixa na hora os documentos em vigor que ainda não têm cópia. Depois, a coleta diária cuida dos novos.
export async function POST(request: NextRequest) {
  const db = await createSupabaseServer()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return Response.json({ erro: 'Entre no sistema para guardar documentos.' }, { status: 401 })
  const { data: perfil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!perfil || !['admin', 'gestor'].includes(perfil.role)) {
    return Response.json({ erro: 'Acesso restrito a administradores e gestores.' }, { status: 403 })
  }
  const corpo = await request.json().catch(() => null) as { chave?: unknown } | null
  const chave = typeof corpo?.chave === 'string' ? corpo.chave.slice(0, 300) : ''
  if (!chave) return Response.json({ erro: 'Licitação inválida.' }, { status: 400 })

  const pncp = await db.from('licitacao_fonte_atual').select('identificador').eq('chave', chave).eq('fonte', 'PNCP').maybeSingle()
  if (pncp.error) return Response.json({ erro: 'Não foi possível consultar a licitação.' }, { status: 502 })
  if (!pncp.data) return Response.json({ erro: 'Só os documentos de licitações publicadas no PNCP podem ser guardados.' }, { status: 422 })
  const pedido = await db.from('licitacao_guardas').upsert({ chave }, { onConflict: 'chave', ignoreDuplicates: true })
  if (pedido.error) {
    return FALTA_MIGRACAO.includes(pedido.error.code ?? '')
      ? Response.json({ erro: 'Falta aplicar a migração 0047 no banco.' }, { status: 503 })
      : Response.json({ erro: 'Não foi possível registrar o pedido.' }, { status: 502 })
  }
  const resultado = await verificarGuarda(db, chave, AbortSignal.any([request.signal, AbortSignal.timeout(100_000)]))
  return Response.json(resultado)
}
