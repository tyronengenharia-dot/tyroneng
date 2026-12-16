import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { EMPRESA } from '@/content/empresa'
import { PUSH_TESTE } from '@/lib/painel/push'
import { enviarPush, vapidDoAmbiente } from '@/lib/painel/webpush'

// Notificações no celular (item 5.06, migration 0060). Chamada pelo painel e pelo
// service worker (public/painel/sw.js), com a sessão de quem está logado:
//   { acao: 'inscrever', inscricao: { endpoint, keys: { p256dh, auth } }, aparelho?, antigo? }
//   { acao: 'cancelar' | 'situacao' | 'teste', endpoint }
// Quem pode e o que pode fica no banco (painel_push_*).

type Corpo = {
  acao?: string
  endpoint?: string
  antigo?: string
  aparelho?: string
  inscricao?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
}

const texto = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : '')

export async function POST(request: NextRequest) {
  const db = await createSupabaseServer()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return NextResponse.json({ erro: 'Entre no painel de novo.' }, { status: 401 })

  const c = (await request.json().catch(() => ({}))) as Corpo
  const falhou = (onde: string, e: { code?: string; message: string }) => {
    if (e.code === '22023' || e.code === '42501') return NextResponse.json({ erro: e.message }, { status: e.code === '42501' ? 403 : 400 })
    if (e.code === 'PGRST202') return NextResponse.json({ erro: 'Notificações ainda não disponíveis.' }, { status: 501 })
    console.error(`[painel] ${onde}`, e.code, e.message)
    return NextResponse.json({ erro: 'Não foi possível agora. Tente de novo.' }, { status: 500 })
  }

  if (c.acao === 'inscrever') {
    const endpoint = texto(c.inscricao?.endpoint, 1000)
    const p256dh = texto(c.inscricao?.keys?.p256dh, 100)
    const auth = texto(c.inscricao?.keys?.auth, 40)
    if (!endpoint || !p256dh || !auth) return NextResponse.json({ erro: 'Inscrição inválida' }, { status: 400 })
    const { error } = await db.rpc('painel_push_inscrever', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth, p_aparelho: texto(c.aparelho, 60) || null })
    if (error) return falhou('painel_push_inscrever', error)
    // Navegador trocou a inscrição (pushsubscriptionchange): a antiga sai
    const antigo = texto(c.antigo, 1000)
    if (antigo && antigo !== endpoint) await db.rpc('painel_push_cancelar', { p_endpoint: antigo })
    return NextResponse.json({ ok: true })
  }

  const endpoint = texto(c.endpoint, 1000)
  if (!endpoint) return NextResponse.json({ erro: 'Aparelho inválido' }, { status: 400 })

  if (c.acao === 'situacao') {
    const { data, error } = await db.rpc('painel_push_ativo', { p_endpoint: endpoint })
    if (error) return falhou('painel_push_ativo', error)
    return NextResponse.json({ ativo: data === true })
  }

  if (c.acao === 'cancelar') {
    const { error } = await db.rpc('painel_push_cancelar', { p_endpoint: endpoint })
    if (error) return falhou('painel_push_cancelar', error)
    return NextResponse.json({ ok: true })
  }

  if (c.acao === 'teste') {
    const vapid = vapidDoAmbiente(`mailto:${EMPRESA.email}`)
    if (!vapid) return NextResponse.json({ erro: 'Notificações ainda não configuradas.' }, { status: 503 })
    const { data, error } = await db.rpc('painel_push_teste', { p_endpoint: endpoint })
    if (error) return falhou('painel_push_teste', error)
    const a = data as { endpoint: string; p256dh: string; auth: string }
    const r = await enviarPush(a, { ...PUSH_TESTE, u: '/painel' }, vapid, { urgente: true, ttl: 600 })
    if (r.resultado === 'ok') return NextResponse.json({ ok: true })
    if (r.resultado === 'sumiu') {
      await db.rpc('painel_push_cancelar', { p_endpoint: endpoint })
      return NextResponse.json({ erro: 'Este aparelho saiu das notificações. Ligue de novo.', sumiu: true }, { status: 410 })
    }
    console.error('[painel] push de teste recusado', r.status)
    return NextResponse.json({ erro: 'O serviço de notificações não aceitou agora. Tente de novo em instantes.' }, { status: 502 })
  }

  return NextResponse.json({ erro: 'Ação inválida' }, { status: 400 })
}
