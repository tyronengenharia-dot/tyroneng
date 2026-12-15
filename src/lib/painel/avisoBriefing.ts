// Aviso à equipe quando o cliente envia o briefing (item 5.07). Mesmo canal do
// aviso de pedido do site (src/lib/avisoLead.ts): Resend por API HTTP, com
// RESEND_API_KEY, LEAD_AVISO_EMAIL e LEAD_AVISO_DE. Sem as variáveis, o envio do
// briefing é gravado normalmente e o aviso é pulado.
//
// O e-mail leva só a obra, quem enviou, o progresso e o link: as respostas
// ficam no sistema.
export async function avisarBriefingEnviado(a: { obra: string; por: string; primeiro: boolean; respondidas: string; url: string }) {
  const chave = process.env.RESEND_API_KEY
  const para = process.env.LEAD_AVISO_EMAIL
  if (!chave || !para) {
    console.warn('[briefing] aviso por e-mail desligado (faltam RESEND_API_KEY/LEAD_AVISO_EMAIL)')
    return
  }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.LEAD_AVISO_DE ?? 'Site Tyron <onboarding@resend.dev>',
        to: [para],
        subject: `${a.primeiro ? 'Briefing enviado' : 'Briefing atualizado'}: ${a.obra}`,
        text: [
          `${a.por} ${a.primeiro ? 'enviou' : 'atualizou'} o briefing da obra "${a.obra}".`,
          `Perguntas respondidas: ${a.respondidas}.`,
          '',
          `Ver no sistema: ${a.url}`,
        ].join('\n'),
      }),
    })
    if (!r.ok) console.error('[briefing] Resend recusou o aviso', r.status, await r.text())
  } catch (e) {
    console.error('[briefing] falha no aviso por e-mail', e)
  }
}
