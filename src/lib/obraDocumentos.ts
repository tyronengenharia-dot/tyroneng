// Documentos da obra enviados pelo sistema (item 5.05, migration 0062).
// Ficam no bucket PRIVADO obra-documentos, em <obra_id>/<documento_id>/<nome>, e o
// documento guarda o link da rota /api/arquivo (confere a sessão; o cliente só abre
// o arquivo de documento liberado). Código puro: pode ir para o navegador.

import { linkArquivo } from './arquivos'

export const BUCKET_DOCUMENTOS = 'obra-documentos'
export const PREFIXO_DOCUMENTO = '/api/arquivo/obra-documentos/'
export const LIMITE_DOCUMENTO = 20 * 1024 * 1024 // igual ao file_size_limit do bucket

/** Extensões aceitas → tipo gravado no Storage (o bucket só aceita estes). */
export const TIPOS_DOCUMENTO: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}
export const ACEITA_DOCUMENTO = Object.keys(TIPOS_DOCUMENTO).map(e => `.${e}`).join(',')

export const extensao = (nome: string) => nome.match(/\.([A-Za-z0-9]{1,8})$/)?.[1]?.toLowerCase() ?? ''

/** "Contrato Assinado (v2).PDF" → "Contrato-Assinado-v2.pdf": só letras sem acento,
 *  números, ponto, hífen e sublinhado, para o caminho não precisar de codificação. */
export function nomeDeArquivo(nome: string): string {
  const ext = extensao(nome)
  const base = (ext ? nome.slice(0, -(ext.length + 1)) : nome)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80)
  return `${base || 'documento'}${ext ? `.${ext}` : ''}`
}

/** "Contrato Assinado.pdf" → "Contrato Assinado" (para sugerir o nome do documento). */
export const nomeSemExtensao = (nome: string) => nome.replace(/\.[A-Za-z0-9]{1,8}$/, '').trim()

export function caminhoDoDocumento(obraId: string, documentoId: string, arquivo: string) {
  return `${obraId}/${documentoId}/${nomeDeArquivo(arquivo)}`
}

export const linkDoDocumento = (caminho: string) => linkArquivo('obra-documentos', caminho)

/** Caminho no bucket, quando o link é de arquivo enviado pelo sistema. */
export function caminhoDoLink(url: string | null | undefined): string | null {
  return url?.startsWith(PREFIXO_DOCUMENTO) ? decodeURIComponent(url.slice(PREFIXO_DOCUMENTO.length)) : null
}

/** O que o cliente consegue abrir (mesma regra de painel_link_documento_ok, 0062). */
export function linkParaCliente(url: string | null | undefined, obraId: string): 'ok' | 'so-equipe' | 'sem-link' {
  if (!url) return 'sem-link'
  if (/^https?:\/\//i.test(url)) return 'ok'
  if (url.startsWith(`${PREFIXO_DOCUMENTO}${obraId}/`)) return 'ok'
  if (url.startsWith('/api/arquivo/')) return 'so-equipe'
  return 'sem-link'
}

/** 1536 → "1,5 KB" (base 1024, como o painel do Supabase) */
export function tamanhoLegivel(bytes: number) {
  const v = Math.max(0, Number(bytes) || 0)
  if (v < 1024) return `${v} B`
  const [u, d] = v < 1024 ** 2 ? ['KB', 1024] : v < 1024 ** 3 ? ['MB', 1024 ** 2] : ['GB', 1024 ** 3]
  const x = v / (d as number)
  return `${x.toLocaleString('pt-BR', { maximumFractionDigits: x < 10 ? 1 : 0 })} ${u}`
}
