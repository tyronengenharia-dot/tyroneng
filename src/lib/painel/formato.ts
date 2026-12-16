// Formatos do painel (pt-BR). Datas 'AAAA-MM-DD' são lidas sem fuso.

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

function partes(iso: string | null | undefined) {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null
  return m ? { a: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null
}

/** 14 dez 2026 */
export function dataCurta(iso: string | null | undefined, comAno = true) {
  const p = partes(iso)
  if (!p) return '—'
  return comAno ? `${p.d} ${MESES[p.m]} ${p.a}` : `${p.d} ${MESES[p.m]}`
}

/** 14 de dezembro de 2026 */
export function dataLonga(iso: string | null | undefined) {
  const p = partes(iso)
  if (!p) return '—'
  return `${p.d} de ${MESES_LONGOS[p.m]} de ${p.a}`
}

/** segunda, 14 de dezembro */
export function dataComSemana(iso: string | null | undefined) {
  const p = partes(iso)
  if (!p) return '—'
  const s = new Date(Date.UTC(p.a, p.m, p.d)).getUTCDay()
  return `${SEMANA[s]}, ${p.d} de ${MESES_LONGOS[p.m]}`
}

export function mesAno(iso: string) {
  const p = partes(iso)
  return p ? `${MESES_LONGOS[p.m]} de ${p.a}` : ''
}

/** Data e hora de um timestamp, no fuso do Rio. */
export function dataHora(ts: string | null | undefined) {
  if (!ts) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(new Date(ts))
    .replace('.', '')
}

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const BRL0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export const reais = (v: number) => BRL.format(v)
export const reaisRedondo = (v: number) => BRL0.format(v)

/** +R$ 2.300,00 / −R$ 800,00 / sem custo */
export function impactoReais(v: number) {
  if (!v) return 'Sem impacto no valor'
  return `${v > 0 ? '+' : '−'}${BRL.format(Math.abs(v))}`
}

export function impactoDias(d: number) {
  if (!d) return 'Sem impacto no prazo'
  const n = Math.abs(d)
  return `${d > 0 ? '+' : '−'}${n} ${n === 1 ? 'dia' : 'dias'}`
}

export function pct(v: number, casas = 0) {
  return `${v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`
}

export function numero(v: number, casas = 2) {
  return v.toLocaleString('pt-BR', { maximumFractionDigits: casas })
}

export const CLIMA: Record<string, string> = {
  ensolarado: 'Sol',
  parcialmente_nublado: 'Sol entre nuvens',
  nublado: 'Nublado',
  chuvoso: 'Chuva',
  tempestade: 'Tempestade',
}

export const TIPO_DOCUMENTO: Record<string, string> = {
  contrato: 'Contrato',
  projeto: 'Projeto',
  art: 'ART',
  foto: 'Fotos',
  planilha: 'Planilha',
  outro: 'Documento',
}

/** "Rodrigo Antunes Ramos" → "RA" */
export function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/)
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p.at(-1)![0] : '')).toUpperCase()
}
