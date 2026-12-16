import { createClient } from '@supabase/supabase-js'
import { sincronizarFonte } from '@/lib/coletasComplementares'
import { gerarAlertasDaColeta } from '@/lib/licitacaoGerarAlertas'

export const preferredRegion = 'gru1'
export const maxDuration = 300

// Coleta diária das três fontes. O PNCP também tem o agendamento das 10h UTC (/api/monitoramento-pncp);
// aqui ele entra como garantia (H27: o agendamento das 10h não disparou em 13/12). O executor abre uma
// execução por fonte e dia: se o PNCP já concluiu hoje, a resposta é "já iniciada" sem nova consulta;
// se parou com erro, esta chamada retoma do cursor; duas chamadas simultâneas não gravam a mesma
// página duas vezes (a confirmação compara o cursor).
const FONTES = ['PNCP', 'Compras.gov.br', 'TCE-RJ'] as const

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ erro: 'Acesso restrito.' }, { status: 401 })
  }
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const referencia = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date())
  const resultados = await Promise.allSettled(FONTES.map(fonte => sincronizarFonte(db,fonte,referencia)))
  const falhas = resultados.filter(r => r.status === 'rejected')
  falhas.forEach(r => console.error('Falha na coleta diária',r.reason))
  // 2.090 · Avisos de oportunidade nova e prazo próximo, mesmo se uma fonte falhou (os prazos não dependem dela).
  const alertas = await gerarAlertasDaColeta(db)
  return Response.json({ fontes: resultados.map((r, i) => r.status === 'fulfilled' ? r.value : { fonte: FONTES[i], estado:'falha' }), alertas },
    { status: falhas.length ? 502 : 200 })
}
