import { headers } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import { EMPRESA } from '@/content/empresa'
import { ROTULO_TIPO, type TipoChamado } from './chamados'
import { horarioDeAvisar } from './push'
import { enviarPush, vapidDoAmbiente } from './webpush'

// Avisos dos chamados (item 5.09, migration 0071). Só no servidor.
//   * Cliente abre ou responde → e-mail à equipe (mesmo canal do briefing:
//     RESEND_API_KEY, LEAD_AVISO_EMAIL, LEAD_AVISO_DE), com o texto e o link da aba.
//   * Equipe responde → e-mail a quem abriu (PAINEL_EMAIL_DE, como os avisos do
//     painel) e notificação nos aparelhos dele (VAPID_*, das 8h às 21h).
// Sem as variáveis, o chamado é gravado normalmente e o aviso é pulado. Uma falha
// no aviso nunca desfaz o que foi gravado.

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

/** Base dos links (PAINEL_URL, ou a origem do pedido). */
export async function baseDosLinks() {
  const h = await headers()
  const origem = h.get('origin') ?? (h.get('host') ? `https://${h.get('host')}` : null)
  return (process.env.PAINEL_URL ?? origem ?? EMPRESA.url).replace(/\/+$/, '')
}

async function resend(corpo: object, onde: string) {
  const chave = process.env.RESEND_API_KEY
  if (!chave) return false
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    })
    if (!r.ok) console.error(`[chamados] Resend recusou ${onde}`, r.status, (await r.text()).slice(0, 300))
    return r.ok
  } catch (e) {
    console.error(`[chamados] falha no e-mail (${onde})`, e)
    return false
  }
}

/** E-mail à equipe: chamado novo ou nova mensagem do cliente. */
export async function avisarEquipe(a: {
  obraId: string
  obra: string
  numero: number
  tipo?: TipoChamado
  assunto: string
  por: string
  texto: string
  novo: boolean
  reaberto?: boolean
}) {
  const para = process.env.LEAD_AVISO_EMAIL
  if (!process.env.RESEND_API_KEY || !para) {
    console.warn('[chamados] aviso à equipe desligado (faltam RESEND_API_KEY/LEAD_AVISO_EMAIL)')
    return
  }
  const url = `${await baseDosLinks()}/admin/obras/${a.obraId}?aba=chamados`
  const titulo = a.novo ? `Chamado nº ${a.numero} aberto` : a.reaberto ? `Chamado nº ${a.numero} reaberto` : `Chamado nº ${a.numero}: nova mensagem`
  await resend(
    {
      from: process.env.LEAD_AVISO_DE ?? 'Site Tyron <onboarding@resend.dev>',
      to: [para],
      subject: `${titulo} · ${a.obra}: ${corta(a.assunto, 60)}`,
      text: [
        `${a.por} ${a.novo ? 'abriu um chamado' : 'escreveu no chamado'} da obra "${a.obra}".`,
        '',
        `Nº ${a.numero}${a.tipo ? ` · ${ROTULO_TIPO[a.tipo]}` : ''} · ${a.assunto}`,
        '',
        a.texto,
        '',
        `Responder no sistema (fica registrado para o cliente): ${url}`,
      ].join('\n'),
    },
    'o aviso à equipe',
  )
}

/** E-mail e push ao cliente que abriu o chamado, quando a equipe responde. */
export async function avisarCliente(
  db: SupabaseClient,
  a: { obraId: string; obra: string; chamadoId: string; numero: number; assunto: string; texto: string; resolvido: boolean; para: { email: string; nome: string } },
) {
  const base = await baseDosLinks()
  const caminho = `/painel/obra/${a.obraId}/chamados#c${a.numero}`
  const link = `${base}${caminho}`
  const primeiroNome = a.para.nome.trim().split(/\s+/)[0] || a.para.nome
  const conta = `${base}/painel/obra/${a.obraId}/conta`

  // E-mail
  const de = process.env.PAINEL_EMAIL_DE ?? process.env.LEAD_AVISO_DE
  if (process.env.RESEND_API_KEY && de) {
    const assunto = `${a.resolvido ? 'Chamado resolvido' : 'Resposta da equipe'}: ${corta(a.assunto, 70)}`
    const texto = [
      `Olá, ${primeiroNome}.`,
      '',
      `A equipe respondeu o seu chamado nº ${a.numero} da obra ${a.obra} ("${a.assunto}"):`,
      '',
      a.texto,
      '',
      `Para responder, use o painel: assim fica registrado. ${link}`,
      '',
      `Você recebe estes avisos porque acompanha esta obra no painel da ${EMPRESA.nome}. Para não receber mais: ${conta}`,
    ].join('\n')
    const html = `<!doctype html><html lang="pt-BR"><head><meta name="color-scheme" content="light"></head><body style="margin:0;background:#F3F1EC;font-family:Arial,Helvetica,sans-serif;color:#141619">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F1EC;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF">
<tr><td style="background:#0D0E10;padding:28px 36px"><img src="${esc(base)}/brand/tyron-logo-branco.png" alt="Tyron Engenharia" height="40" style="display:block;height:40px"></td></tr>
<tr><td style="padding:36px 36px 0">
<p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#5B6168">Obra Aberta · ${esc(a.obra)} · Chamado nº ${a.numero}</p>
<h1 style="margin:12px 0 0;font-size:26px;line-height:1.2;font-weight:300;letter-spacing:-0.5px">${esc(primeiroNome)}, ${a.resolvido ? 'seu chamado foi resolvido.' : 'a equipe respondeu.'}</h1>
<p style="margin:10px 0 0;font-size:15px;color:#5B6168">${esc(a.assunto)}</p>
</td></tr>
<tr><td style="padding:24px 36px 0"><div style="border-left:2px solid #FF5A1F;padding:4px 0 4px 16px;font-size:16px;line-height:1.55;white-space:pre-line">${esc(a.texto)}</div></td></tr>
<tr><td style="padding:28px 36px 0"><a href="${esc(link)}" style="display:inline-block;background:#141619;color:#F3F1EC;text-decoration:none;font-size:12px;letter-spacing:2px;text-transform:uppercase;padding:14px 24px">Ver e responder no painel</a>
<p style="margin:12px 0 0;font-size:13px;color:#5B6168">Responda pelo painel: assim tudo fica registrado na obra.</p></td></tr>
<tr><td style="padding:36px"><div style="border-top:1px solid #DDD8CE;padding-top:18px;font-size:12px;line-height:1.6;color:#5B6168">
Você recebe estes avisos porque acompanha esta obra no painel da ${esc(EMPRESA.nome)}. <a href="${esc(conta)}" style="color:#5B6168">Não quero mais receber</a>.<br>${esc(EMPRESA.nome)} · ${esc(EMPRESA.telefone)}
</div></td></tr>
</table></td></tr></table></body></html>`
    await resend(
      { from: de, to: [a.para.email], subject: assunto, text: texto, html, headers: { 'List-Unsubscribe': `<${conta}>` } },
      'o aviso ao cliente',
    )
  } else {
    console.warn('[chamados] e-mail ao cliente desligado (faltam RESEND_API_KEY/PAINEL_EMAIL_DE)')
  }

  // Push (aparelhos de quem abriu). Sem conteúdo da resposta: a tela bloqueada pode ser vista por outros.
  const vapid = vapidDoAmbiente(`mailto:${EMPRESA.email}`)
  if (!vapid || !horarioDeAvisar()) return
  const { data: aparelhos, error } = await db.from('painel_push').select('id, endpoint, p256dh, auth').eq('email', a.para.email)
  if (error) {
    if (error.code !== '42P01') console.error('[chamados] painel_push', error.code, error.message)
    return
  }
  const dados = {
    t: corta(a.obra || 'Sua obra', 60),
    b: `${a.resolvido ? 'Chamado resolvido' : 'A equipe respondeu'}: ${corta(a.assunto, 70)}`,
    u: caminho,
    tag: `chamado-${a.chamadoId}`,
  }
  const res = await Promise.all((aparelhos ?? []).map(async x => ({ id: x.id as string, ...(await enviarPush(x, dados, vapid, { ttl: 2 * 24 * 3600 })) })))
  const sumiram = res.filter(r => r.resultado === 'sumiu').map(r => r.id)
  for (const f of res.filter(r => r.resultado === 'falha')) console.error('[chamados] push recusado', f.status)
  if (sumiram.length) await db.from('painel_push').delete().in('id', sumiram)
}
