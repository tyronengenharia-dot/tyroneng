import { INVESTIMENTOS, PRAZOS_INICIO, TEM_PROJETO, TIPOS_OBRA, rotuloDe } from '@/content/orcamento'

export type LeadParaAviso = {
  id: string
  nome: string
  whatsapp: string
  email: string | null
  tipo_obra: string
  local: string
  metragem: string | null
  prazo_inicio: string
  investimento: string
  tem_projeto: string | null
  mensagem: string | null
  origem: string | null
}

// Aviso de pedido novo ao Rodrigo por e-mail (Resend, via API HTTP — sem
// dependência nova). Variáveis de ambiente, só no servidor:
//   RESEND_API_KEY      chave da conta Resend
//   LEAD_AVISO_EMAIL    quem recebe (e-mail da conta Resend enquanto o domínio
//                       tyronengenharia.com não estiver verificado lá)
//   LEAD_AVISO_DE       remetente; padrão "Site Tyron <onboarding@resend.dev>"
// Sem as variáveis, o pedido é gravado normalmente e o aviso é pulado.
export async function avisarLeadPorEmail(lead: LeadParaAviso, urlAdmin: string) {
  const chave = process.env.RESEND_API_KEY
  const para = process.env.LEAD_AVISO_EMAIL
  if (!chave || !para) {
    console.warn('[lead] aviso por e-mail desligado (faltam RESEND_API_KEY/LEAD_AVISO_EMAIL)')
    return
  }

  const wa = `https://wa.me/${lead.whatsapp.length <= 11 ? '55' + lead.whatsapp : lead.whatsapp}`
  const linhas = [
    `Nome: ${lead.nome}`,
    `WhatsApp: ${lead.whatsapp} (${wa})`,
    `E-mail: ${lead.email ?? '—'}`,
    `Tipo de obra: ${rotuloDe(TIPOS_OBRA, lead.tipo_obra)}`,
    `Local: ${lead.local}`,
    `Metragem: ${lead.metragem ?? '—'}`,
    `Quer começar: ${rotuloDe(PRAZOS_INICIO, lead.prazo_inicio)}`,
    `Investimento: ${rotuloDe(INVESTIMENTOS, lead.investimento)}`,
    `Tem projeto: ${rotuloDe(TEM_PROJETO, lead.tem_projeto)}`,
    `Mensagem: ${lead.mensagem ?? '—'}`,
    `Origem: ${lead.origem ?? '—'}`,
    '',
    `Ver no sistema: ${urlAdmin}`,
  ]

  const resposta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.LEAD_AVISO_DE ?? 'Site Tyron <onboarding@resend.dev>',
      to: [para],
      reply_to: lead.email ?? undefined,
      subject: `Pedido de orçamento: ${lead.nome} · ${rotuloDe(TIPOS_OBRA, lead.tipo_obra)} · ${lead.local}`,
      text: linhas.join('\n'),
    }),
  })
  if (!resposta.ok) {
    console.error('[lead] Resend recusou o aviso', resposta.status, await resposta.text())
  } else {
    console.log('[lead] aviso por e-mail enviado')
  }
}

// Aviso curto por WhatsApp via CallMeBot (decisão de 11/12/2026). O serviço não
// é oficial do WhatsApp e recebe o texto na URL, por isso a mensagem leva só
// tipo de obra, bairro e o link do sistema — nada que identifique o cliente.
// Variáveis de ambiente, só no servidor:
//   CALLMEBOT_TELEFONE  número que recebe, com DDI, ex.: 5521981742139
//   CALLMEBOT_APIKEY    chave que o CallMeBot devolve na ativação
export async function avisarLeadPorWhatsApp(lead: Pick<LeadParaAviso, 'tipo_obra' | 'local'>, urlAdmin: string) {
  const telefone = process.env.CALLMEBOT_TELEFONE?.replace(/\D/g, '')
  const chave = process.env.CALLMEBOT_APIKEY
  if (!telefone || !chave) {
    console.warn('[lead] aviso por WhatsApp desligado (faltam CALLMEBOT_TELEFONE/CALLMEBOT_APIKEY)')
    return
  }

  const texto = `Novo pedido de orçamento no site: ${rotuloDe(TIPOS_OBRA, lead.tipo_obra)} · ${lead.local.slice(0, 60)}. Ver: ${urlAdmin}`
  const url = new URL('https://api.callmebot.com/whatsapp.php')
  url.searchParams.set('phone', `+${telefone}`)
  url.searchParams.set('text', texto)
  url.searchParams.set('apikey', chave)

  const resposta = await fetch(url, { signal: AbortSignal.timeout(15000) })
  const corpo = await resposta.text()
  if (!resposta.ok || /error|invalid|not/i.test(corpo.slice(0, 300))) {
    console.error('[lead] CallMeBot recusou o aviso', resposta.status, corpo.replace(/<[^>]+>/g, ' ').slice(0, 200))
  } else {
    console.log('[lead] aviso por WhatsApp enviado')
  }
}
