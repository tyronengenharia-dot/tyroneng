// Obras do site (item 6.01, migration 0069): formato das obras e das fotos, as
// regras para publicar e a conversão para o modelo de case que as páginas usam.
// Serve ao admin (/admin/site/obras), ao build do site (src/lib/siteObrasDados.ts)
// e à prévia. As regras repetem as da 0069, que é quem decide.

import type { Case, Depoimento } from '@/content/cases'
import type { Foto } from '@/content/fotos'
import { PENDENTE } from '@/content/pendente'

export const BUCKET_SITE = 'site-obras'

export const GRUPOS = [
  { id: 'antes', rotulo: 'Antes', dica: '3 a 6 fotos' },
  { id: 'durante', rotulo: 'Durante', dica: '3 a 6 fotos' },
  { id: 'depois', rotulo: 'Depois', dica: '8 a 15 fotos da obra pronta' },
] as const
export type Grupo = (typeof GRUPOS)[number]['id']
export const MAX_FOTOS_GRUPO = 30

export const TIPOS_OBRA_SITE = ['Residencial', 'Comercial'] as const
export type TipoObraSite = (typeof TIPOS_OBRA_SITE)[number]

/** Lado maior abaixo disso fica sem nitidez no site (brief 5.6: mínimo de 2000 px). */
export const LADO_MINIMO_FOTO = 2000

/**
 * Foto gravada no banco. `src` é o caminho no bucket site-obras (<obra>/<id>.jpg)
 * ou, nas fotos antigas, um arquivo de /public (/site/obras/...).
 * `posicao` é o ponto que fica visível no corte (CSS object-position).
 */
export type FotoSite = { src: string; alt: string; largura: number; altura: number; posicao?: string }
export type Galeria = Record<Grupo, FotoSite[]>

export type ObraSite = {
  id: string
  slug: string
  nome: string
  tipo: TipoObraSite
  categoria: string
  cidade: string
  bairro: string
  ano: string
  resumo: string
  escopo: string
  prazo_previsto: string
  prazo_realizado: string
  aditivos_pct: string
  area_m2: string
  desafio: string
  solucao: string
  projeto_arquitetura: string
  credito_fotos: string
  depoimento_texto: string
  depoimento_autor: string
  depoimento_local: string
  capa: FotoSite | null
  galeria: Galeria
  /** Quem autorizou, como e quando. Interno: nunca vai para o site. */
  autorizacao: string
  publicada: boolean
  ordem: number
  criado_em: string
  atualizado_em: string
}

/** Colunas que o site lê. O anon só tem acesso a estas (sem autorização e sem quem editou). */
export const COLUNAS_SITE =
  'id, slug, nome, tipo, categoria, cidade, bairro, ano, resumo, escopo, prazo_previsto, prazo_realizado, aditivos_pct, area_m2, desafio, solucao, projeto_arquitetura, credito_fotos, depoimento_texto, depoimento_autor, depoimento_local, capa, galeria, publicada, ordem, criado_em'
export type ObraSitePublica = Omit<ObraSite, 'autorizacao' | 'atualizado_em'>

/** Campos editáveis, sem os que o banco controla. */
export type DadosObraSite = Omit<ObraSite, 'id' | 'ordem' | 'criado_em' | 'atualizado_em'>

/** Tamanhos máximos (os mesmos da 0069). */
export const LIMITES = {
  nome: 80,
  categoria: 60,
  cidade: 60,
  bairro: 60,
  resumo: 300,
  escopo: 800,
  desafio: 2000,
  solucao: 2000,
  prazo_previsto: 30,
  prazo_realizado: 30,
  aditivos_pct: 12,
  area_m2: 16,
  ano: 4,
  projeto_arquitetura: 120,
  credito_fotos: 120,
  depoimento_texto: 1200,
  depoimento_autor: 80,
  depoimento_local: 120,
  autorizacao: 1000,
  alt: 300,
} as const

export const RE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const RE_ANO = /^(19|20)\d{2}$/
export const RE_ADITIVOS = /^-?\d{1,3}(,\d{1,2})?%$/
export const RE_AREA = /^\d{1,3}(\.?\d{3})*(,\d{1,2})?$/
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
/** Caminhos do sistema em /obras/... (src/proxy.ts e a prévia). */
export const SLUGS_RESERVADOS = ['nova', 'previa']

export const galeriaVazia = (): Galeria => ({ antes: [], durante: [], depois: [] })

/** Só os campos editáveis de uma obra lida do banco (o que vai no update). */
export function dadosDe(o: ObraSite): DadosObraSite {
  return {
    slug: o.slug,
    nome: o.nome,
    tipo: o.tipo,
    categoria: o.categoria,
    cidade: o.cidade,
    bairro: o.bairro,
    ano: o.ano,
    resumo: o.resumo,
    escopo: o.escopo,
    prazo_previsto: o.prazo_previsto,
    prazo_realizado: o.prazo_realizado,
    aditivos_pct: o.aditivos_pct,
    area_m2: o.area_m2,
    desafio: o.desafio,
    solucao: o.solucao,
    projeto_arquitetura: o.projeto_arquitetura,
    credito_fotos: o.credito_fotos,
    depoimento_texto: o.depoimento_texto,
    depoimento_autor: o.depoimento_autor,
    depoimento_local: o.depoimento_local,
    capa: o.capa,
    galeria: { ...galeriaVazia(), ...(o.galeria ?? {}) },
    autorizacao: o.autorizacao,
    publicada: o.publicada,
  }
}

/** Antes de salvar: tira espaços das pontas, endereço em minúsculas, números no formato do site. */
export function prepararParaSalvar(o: DadosObraSite): DadosObraSite {
  const limpo = Object.fromEntries(
    Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
  ) as DadosObraSite
  return {
    ...limpo,
    slug: limpo.slug.toLowerCase(),
    prazo_previsto: normalizarPrazo(limpo.prazo_previsto),
    prazo_realizado: normalizarPrazo(limpo.prazo_realizado),
    aditivos_pct: normalizarAditivos(limpo.aditivos_pct),
    area_m2: normalizarArea(limpo.area_m2),
  }
}

/** Endereço público da foto. */
export function urlFotoSite(src: string, baseSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''): string {
  if (src.startsWith('/')) return src
  return `${baseSupabase.replace(/\/+$/, '')}/storage/v1/object/public/${BUCKET_SITE}/${src}`
}

/** Endereço da obra (/obras/<slug>) a partir do nome. Sempre devolve um endereço válido. */
export function slugDe(nome: string): string {
  let s = nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '')
  if (s.length < 3 || SLUGS_RESERVADOS.includes(s) || RE_UUID.test(s)) s = `obra-${s}`.replace(/-+$/, '').slice(0, 80)
  return s.length >= 3 ? s : 'obra'
}

/** Problema do endereço, ou null se estiver bom. */
export function problemaDoSlug(slug: string): string | null {
  if (slug.length < 3) return 'O endereço precisa de pelo menos 3 caracteres.'
  if (slug.length > 80) return 'O endereço pode ter no máximo 80 caracteres.'
  if (!RE_SLUG.test(slug)) return 'Use só letras minúsculas sem acento, números e hífen (ex.: casa-joa).'
  if (SLUGS_RESERVADOS.includes(slug) || RE_UUID.test(slug)) return 'Esse endereço é reservado pelo sistema. Escolha outro.'
  return null
}

// ── Normalização do que se digita ────────────────────────────────────────────

/** "0" → "0%", "2.5" → "2,5%", " 3 % " → "3%". O que não for número fica como está (e a validação avisa). */
export function normalizarAditivos(v: string): string {
  const s = v.trim().replace(/\s+/g, '').replace('.', ',')
  if (!s) return ''
  if (/^-?\d{1,3}(,\d{1,2})?$/.test(s)) return `${s}%`
  return s
}

/** "306,93 m²" → "306,93", "306.93" → "306,93". Só o número: o "m²" é acrescentado na tela. */
export function normalizarArea(v: string): string {
  let s = v.trim().replace(/\s*m(²|2)?\s*$/i, '').replace(/\s+/g, '')
  if (/^\d+\.\d{1,2}$/.test(s)) s = s.replace('.', ',')
  return s
}

/** "214" → "214 dias". */
export function normalizarPrazo(v: string): string {
  const s = v.trim().replace(/\s+/g, ' ')
  return /^\d+$/.test(s) ? `${s} dias` : s
}

// ── Regras para salvar e para publicar ───────────────────────────────────────

const OBRIGATORIOS: [keyof DadosObraSite, string][] = [
  ['categoria', 'categoria'],
  ['cidade', 'cidade'],
  ['bairro', 'bairro'],
  ['ano', 'ano'],
  ['resumo', 'resumo'],
  ['escopo', 'o que a Tyron fez'],
  ['prazo_previsto', 'prazo previsto'],
  ['prazo_realizado', 'prazo realizado'],
  ['aditivos_pct', 'aditivos'],
  ['area_m2', 'área'],
  ['desafio', 'desafio'],
  ['solucao', 'solução'],
]

/** O que falta para publicar (vazio = pode publicar). */
export function faltaParaPublicar(o: DadosObraSite): string[] {
  const falta = OBRIGATORIOS.filter(([campo]) => !String(o[campo] ?? '').trim()).map(([, rotulo]) => rotulo)
  if (!o.capa) falta.push('foto de capa')
  if (!o.autorizacao.trim()) falta.push('autorização do cliente')
  return falta
}

/** Erros de formato que impedem salvar, em qualquer situação (rascunho ou publicada). */
export function problemasParaSalvar(o: DadosObraSite): string[] {
  const p: string[] = []
  const nome = o.nome.trim()
  if (nome.length < 2) p.push('Dê um nome à obra.')
  const slug = problemaDoSlug(o.slug.trim().toLowerCase())
  if (slug) p.push(slug)
  if (o.ano.trim() && !RE_ANO.test(o.ano.trim())) p.push('Ano com 4 dígitos (ex.: 2026).')
  if (o.aditivos_pct.trim() && !RE_ADITIVOS.test(o.aditivos_pct.trim()))
    p.push('Aditivos em % do contratado (ex.: 0% ou 2,5%). Nada em R$.')
  if (o.area_m2.trim() && !RE_AREA.test(o.area_m2.trim())) p.push('Área só com o número, em m² (ex.: 306,93).')
  if (o.depoimento_texto.trim() && (!o.depoimento_autor.trim() || !o.depoimento_local.trim()))
    p.push('Depoimento precisa de autor e de quem ele é (ex.: sócio do restaurante, Icaraí).')
  for (const [campo, max] of Object.entries(LIMITES) as [keyof typeof LIMITES, number][]) {
    if (campo === 'alt') continue
    const v = o[campo as keyof DadosObraSite]
    if (typeof v === 'string' && v.trim().length > max) p.push(`"${campo}" passou de ${max} caracteres.`)
  }
  const fotos = [o.capa, ...o.galeria.antes, ...o.galeria.durante, ...o.galeria.depois].filter(Boolean) as FotoSite[]
  if (fotos.some(f => f.alt.length > LIMITES.alt)) p.push(`Descrição de foto com mais de ${LIMITES.alt} caracteres.`)
  for (const g of GRUPOS) {
    if (o.galeria[g.id].length > MAX_FOTOS_GRUPO) p.push(`${g.rotulo}: no máximo ${MAX_FOTOS_GRUPO} fotos.`)
  }
  if (o.publicada) {
    const falta = faltaParaPublicar(o)
    if (falta.length) p.push(`Para ficar publicada falta: ${falta.join(', ')}.`)
  }
  return p
}

/** Foto pequena demais para o site (aviso, não impede). */
export const fotoPequena = (f: FotoSite) => Math.max(f.largura, f.altura) < LADO_MINIMO_FOTO

// ── Conversão para as páginas do site ────────────────────────────────────────

const paraFoto = (f: FotoSite, base?: string): Foto => ({
  src: urlFotoSite(f.src, base),
  alt: f.alt,
  largura: f.largura,
  altura: f.altura,
  ...(f.posicao ? { posicao: f.posicao } : {}),
})

// Campo vazio só existe em rascunho (a 0069 não publica sem ele): na prévia vira
// o marcador de dado pendente, igual ao que o site usava antes do banco.
const texto = (v: string, rotulo: string) => (v.trim() ? v : PENDENTE(rotulo))

export function depoimentoDe(o: Pick<ObraSite, 'depoimento_texto' | 'depoimento_autor' | 'depoimento_local'>): Depoimento | undefined {
  return o.depoimento_texto.trim()
    ? { texto: o.depoimento_texto, autor: o.depoimento_autor, local: o.depoimento_local }
    : undefined
}

export function paraCase(o: ObraSitePublica, baseSupabase?: string): Case {
  const depoimento = depoimentoDe(o)
  return {
    slug: o.slug,
    nome: o.nome,
    tipo: o.tipo,
    categoria: o.categoria,
    cidade: o.cidade,
    ano: o.ano,
    bairro: texto(o.bairro, 'bairro'),
    resumo: texto(o.resumo, 'resumo'),
    escopo: texto(o.escopo, 'o que a Tyron fez'),
    prazoPrevisto: texto(o.prazo_previsto, 'prazo previsto'),
    prazoRealizado: texto(o.prazo_realizado, 'prazo realizado'),
    aditivosPct: texto(o.aditivos_pct, 'aditivos'),
    areaM2: texto(o.area_m2, 'área'),
    desafio: texto(o.desafio, 'desafio'),
    solucao: texto(o.solucao, 'solução'),
    foto: o.capa ? paraFoto(o.capa, baseSupabase) : PENDENTE('foto de capa'),
    galeria: {
      antes: o.galeria.antes.map(f => paraFoto(f, baseSupabase)),
      durante: o.galeria.durante.map(f => paraFoto(f, baseSupabase)),
      depois: o.galeria.depois.map(f => paraFoto(f, baseSupabase)),
    },
    ...(o.projeto_arquitetura ? { projetoArquitetura: o.projeto_arquitetura } : {}),
    ...(o.credito_fotos ? { creditoFotos: o.credito_fotos } : {}),
    ...(depoimento ? { depoimento } : {}),
  }
}

/** Depoimentos da home: os das 2 primeiras obras da lista que têm depoimento. */
export const MAX_DEPOIMENTOS_HOME = 2
export function depoimentosDaHome(cases: Case[]): Depoimento[] {
  return cases.flatMap(c => (c.depoimento ? [c.depoimento] : [])).slice(0, MAX_DEPOIMENTOS_HOME)
}
