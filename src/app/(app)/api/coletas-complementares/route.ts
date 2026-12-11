import { createClient } from '@supabase/supabase-js'
import { sincronizarFonte } from '@/lib/coletasComplementares'

export const preferredRegion = 'gru1'
export const maxDuration = 300

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ erro: 'Acesso restrito.' }, { status: 401 })
  }
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const referencia = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date())
  const resultados = await Promise.allSettled((['Compras.gov.br','TCE-RJ'] as const)
    .map(fonte => sincronizarFonte(db,fonte,referencia)))
  const falhas = resultados.filter(r => r.status === 'rejected')
  falhas.forEach(r => console.error('Falha na coleta complementar',r.reason))
  return Response.json({ fontes: resultados.map(r => r.status === 'fulfilled' ? r.value : { estado:'falha' }) },
    { status: falhas.length ? 502 : 200 })
}

