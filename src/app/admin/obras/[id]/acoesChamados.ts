'use server'

import { exigirEquipe } from '@/lib/supabaseServer'
import { ehStatus, LIMITE_TEXTO, type StatusChamado } from '@/lib/painel/chamados'
import { avisarCliente } from '@/lib/painel/avisoChamado'

// A equipe responde um chamado do cliente e/ou muda a situação (item 5.09).
// Grava por chamado_equipe_responder (migration 0071) e avisa quem abriu, por
// e-mail e no celular, quando há texto ou o chamado é resolvido.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ResultadoEquipe = { ok: true; status: StatusChamado; avisado: boolean } | { ok: false; erro: string }

export async function responderComoEquipe(chamadoId: string, texto: string, status: StatusChamado | null): Promise<ResultadoEquipe> {
  if (!UUID.test(chamadoId) || (status !== null && !ehStatus(status))) return { ok: false, erro: 'Pedido inválido' }
  const equipe = await exigirEquipe()
  if (!equipe) return { ok: false, erro: 'Sem acesso' }

  const limpo = texto.trim().slice(0, LIMITE_TEXTO)
  const { data, error } = await equipe.db.rpc('chamado_equipe_responder', { p_chamado_id: chamadoId, p_texto: limpo || null, p_status: status })
  if (error) {
    if (error.code === '22023' || error.code === 'P0002') return { ok: false, erro: error.message }
    console.error('[chamados] chamado_equipe_responder', error.code, error.message)
    return { ok: false, erro: 'Não foi possível gravar agora. Tente de novo.' }
  }
  const r = data as {
    id: string
    obra_id: string
    numero: number
    assunto: string
    status: StatusChamado
    respondeu: boolean
    obra: string
    avisar: { email: string; nome: string } | null
  }

  // Avisa quando há resposta escrita. Só mudar a situação (ex.: resolver sem texto) não gera aviso.
  let avisado = false
  if (r.respondeu && r.avisar) {
    await avisarCliente(equipe.db, {
      obraId: r.obra_id,
      obra: r.obra,
      chamadoId: r.id,
      numero: r.numero,
      assunto: r.assunto,
      texto: limpo,
      resolvido: r.status === 'resolvido',
      para: r.avisar,
    })
    avisado = true
  }
  return { ok: true, status: r.status, avisado }
}
