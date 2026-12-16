import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createSupabaseServer } from '@/lib/supabaseServer'

// Destino do link do e-mail de acesso. Aceita os dois formatos do Supabase:
//   ?code=…                       (padrão: só funciona no mesmo navegador que pediu)
//   ?token_hash=…&type=email      (modelo de e-mail recomendado: funciona em qualquer aparelho)
export async function GET(request: NextRequest) {
  const url = request.nextUrl
  const next = url.searchParams.get('next') ?? '/painel'
  const destino = next.startsWith('/painel') && !next.startsWith('//') ? next : '/painel'

  const db = await createSupabaseServer()
  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = (url.searchParams.get('type') ?? 'email') as EmailOtpType

  let ok = false
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code)
    ok = !error
  } else if (tokenHash) {
    const { error } = await db.auth.verifyOtp({ token_hash: tokenHash, type })
    ok = !error
  }

  return NextResponse.redirect(new URL(ok ? destino : '/painel/entrar?link=invalido', request.url))
}
