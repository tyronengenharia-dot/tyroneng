// app/api/propostas/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { buscarProposta, atualizarProposta, excluirProposta } from '@/services/propostaService'
import { exigirEquipe } from '@/lib/supabaseServer'

interface Ctx { params: Promise<{ id: string }> }  // ← Promise aqui

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    const sessao = await exigirEquipe()
    if (sessao?.role !== 'admin') return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    const { id } = await params  // ← await aqui
    const proposta = await buscarProposta(id, sessao.db)
    if (!proposta) return NextResponse.json({ error: 'Não encontrada' }, { status: 404 })
    return NextResponse.json(proposta)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const sessao = await exigirEquipe()
    if (sessao?.role !== 'admin') return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    const { id } = await params  // ← await aqui
    const updates = await req.json()
    const atualizada = await atualizarProposta(id, updates, sessao.db)
    return NextResponse.json(atualizada)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const sessao = await exigirEquipe()
    if (sessao?.role !== 'admin') return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    const { id } = await params  // ← await aqui
    await excluirProposta(id, sessao.db)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}