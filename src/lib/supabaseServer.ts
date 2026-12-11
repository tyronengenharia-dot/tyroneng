// lib/supabaseServer.ts
// Use este cliente em Server Components, Server Actions e rotas de API.
// Para Client Components, continue usando lib/supabaseClient.ts normalmente.
//
// Atenção: o cliente de lib/supabaseClient.ts, quando roda no servidor, não tem
// a sessão do usuário e acessa o banco como `anon`. Com o banco fechado
// (Fase 1.5), código de servidor precisa usar o cliente daqui.

import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export const PAPEIS_EQUIPE = ['admin', 'gestor', 'funcionario'] as const

export async function createSupabaseServer() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Components não podem gravar cookies; o proxy renova a sessão.
          }
        },
      },
    }
  )
}

/**
 * Cliente com a sessão do usuário, só se ele for da equipe (admin, gestor ou
 * funcionário). Devolve null para visitante sem login ou papel de fora.
 */
export async function exigirEquipe(): Promise<{ db: SupabaseClient; role: string } | null> {
  const db = await createSupabaseServer()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return null

  const { data: perfil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const role = perfil?.role as string | undefined
  if (!role || !(PAPEIS_EQUIPE as readonly string[]).includes(role)) return null

  return { db, role }
}
