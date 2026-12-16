'use server'

import { createSupabaseServer } from '@/lib/supabaseServer'

// Publicar o site pelo admin (item 6.01).
//
// O site é estático: publicar é pedir à Cloudflare um build novo, pelo Deploy Hook
// do Worker (docs/cloudflare/publicacao.md, passo 9). O build lê as obras
// publicadas no banco e monta as páginas; leva uns 5 minutos.
// Quem tem o endereço do gatilho dispara builds, então ele é segredo e fica só no
// servidor, em CLOUDFLARE_DEPLOY_HOOK_URL.

/** Intervalo mínimo entre dois pedidos (evita builds repetidos por clique duplo). */
const INTERVALO_MINIMO_MS = 60_000

async function clienteDoAdmin() {
  const db = await createSupabaseServer()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return null
  const { data: perfil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  return perfil?.role === 'admin' ? db : null
}

function enderecoDoGatilho(): string | null {
  const url = process.env.CLOUDFLARE_DEPLOY_HOOK_URL?.trim()
  return url && url.startsWith('https://api.cloudflare.com/') ? url : null
}

/** O gatilho de publicação está configurado? (não revela o endereço) */
export async function gatilhoConfigurado(): Promise<boolean> {
  if (!(await clienteDoAdmin())) return false
  return enderecoDoGatilho() !== null
}

export type RespostaPublicacao = { ok: true; pedidaEm: string | null } | { ok: false; erro: string }

export async function publicarSite(): Promise<RespostaPublicacao> {
  const db = await clienteDoAdmin()
  if (!db) return { ok: false, erro: 'Só o administrador publica o site. Entre de novo no sistema.' }

  const url = enderecoDoGatilho()
  if (!url) {
    return { ok: false, erro: 'Falta configurar o gatilho de publicação (CLOUDFLARE_DEPLOY_HOOK_URL). Veja o passo 9 do guia da Cloudflare.' }
  }

  const { data: estado } = await db.from('site_estado').select('publicacao_pedida_em').maybeSingle()
  const ultima = estado?.publicacao_pedida_em ? new Date(estado.publicacao_pedida_em as string).getTime() : 0
  if (Date.now() - ultima < INTERVALO_MINIMO_MS) {
    return { ok: false, erro: 'A publicação foi pedida há menos de 1 minuto. Aguarde o site atualizar.' }
  }

  let resposta: Response
  try {
    resposta = await fetch(url, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15_000) })
  } catch {
    return { ok: false, erro: 'A Cloudflare não respondeu. Tente de novo em instantes.' }
  }
  if (!resposta.ok) {
    console.error('[site] gatilho de publicação respondeu', resposta.status)
    return { ok: false, erro: `A Cloudflare recusou o pedido (código ${resposta.status}). Confira o gatilho no painel da Cloudflare.` }
  }

  const { data, error } = await db.rpc('site_registrar_publicacao')
  if (error) {
    // O build já foi pedido; só o registro do pedido falhou.
    console.error('[site] registrar publicação', error.message)
    return { ok: true, pedidaEm: null }
  }
  return { ok: true, pedidaEm: (data as { publicacao_pedida_em?: string } | null)?.publicacao_pedida_em ?? null }
}
