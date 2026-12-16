import { createClient } from '@supabase/supabase-js'

// Conta de login do cliente do painel. O Supabase da Tyron tem o cadastro
// público DESLIGADO (ninguém cria conta sozinho). Por isso a conta do cliente é
// criada aqui, pelo servidor, com a chave de serviço, e só depois que
// painel_email_autorizado confirmou que o e-mail acompanha uma obra com o painel
// ligado. Usar só em código de servidor.
//
// Precisa de SUPABASE_SERVICE_ROLE_KEY (Secret no Worker; no .env.local para
// testar localmente).

const PAPEIS_EQUIPE = ['admin', 'gestor', 'funcionario']

export type ResultadoConta = { ok: true; criada: boolean } | { ok: false; motivo: string }

export async function garantirContaCliente(email: string): Promise<ResultadoConta> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) return { ok: false, motivo: 'SUPABASE_SERVICE_ROLE_KEY ausente' }

  const admin = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    app_metadata: { origem: 'painel-obra-aberta' },
  })
  if (error) {
    // Já existe: nada a fazer (pode ser alguém da equipe testando o painel).
    if (error.code === 'email_exists' || /already.*registered/i.test(error.message)) return { ok: true, criada: false }
    return { ok: false, motivo: `createUser: ${error.code ?? error.status} ${error.message}` }
  }

  // Trava: conta de cliente nunca pode nascer como equipe (por exemplo, se algum
  // gatilho do banco criar o perfil com papel padrão). Se acontecer, desfaz.
  const id = data.user.id
  const { data: perfil } = await admin.from('profiles').select('role').eq('id', id).maybeSingle()
  if (perfil && PAPEIS_EQUIPE.includes(String(perfil.role))) {
    await admin.auth.admin.deleteUser(id)
    return { ok: false, motivo: `perfil criado como equipe (${perfil.role}); conta desfeita` }
  }
  return { ok: true, criada: true }
}
