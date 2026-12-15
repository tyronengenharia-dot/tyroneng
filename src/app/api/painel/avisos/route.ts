import { NextResponse, type NextRequest } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { exigirEquipe } from '@/lib/supabaseServer'
import { EMPRESA } from '@/content/empresa'
import { montarAviso, temConteudo, type PendenciaObra } from '@/lib/painel/avisos'

// Envio dos avisos ao cliente (item 5.02, migration 0055).
//   GET  → cron do Worker, de hora em hora, com Authorization: Bearer CRON_SECRET.
//          Envia as obras com decisão nova pendente; às 22h UTC (19h em Brasília)
//          envia também o resumo do dia (diário, medições). ?resumo=1 força o resumo.
//   POST → botão "Enviar agora" da equipe, { obra_id }: envia o pendente da obra.
// Variáveis: RESEND_API_KEY, PAINEL_EMAIL_DE (domínio verificado no Resend),
// SUPABASE_SERVICE_ROLE_KEY (só o cron), PAINEL_URL (opcional; base dos links).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const HORA_RESUMO_UTC = 22

type Resumo = { obras: number; enviados: number; falhas: number; sem_destinatario: number; sem_conteudo: number }

async function processar(db: SupabaseClient, base: string, filtro: { obraId?: string; resumo: boolean }): Promise<Resumo | { erro: string; status: number }> {
  const chave = process.env.RESEND_API_KEY
  const de = process.env.PAINEL_EMAIL_DE ?? process.env.LEAD_AVISO_DE
  if (!chave || !de) return { erro: 'Envio de e-mail não configurado (faltam RESEND_API_KEY e PAINEL_EMAIL_DE).', status: 503 }

  const { data, error } = await db.rpc('painel_avisos_pendentes', { p_obra_id: filtro.obraId ?? null, p_resumo: filtro.resumo })
  if (error) return { erro: `painel_avisos_pendentes: ${error.code} ${error.message}`, status: error.code === 'PGRST202' ? 501 : 500 }

  const r: Resumo = { obras: 0, enviados: 0, falhas: 0, sem_destinatario: 0, sem_conteudo: 0 }
  for (const p of (data ?? []) as PendenciaObra[]) {
    r.obras++
    let marcar = true
    if (!temConteudo(p)) r.sem_conteudo++
    else if (!p.destinatarios.length) r.sem_destinatario++
    else {
      let ok = 0
      for (const d of p.destinatarios) {
        const m = montarAviso(p, d.nome, base)
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: de,
            to: [d.email],
            reply_to: EMPRESA.email,
            subject: m.assunto,
            text: m.texto,
            html: m.html,
            headers: { 'List-Unsubscribe': `<${m.conta}>` },
          }),
        })
        if (resp.ok) ok++
        else {
          r.falhas++
          console.error('[painel] aviso recusado pelo Resend', p.obra_id, resp.status, (await resp.text()).slice(0, 300))
        }
      }
      r.enviados += ok
      // Se nenhum e-mail saiu (Resend fora, remetente errado), tenta de novo na próxima hora.
      marcar = ok > 0
    }
    if (marcar) {
      const { error: e } = await db.rpc('painel_avisos_marcar', { p_ids: p.avisos })
      if (e) console.error('[painel] painel_avisos_marcar', e.code, e.message)
    }
  }
  return r
}

const baseDe = (request: NextRequest) => (process.env.PAINEL_URL ?? request.nextUrl.origin ?? EMPRESA.url).replace(/\/+$/, '')

export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET
  if (!segredo || request.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: 'Sem acesso' }, { status: 401 })
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const servico = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !servico) return NextResponse.json({ erro: 'SUPABASE_SERVICE_ROLE_KEY ausente' }, { status: 503 })

  const db = createClient(url, servico, { auth: { persistSession: false, autoRefreshToken: false } })
  const resumo = request.nextUrl.searchParams.get('resumo') === '1' || new Date().getUTCHours() === HORA_RESUMO_UTC
  const r = await processar(db, baseDe(request), { resumo })
  if ('erro' in r) return NextResponse.json({ erro: r.erro }, { status: r.status })
  return NextResponse.json({ ok: true, resumo, ...r })
}

export async function POST(request: NextRequest) {
  const equipe = await exigirEquipe()
  if (!equipe) return NextResponse.json({ erro: 'Sem acesso' }, { status: 401 })
  const { obra_id } = (await request.json().catch(() => ({}))) as { obra_id?: string }
  if (!obra_id || !UUID.test(obra_id)) return NextResponse.json({ erro: 'Obra inválida' }, { status: 400 })

  const r = await processar(equipe.db, baseDe(request), { obraId: obra_id, resumo: true })
  if ('erro' in r) return NextResponse.json({ erro: r.erro }, { status: r.status })
  return NextResponse.json({ ok: true, ...r })
}
