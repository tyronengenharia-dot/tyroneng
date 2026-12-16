// 2.059 · Documentos oficiais de cada oportunidade, lidos do PNCP na hora (sem cópia própria).
// /arquivos traz só os arquivos em vigor; /historico traz cada inclusão, retificação e exclusão de
// documento com título e data, inclusive dos que foram substituídos. O PNCP deixa de servir o
// arquivo excluído (HTTP 422), por isso o substituído aparece com as datas e sem download.
// O arquivo passa pela rota /api/licitacoes/documento, que monta o endereço só a partir do registro
// do PNCP gravado no banco e devolve o tipo certo, para o PDF abrir no navegador.
import { controlePncp } from './licitacaoAtos'
import { buscarPncp } from './pncp'

export const ROTA_DOCUMENTO = '/api/licitacoes/documento'

export interface DocumentoOficial {
  sequencial: number
  titulo: string
  tipo: string | null
  /** Primeira publicação conhecida (inclusão no histórico ou data do PNCP), no texto da fonte. */
  incluidoEm: string | null
  /** Última retificação dos dados do documento, se houve. */
  retificadoEm: string | null
  /** Exclusão no histórico; nulo quando está em vigor. */
  excluidoEm: string | null
  emVigor: boolean
}
export interface DocumentosPncp { emVigor: DocumentoOficial[]; retirados: DocumentoOficial[] }

const texto = (v: unknown, limite: number) => typeof v === 'string' && v.trim() ? v.trim().slice(0, limite) : null
const inteiro = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 100000 ? v : null
/** Datas do PNCP vêm sem fuso, em horário de Brasília. Comparáveis como texto depois de normalizadas. */
const data = (v: unknown) => {
  const t = texto(v, 40)
  return t && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(t) ? t.replace(' ', 'T') : null
}

/**
 * Junta a lista em vigor e o histórico num só quadro por documento. O histórico decide quando cada
 * um entrou e saiu (categoria 6, documento de contratação: tipo 0 inclusão, 1 retificação, 2 exclusão);
 * a lista decide o que está em vigor agora e o título atual.
 */
export function montarDocumentos(arquivos: unknown, historico: unknown): DocumentosPncp {
  const docs = new Map<number, DocumentoOficial>()
  const obter = (seq: number, titulo: string | null, tipo: string | null) => {
    let d = docs.get(seq)
    if (!d) docs.set(seq, d = { sequencial: seq, titulo: titulo ?? `Documento ${seq}`, tipo, incluidoEm: null, retificadoEm: null, excluidoEm: null, emVigor: false })
    return d
  }
  const eventos = (Array.isArray(historico) ? historico : []).flatMap(e => {
    if (!e || typeof e !== 'object') return []
    const r = e as Record<string, unknown>
    const seq = inteiro(r.documentoSequencial), quando = data(r.logManutencaoDataInclusao)
    return r.categoriaLogManutencao === 6 && seq && quando ? [{ r, seq, quando }] : []
  }).sort((a, b) => a.quando.localeCompare(b.quando))
  for (const { r, seq, quando } of eventos) {
    const d = obter(seq, texto(r.documentoTitulo, 300), texto(r.documentoTipo, 120))
    if (r.tipoLogManutencao === 0) { d.incluidoEm ??= quando; d.excluidoEm = null }
    else if (r.tipoLogManutencao === 2) d.excluidoEm = quando
    else if (r.tipoLogManutencao === 1) d.retificadoEm = quando
    d.titulo = texto(r.documentoTitulo, 300) ?? d.titulo
    d.tipo = texto(r.documentoTipo, 120) ?? d.tipo
  }
  for (const a of Array.isArray(arquivos) ? arquivos : []) {
    if (!a || typeof a !== 'object') continue
    const r = a as Record<string, unknown>
    const seq = inteiro(r.sequencialDocumento)
    if (!seq) continue
    const d = obter(seq, texto(r.titulo, 300), texto(r.tipoDocumentoNome, 120))
    d.titulo = texto(r.titulo, 300) ?? d.titulo
    d.tipo = texto(r.tipoDocumentoNome, 120) ?? d.tipo
    d.incluidoEm ??= data(r.dataPublicacaoPncp)
    // Inativo sem exclusão no histórico: retirado, com a data desconhecida.
    if (r.statusAtivo !== false) { d.emVigor = true; d.excluidoEm = null }
  }
  // Fora da lista em vigor e sem exclusão no histórico: o PNCP não o serve mais; trata como retirado.
  const todos = [...docs.values()]
  return {
    emVigor: todos.filter(d => d.emVigor).sort((a, b) => a.sequencial - b.sequencial),
    retirados: todos.filter(d => !d.emVigor).sort((a, b) => (b.excluidoEm ?? '').localeCompare(a.excluidoEm ?? '') || b.sequencial - a.sequencial),
  }
}

const TIPOS: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  txt: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8',
  zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet',
}
/** Só estes abrem no navegador; HTML, SVG e o resto sempre baixam (não rodam na origem da Central). */
const VISIVEIS = new Set(['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'txt', 'csv'])

/** Extensão de 2 a 4 caracteres com ao menos uma letra ("Processo 198.2026" não tem extensão). */
export function extensao(nome: string) {
  const e = /\.([a-z0-9]{2,4})$/i.exec(nome.trim())?.[1]?.toLowerCase()
  return e && /[a-z]/.test(e) ? e : null
}
/** Botão "Visualizar" na tela. Sem extensão no título (11% na amostra do PNCP), quem decide é a rota,
 *  pelo nome real do arquivo: PDF abre, ZIP baixa. */
export const mostrarVisualizar = (titulo: string) => { const e = extensao(titulo); return e === null || VISIVEIS.has(e) }
export const rotuloExtensao = (titulo: string) => extensao(titulo)?.toUpperCase() ?? null

/** Nome do arquivo informado pelo PNCP no Content-Disposition (vem com + e %XX). */
export function nomeDoCabecalho(cabecalho: string | null) {
  if (!cabecalho) return null
  const estrela = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(cabecalho)
  const simples = /filename\s*=\s*"([^"]*)"|filename\s*=\s*([^;]+)/.exec(cabecalho)
  const bruto = estrela?.[1] ?? simples?.[1] ?? simples?.[2]
  if (!bruto) return null
  try { return decodeURIComponent(bruto.trim().replace(/\+/g, ' ')) } catch { return bruto.trim() }
}

/** Nome seguro para salvar: sem barras, controles ou aspas; preserva acentos pelo filename*. */
export function nomeSeguro(nome: string, sequencial: number) {
  const limpo = nome.replace(/[\u0000-\u001f\u007f"\\/:*?<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180)
  return limpo && limpo !== '.' && limpo !== '..' ? limpo : `documento-${sequencial}`
}

/** Cabeçalhos da resposta da rota: tipo pela extensão, para ver (inline) ou baixar (attachment). */
export function cabecalhosArquivo(nome: string, baixar: boolean, tamanho: string | null) {
  const ext = extensao(nome) ?? ''
  const visualizar = !baixar && VISIVEIS.has(ext)
  const ascii = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '_').replace(/[%;]/g, '_')
  const h = new Headers({
    'Content-Type': TIPOS[ext] ?? 'application/octet-stream',
    'Content-Disposition': `${visualizar ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nome)}`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, max-age=600',
    'Referrer-Policy': 'no-referrer',
  })
  if (tamanho && /^\d+$/.test(tamanho)) h.set('Content-Length', tamanho)
  return h
}

export const enderecoDocumento = (chave: string, sequencial: number, baixar = false) =>
  `${ROTA_DOCUMENTO}?${new URLSearchParams({ chave, seq: String(sequencial), ...(baixar ? { baixar: '1' } : {}) })}`

export const enderecoCopia = (id: number, baixar = false) => `${ROTA_DOCUMENTO}?guardado=${id}${baixar ? '&baixar=1' : ''}`

export const enderecoArquivoPncp = (identificador: string, sequencial: number) => {
  const c = controlePncp(identificador)
  return c ? `https://pncp.gov.br/pncp-api/v1/orgaos/${c.cnpj}/compras/${c.ano}/${c.sequencial}/arquivos/${sequencial}` : null
}

/** Lê do PNCP a lista em vigor e o histórico da contratação. Um histórico que falha não impede a lista. */
export async function buscarDocumentosPncp(identificador: string, signal: AbortSignal): Promise<DocumentosPncp> {
  const c = controlePncp(identificador)
  if (!c) throw new Error('Identificador do PNCP inválido.')
  const base = `https://pncp.gov.br/api/pncp/v1/orgaos/${c.cnpj}/compras/${c.ano}/${c.sequencial}`
  const ler = async (caminho: string) => {
    const r = await buscarPncp(base + caminho, signal)
    if (r.status === 204 || r.status === 404) { await r.body?.cancel(); return [] }
    if (!r.ok) { await r.body?.cancel(); throw new Error(`O PNCP retornou HTTP ${r.status}.`) }
    const json: unknown = await r.json()
    if (!Array.isArray(json)) throw new Error('Formato inesperado do PNCP.')
    return json
  }
  const [arquivos, historico] = await Promise.all([ler('/arquivos'), ler('/historico').catch(() => [])])
  return montarDocumentos(arquivos, historico)
}

/** Data do PNCP (Brasília, sem fuso) como dd/mm/aaaa hh:mm, sem conversão de fuso. */
export function dataPncpLegivel(t: string | null) {
  const m = t && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(t)
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : null
}
