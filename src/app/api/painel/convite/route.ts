import { NextResponse, type NextRequest } from 'next/server'
import { exigirEquipe } from '@/lib/supabaseServer'
import { EMPRESA } from '@/content/empresa'

// Convite por e-mail para acompanhar a obra no painel (Obra Aberta, Fase 4).
// Só a equipe chama. Resend via API HTTP (mesma conta dos avisos de lead).
//   RESEND_API_KEY   chave da conta Resend
//   PAINEL_EMAIL_DE  remetente, ex.: "Tyron Engenharia <obra@tyronengenharia.com>"
//                    (exige o domínio verificado no Resend; o remetente de teste
//                    onboarding@resend.dev só entrega para o dono da conta)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function escapar(s: string) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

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

  const chave = process.env.RESEND_API_KEY
  const de = process.env.PAINEL_EMAIL_DE ?? process.env.LEAD_AVISO_DE
  if (!chave || !de) {
    return NextResponse.json(
      { erro: 'Envio de e-mail não configurado (faltam RESEND_API_KEY e PAINEL_EMAIL_DE).' },
      { status: 503 },
    )
  }

  const obraNome = (acesso.obras as unknown as { name?: string } | null)?.name ?? 'sua obra'
  const link = `${request.nextUrl.origin}/painel/entrar`
  const primeiroNome = acesso.nome.split(' ')[0]

  const texto = [
    `Olá, ${primeiroNome}.`,
    '',
    `A obra ${obraNome} está aberta para você no painel da ${EMPRESA.nome}.`,
    'Lá você acompanha o cronograma, o diário com fotos, as medições, os documentos e as decisões que dependem de você.',
    '',
    `Para entrar, abra ${link} e digite este e-mail (${acesso.email}). Você recebe um código na hora, sem senha.`,
    '',
    'Dica: no celular, adicione o painel à tela inicial para abrir como aplicativo.',
    '',
    `${EMPRESA.nome} · ${EMPRESA.telefone}`,
  ].join('\n')

  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#F3F1EC;font-family:Arial,Helvetica,sans-serif;color:#141619">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F1EC;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF">
<tr><td style="background:#0D0E10;padding:28px 36px"><img src="${request.nextUrl.origin}/brand/tyron-logo-branco.png" alt="Tyron Engenharia" height="40" style="display:block;height:40px"></td></tr>
<tr><td style="padding:40px 36px 8px">
<p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#5B6168">Obra Aberta</p>
<h1 style="margin:14px 0 0;font-size:30px;line-height:1.15;font-weight:300;letter-spacing:-0.5px">${escapar(primeiroNome)}, a sua obra está aberta para você.</h1>
<p style="margin:20px 0 0;font-size:15px;line-height:1.6;color:#3A3F45"><strong>${escapar(obraNome)}</strong>: cronograma, diário com fotos, medições, documentos e as decisões que dependem de você, no mesmo sistema que a equipe usa para conduzir a obra.</p>
<p style="margin:32px 0 0"><a href="${link}" style="display:inline-block;background:#141619;color:#F3F1EC;text-decoration:none;font-size:13px;letter-spacing:2px;text-transform:uppercase;padding:16px 28px">Abrir o painel</a></p>
<p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#5B6168">Entre com este e-mail (${escapar(acesso.email)}). Você recebe um código de acesso na hora, sem senha. No celular, adicione o painel à tela inicial para abrir como aplicativo.</p>
</td></tr>
<tr><td style="padding:32px 36px 36px"><div style="border-top:1px solid #DDD8CE;padding-top:18px;font-size:12px;color:#5B6168">${EMPRESA.nome} · ${EMPRESA.telefone} · ${EMPRESA.email}</div></td></tr>
</table></td></tr></table></body></html>`

  const resposta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: de,
      to: [acesso.email],
      reply_to: EMPRESA.email,
      subject: `${obraNome}: sua obra no painel da Tyron`,
      text: texto,
      html,
    }),
  })
  if (!resposta.ok) {
    console.error('[painel] Resend recusou o convite', resposta.status, await resposta.text())
    return NextResponse.json({ erro: 'O serviço de e-mail recusou o envio. Confira o remetente verificado no Resend.' }, { status: 502 })
  }

  await equipe.db.from('obra_acessos').update({ convite_enviado_em: new Date().toISOString() }).eq('id', acesso.id)
  return NextResponse.json({ ok: true })
}
