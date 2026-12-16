'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { limparRespostas, progresso, type Respostas } from '@/lib/briefing'
import { avisarBriefingEnviado } from '@/lib/painel/avisoBriefing'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type EstadoBriefing = { ok: true; atualizadoEm: string; enviadoEm: string | null } | { ok: false; erro: string }

// Grava o briefing (rascunho a cada etapa, ou envio no fim). Quem pode e as travas
// de forma e tamanho ficam no banco (painel_briefing_salvar, migration 0066);
// aqui as respostas são limpas pelo catálogo de perguntas (src/lib/briefing.ts).
export async function salvarBriefing(obraId: string, respostas: unknown, enviar: boolean): Promise<EstadoBriefing> {
  if (!UUID.test(obraId)) return { ok: false, erro: 'Pedido inválido. Recarregue a página e tente de novo.' }

  const db = await createSupabaseServer()
  // Respostas de perguntas antigas (fora do catálogo atual) continuam guardadas.
  const atual = await db.rpc('painel_briefing', { p_obra_id: obraId })
  if (atual.error) return { ok: false, erro: erroDoBanco('painel_briefing', atual.error) }
  if (!atual.data) return { ok: false, erro: 'O briefing desta obra ainda não foi liberado pela equipe.' }
  const limpas = limparRespostas(respostas, (atual.data as { respostas: Respostas }).respostas ?? {})

  const { data, error } = await db.rpc('painel_briefing_salvar', { p_obra_id: obraId, p_respostas: limpas, p_enviar: enviar })
  if (error) return { ok: false, erro: erroDoBanco('painel_briefing_salvar', error) }
  const r = data as { enviado_em: string | null; atualizado_em: string; primeiro_envio: boolean; equipe: boolean; por: string; obra: string }

  if (enviar && !r.equipe) {
    const p = progresso(limpas)
    await avisarBriefingEnviado({
      obra: r.obra,
      por: r.por,
      primeiro: r.primeiro_envio,
      respondidas: `${p.feitas} de ${p.total}`,
      url: `${await base()}/admin/obras/${obraId}?aba=briefing`,
    })
  }

  revalidatePath(`/painel/obra/${obraId}`, 'layout')
  return { ok: true, atualizadoEm: r.atualizado_em, enviadoEm: r.enviado_em }
}

async function base() {
  const h = await headers()
  const origem = h.get('origin') ?? (h.get('host') ? `https://${h.get('host')}` : null)
  return (process.env.PAINEL_URL ?? origem ?? 'https://tyronengenharia.com').replace(/\/+$/, '')
}

function erroDoBanco(onde: string, e: { code?: string; message: string }): string {
  if (e.code === '42501') return 'Seu acesso não permite responder o briefing desta obra.'
  if (e.code === '22023') return e.message
  if (e.code === 'PGRST202') return 'O briefing ainda não está disponível. Fale com a equipe da obra.'
  console.error(`[painel] ${onde}`, e.code, e.message)
  return 'Não foi possível salvar agora. Suas respostas continuam na tela; tente de novo em instantes.'
}
