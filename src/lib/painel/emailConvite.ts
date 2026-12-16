import { EMPRESA } from '@/content/empresa'

// E-mail de convite para acompanhar a obra no painel (Fase 4 e item 5.04).
// Usado pela equipe (/api/painel/convite) e pelo titular (ação em /painel/obra/<id>/conta).

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

type Dados = {
  nome: string
  email: string
  obraNome: string
  /** origem dos links e do logo, ex.: https://tyronengenharia.com */
  base: string
  /** nome do titular, quando é ele quem convida */
  convidadoPor?: string | null
}

export function montarConvite({ nome, email, obraNome, base, convidadoPor }: Dados) {
  const link = `${base}/painel/entrar`
  const primeiroNome = nome.trim().split(/\s+/)[0] || nome
  const quem = convidadoPor?.trim() || null
  // Quem o titular convida não decide; o convite da equipe costuma ir para quem decide
  const decisoes = quem ? 'as decisões da obra' : 'as decisões que dependem de você'

  const assunto = quem ? `${quem} convidou você para acompanhar ${obraNome}` : `${obraNome}: sua obra no painel da Tyron`
  const abertura = quem
    ? `${quem} convidou você para acompanhar a obra ${obraNome} no painel da ${EMPRESA.nome}.`
    : `A obra ${obraNome} está aberta para você no painel da ${EMPRESA.nome}.`

  const texto = [
    `Olá, ${primeiroNome}.`,
    '',
    abertura,
    `Lá você acompanha o cronograma, o diário com fotos, as medições, os documentos e ${decisoes}.`,
    '',
    `Para entrar, abra ${link} e digite este e-mail (${email}). Você recebe um código na hora, sem senha.`,
    '',
    'Dica: no celular, adicione o painel à tela inicial para abrir como aplicativo.',
    '',
    `${EMPRESA.nome} · ${EMPRESA.telefone}`,
  ].join('\n')

  const titulo = quem ? `${esc(primeiroNome)}, ${esc(quem)} abriu a obra para você.` : `${esc(primeiroNome)}, a sua obra está aberta para você.`

  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#F3F1EC;font-family:Arial,Helvetica,sans-serif;color:#141619">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F1EC;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF">
<tr><td style="background:#0D0E10;padding:28px 36px"><img src="${esc(base)}/brand/tyron-logo-branco.png" alt="Tyron Engenharia" height="40" style="display:block;height:40px"></td></tr>
<tr><td style="padding:40px 36px 8px">
<p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#5B6168">Obra Aberta</p>
<h1 style="margin:14px 0 0;font-size:30px;line-height:1.15;font-weight:300;letter-spacing:-0.5px">${titulo}</h1>
<p style="margin:20px 0 0;font-size:15px;line-height:1.6;color:#3A3F45"><strong>${esc(obraNome)}</strong>: cronograma, diário com fotos, medições, documentos e ${decisoes}, no mesmo sistema que a equipe usa para conduzi-la.</p>
<p style="margin:32px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#141619;color:#F3F1EC;text-decoration:none;font-size:13px;letter-spacing:2px;text-transform:uppercase;padding:16px 28px">Abrir o painel</a></p>
<p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#5B6168">Entre com este e-mail (${esc(email)}). Você recebe um código de acesso na hora, sem senha. No celular, adicione o painel à tela inicial para abrir como aplicativo.</p>
</td></tr>
<tr><td style="padding:32px 36px 36px"><div style="border-top:1px solid #DDD8CE;padding-top:18px;font-size:12px;color:#5B6168">${esc(EMPRESA.nome)} · ${esc(EMPRESA.telefone)} · ${esc(EMPRESA.email)}</div></td></tr>
</table></td></tr></table></body></html>`

  return { assunto, texto, html, link }
}

/** Envia pelo Resend. Sem RESEND_API_KEY/PAINEL_EMAIL_DE, devolve 'sem-config'. */
export async function enviarEmailConvite(para: string, m: { assunto: string; texto: string; html: string }): Promise<'ok' | 'sem-config' | 'recusado'> {
  const chave = process.env.RESEND_API_KEY
  const de = process.env.PAINEL_EMAIL_DE ?? process.env.LEAD_AVISO_DE
  if (!chave || !de) return 'sem-config'
  const resposta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: de, to: [para], reply_to: EMPRESA.email, subject: m.assunto, text: m.texto, html: m.html }),
  })
  if (!resposta.ok) {
    console.error('[painel] Resend recusou o convite', resposta.status, (await resposta.text()).slice(0, 300))
    return 'recusado'
  }
  return 'ok'
}
