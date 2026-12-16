'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { ehTipo, LIMITE_ASSUNTO, LIMITE_TEXTO, type TipoChamado } from '@/lib/painel/chamados'
import { avisarEquipe } from '@/lib/painel/avisoChamado'

// Chamados do cliente (item 5.09). Quem pode, número, situação e limite ficam no
// banco (painel_chamado_abrir / painel_chamado_responder, migration 0071).

export type EstadoChamado = { ok?: boolean; numero?: number; erro?: string; campos?: { tipo?: string; assunto?: string; texto?: string } }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function erroDoBanco(onde: string, e: { code?: string; message: string }): string {
  if (e.code === '42501') return 'Seu acesso não permite abrir chamados nesta obra.'
  if (e.code === '22023') return e.message
  if (e.code === 'P0002') return 'Chamado não encontrado. Recarregue a página.'
  if (e.code === 'PGRST202') return 'Os chamados ainda não estão disponíveis. Fale com a equipe da obra.'
  console.error(`[painel] ${onde}`, e.code, e.message)
  return 'Não foi possível enviar agora. O texto continua na tela; tente de novo em instantes.'
}

export async function abrirChamado(_: EstadoChamado, form: FormData): Promise<EstadoChamado> {
  const obraId = String(form.get('obra') ?? '')
  const tipo = String(form.get('tipo') ?? '')
  const assunto = String(form.get('assunto') ?? '').trim()
  const texto = String(form.get('texto') ?? '').trim()
  const campos = { tipo, assunto, texto }
  if (!UUID.test(obraId)) return { erro: 'Pedido inválido. Recarregue a página e tente de novo.', campos }
  if (!ehTipo(tipo)) return { erro: 'Escolha o tipo do chamado.', campos }
  if (assunto.length < 3) return { erro: 'Escreva o assunto.', campos }
  if (!texto) return { erro: 'Conte o que você precisa.', campos }

  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('painel_chamado_abrir', {
    p_obra_id: obraId,
    p_tipo: tipo,
    p_assunto: assunto.slice(0, LIMITE_ASSUNTO),
    p_texto: texto.slice(0, LIMITE_TEXTO),
  })
  if (error) return { erro: erroDoBanco('painel_chamado_abrir', error), campos }
  const r = data as { numero: number; tipo: TipoChamado; assunto: string; por: string; obra: string }

  await avisarEquipe({ obraId, obra: r.obra, numero: r.numero, tipo: r.tipo, assunto: r.assunto, por: r.por, texto, novo: true })
  revalidatePath(`/painel/obra/${obraId}`, 'layout')
  return { ok: true, numero: r.numero }
}

export async function responderChamado(_: EstadoChamado, form: FormData): Promise<EstadoChamado> {
  const obraId = String(form.get('obra') ?? '')
  const chamadoId = String(form.get('chamado') ?? '')
  const texto = String(form.get('texto') ?? '').trim()
  if (!UUID.test(obraId) || !UUID.test(chamadoId)) return { erro: 'Pedido inválido. Recarregue a página e tente de novo.', campos: { texto } }
  if (!texto) return { erro: 'Escreva a mensagem.', campos: { texto } }

  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('painel_chamado_responder', { p_chamado_id: chamadoId, p_texto: texto.slice(0, LIMITE_TEXTO) })
  if (error) return { erro: erroDoBanco('painel_chamado_responder', error), campos: { texto } }
  const r = data as { obra_id: string; numero: number; assunto: string; reaberto: boolean; por: string; obra: string }

  await avisarEquipe({ obraId: r.obra_id, obra: r.obra, numero: r.numero, assunto: r.assunto, por: r.por, texto, novo: false, reaberto: r.reaberto })
  revalidatePath(`/painel/obra/${obraId}`, 'layout')
  return { ok: true, numero: r.numero }
}
