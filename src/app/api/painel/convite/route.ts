import { NextResponse, type NextRequest } from 'next/server'
import { exigirEquipe } from '@/lib/supabaseServer'
import { enviarEmailConvite, montarConvite } from '@/lib/painel/emailConvite'

// Convite por e-mail para acompanhar a obra no painel (Obra Aberta, Fase 4).
// Só a equipe chama (o titular convida pelo painel, item 5.04). Resend via API HTTP.
// Modelo do e-mail: src/lib/painel/emailConvite.ts.
//   RESEND_API_KEY   chave da conta Resend
//   PAINEL_EMAIL_DE  remetente, ex.: "Tyron Engenharia <obra@tyronengenharia.com>"
//                    (exige o domínio verificado no Resend; o remetente de teste
//                    onboarding@resend.dev só entrega para o dono da conta)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: NextRequest) {
  const equipe = await exigirEquipe()
  if (!equipe) return NextResponse.json({ erro: 'Sem acesso' }, { status: 401 })

  const { acesso_id } = (await request.json().catch(() => ({}))) as { acesso_id?: string }
  if (!acesso_id || !UUID.test(acesso_id)) return NextResponse.json({ erro: 'Acesso inválido' }, { status: 400 })

  const { data: acesso, error } = await equipe.db
    .from('obra_acessos')
    .select('id, email, nome, ativo, obra_id, obras(name)')
    .eq('id', acesso_id)
    .maybeSingle()
  if (error || !acesso) return NextResponse.json({ erro: 'Acesso não encontrado' }, { status: 404 })
  if (!acesso.ativo) return NextResponse.json({ erro: 'Acesso desativado' }, { status: 409 })

  const obraNome = (acesso.obras as unknown as { name?: string } | null)?.name ?? 'sua obra'
  const m = montarConvite({ nome: acesso.nome, email: acesso.email, obraNome, base: request.nextUrl.origin })
  const r = await enviarEmailConvite(acesso.email, m)
  if (r === 'sem-config') {
    return NextResponse.json(
      { erro: 'Envio de e-mail não configurado (faltam RESEND_API_KEY e PAINEL_EMAIL_DE).' },
      { status: 503 },
    )
  }
  if (r === 'recusado') {
    return NextResponse.json({ erro: 'O serviço de e-mail recusou o envio. Confira o remetente verificado no Resend.' }, { status: 502 })
  }

  await equipe.db.from('obra_acessos').update({ convite_enviado_em: new Date().toISOString() }).eq('id', acesso.id)
  return NextResponse.json({ ok: true })
}
