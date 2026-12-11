import { createClient } from '@supabase/supabase-js'
import { coletarPncp } from '@/lib/pncp'
import { createSupabaseServer } from '@/lib/supabaseServer'

export const maxDuration = 300
export const preferredRegion = 'gru1'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get('authorization') === `Bearer ${secret}`) {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!key) return Response.json({ erro: 'Credencial da coleta indisponível.' }, { status: 503 })

    try {
      const coleta = await coletarPncp()
      const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      const { error } = await supabase.rpc('salvar_coleta_pncp', {
        p_atualizada: coleta.atualizada,
        p_oportunidades: coleta.oportunidades,
      })
      if (error) throw error
      return Response.json({ atualizada: coleta.atualizada, quantidade: coleta.oportunidades.length })
    } catch (error) {
      console.error('Falha na coleta do PNCP', error)
      return Response.json({ erro: 'A coleta do PNCP falhou.' }, { status: 502 })
    }
  }

  const supabase = await createSupabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ erro: 'Entre no sistema para consultar o PNCP.' }, { status: 401 })

  const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!perfil || !['admin', 'gestor'].includes(perfil.role)) {
    return Response.json({ erro: 'Acesso restrito a administradores e gestores.' }, { status: 403 })
  }

  const { data: coleta, error } = await supabase.from('monitoramento_pncp')
    .select('atualizada, oportunidades').eq('id', true).maybeSingle()
  if (coleta) return Response.json(coleta)

  // Permite a primeira consulta antes da execução do cron ou da ativação da migração.
  if (error && !['42P01', 'PGRST205'].includes(error.code)) {
    return Response.json({ erro: 'A coleta salva está indisponível.' }, { status: 503 })
  }
  try {
    return Response.json(await coletarPncp())
  } catch (error) {
    console.error('Falha na consulta do PNCP', error)
    return Response.json({ erro: 'O PNCP está indisponível. Tente novamente.' }, { status: 502 })
  }
}

