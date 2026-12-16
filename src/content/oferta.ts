// 7.04: página /investimento. TRANCADA.
//
// Enquanto OFERTA for null (ou faltar qualquer dado, ou a oferta tiver vencido,
// ou o texto tiver termo proibido), /investimento responde 404, fica fora do
// sitemap e de todo menu. Isso é de propósito (docs/investimento/caminho-captacao.md):
//
//   * cota de empreendimento imobiliário é contrato de investimento coletivo
//     (valor mobiliário); anúncio dirigido ao público é oferta pública
//     (Resolução CVM 160). Sem registro, é irregular e pode ser crime;
//   * o caminho previsto é uma plataforma de investimento participativo
//     autorizada pela CVM (Resolução CVM 88). A oferta, os documentos, as
//     condições e os avisos de risco ficam NA PLATAFORMA; esta página só aponta
//     para lá;
//   * sem formulário de "interesse": colher contatos para uma oferta futura
//     também pode ser tratado como esforço de venda.
//
// Só preencher com: (1) a oferta já publicada na plataforma; (2) o texto desta
// página aprovado pelo advogado; (3) os avisos copiados da plataforma, sem mudar
// uma palavra. Depois, deploy. Ao vencer `encerraEm`, a página volta a dar 404
// sozinha.

export type Oferta = {
  /** Nome do empreendimento, como está na plataforma */
  empreendimento: string
  /** Bairro e cidade */
  local: string
  /** Quem capta (a SPE ou a Tyron), com CNPJ, como está na plataforma */
  emissora: { nome: string; cnpj: string }
  plataforma: {
    nome: string
    /** Endereço da oferta na plataforma (https) */
    urlOferta: string
    /** Página da CVM que mostra a autorização da plataforma (https, gov.br/cvm) */
    urlAutorizacao: string
  }
  /** 1 a 3 frases neutras aprovadas pelo advogado: o que é o empreendimento. Sem retorno, prazo de retorno ou percentual. */
  resumo: string[]
  /** Avisos exigidos, copiados da plataforma sem alteração */
  avisos: string[]
  /** Último dia da oferta (AAAA-MM-DD). Depois dele, 404. */
  encerraEm: string
  /** Quem aprovou o texto (registro interno; não aparece na página) */
  aprovacao: { advogado: string; oab: string; data: string }
  /** Deixar o Google indexar a página (decisão do advogado) */
  indexar: boolean
}

export const OFERTA: Oferta | null = null

// Palavras que nunca entram no texto da Tyron (regra de 15/12/2026). Os números
// e as condições da oferta ficam na plataforma.
const PROIBIDO = [
  /rentabilidade/i,
  /retorno/i,
  /rendimento/i,
  /lucro/i,
  /garantid/i,
  /sem risco/i,
  /\binvista\b/i,
  /\d\s*%/,
  /ao (m[eê]s|ano)\b/i,
]

const https = (u: string) => /^https:\/\/[^\s]+$/.test(u)
const cheio = (s: string | undefined) => !!s && s.trim().length > 0
const data = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))

/** Motivos que impedem a página de abrir (lista vazia = pode abrir). */
export function problemasDaOferta(o: Oferta | null, hoje: Date): string[] {
  if (!o) return ['sem oferta cadastrada']
  const p: string[] = []
  if (!cheio(o.empreendimento)) p.push('empreendimento')
  if (!cheio(o.local)) p.push('local')
  if (!cheio(o.emissora?.nome) || !/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(o.emissora?.cnpj ?? '')) p.push('emissora (nome e CNPJ)')
  if (!cheio(o.plataforma?.nome)) p.push('nome da plataforma')
  if (!https(o.plataforma?.urlOferta ?? '')) p.push('endereço da oferta (https)')
  if (!/^https:\/\/([a-z0-9-]+\.)*(cvm\.gov\.br|gov\.br)\//.test(o.plataforma?.urlAutorizacao ?? '')) p.push('autorização na CVM (endereço gov.br)')
  if (!o.resumo?.length || !o.resumo.every(cheio)) p.push('resumo')
  if (!o.avisos?.length || !o.avisos.every(cheio)) p.push('avisos da plataforma')
  if (!cheio(o.aprovacao?.advogado) || !cheio(o.aprovacao?.oab) || !data(o.aprovacao?.data ?? '')) p.push('aprovação do advogado')
  if (!data(o.encerraEm ?? '')) p.push('data de encerramento')
  else if (Date.parse(`${o.encerraEm}T23:59:59-03:00`) < hoje.getTime()) p.push('oferta encerrada')
  const texto = [o.empreendimento, o.local, ...(o.resumo ?? [])].join(' ')
  for (const r of PROIBIDO) if (r.test(texto)) p.push(`termo proibido no texto da Tyron: ${r.source}`)
  return p
}

export function ofertaAberta(o: Oferta | null, hoje: Date): o is Oferta {
  return problemasDaOferta(o, hoje).length === 0
}
