import type { SupabaseClient } from '@supabase/supabase-js'
import type { DiarioFoto } from '@/types/diario-riscos'

// Fotos do diário de obra no bucket PRIVADO obra-fotos (migration 0054, item 5.01).
//
// O navegador reduz e regrava cada foto antes de enviar:
//   * foto: lado maior até 2048 px, JPEG 82%;
//   * prévia: lado maior até 640 px, JPEG 72% (é o que as listas e miniaturas baixam).
// Regravar pelo canvas descarta os metadados do arquivo original, incluindo a
// localização (GPS) que o celular grava. A orientação é aplicada antes.
// A foto só é servida por /api/obra-foto/<caminho>, que confere a permissão.

export const BUCKET_FOTOS = 'obra-fotos'
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
/** <obra_id>/<diario_id>/<id>.jpg ou <id>-p.jpg (prévia) */
export const CAMINHO_FOTO = new RegExp(`^${UUID}/${UUID}/${UUID}(-p)?\\.jpg$`)

export const urlFoto = (path: string) => `/api/obra-foto/${path}`

const LADO_FOTO = 2048
const LADO_PREVIA = 640
/** Arquivo de origem acima disso nem é aberto (protege o navegador de imagens enormes). */
const MAX_ORIGEM = 40 * 1024 * 1024

async function regravar(img: ImageBitmap, lado: number, qualidade: number): Promise<Blob> {
  const escala = Math.min(1, lado / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * escala))
  const h = Math.max(1, Math.round(img.height * escala))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Navegador sem suporte a canvas')
  ctx.fillStyle = '#ffffff' // PNG com transparência vira fundo branco no JPEG
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', qualidade))
  if (!blob) throw new Error('Não foi possível converter a imagem')
  return blob
}

export async function prepararFoto(arquivo: File) {
  if (!arquivo.type.startsWith('image/')) throw new Error(`${arquivo.name}: não é uma imagem`)
  if (arquivo.size > MAX_ORIGEM) throw new Error(`${arquivo.name}: arquivo grande demais (máx. 40 MB)`)
  let img: ImageBitmap
  try {
    img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`${arquivo.name}: formato não suportado neste navegador (envie JPG ou PNG)`)
  }
  try {
    const [foto, previa] = await Promise.all([regravar(img, LADO_FOTO, 0.82), regravar(img, LADO_PREVIA, 0.72)])
    return { foto, previa }
  } finally {
    img.close()
  }
}

/** Reduz e envia uma foto; devolve o item pronto para o diário. Só equipe (policy do bucket). */
export async function enviarFoto(db: SupabaseClient, obraId: string, diarioId: string, arquivo: File): Promise<DiarioFoto> {
  const { foto, previa } = await prepararFoto(arquivo)
  const id = crypto.randomUUID()
  const path = `${obraId}/${diarioId}/${id}.jpg`
  const pathPrevia = `${obraId}/${diarioId}/${id}-p.jpg`
  const opcoes = { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false }
  const r1 = await db.storage.from(BUCKET_FOTOS).upload(path, foto, opcoes)
  if (r1.error) throw new Error(`${arquivo.name}: ${r1.error.message}`)
  const r2 = await db.storage.from(BUCKET_FOTOS).upload(pathPrevia, previa, opcoes)
  if (r2.error) {
    await db.storage.from(BUCKET_FOTOS).remove([path])
    throw new Error(`${arquivo.name}: ${r2.error.message}`)
  }
  return { url: urlFoto(path), path, previa: pathPrevia, bytes: foto.size + previa.size, legenda: '' }
}

/** Caminhos no bucket de uma lista de fotos (ignora fotos antigas por link). */
export const caminhosDe = (fotos: DiarioFoto[]) => fotos.flatMap(f => [f.path, f.previa].filter((p): p is string => !!p))

/** Apaga do bucket os arquivos dessas fotos. Falha é só registrada: sobra vira "foto solta" e sai na limpeza. */
export async function apagarArquivos(db: SupabaseClient, caminhos: string[]) {
  if (!caminhos.length) return
  const { error } = await db.storage.from(BUCKET_FOTOS).remove(caminhos)
  if (error) console.error('[obra-fotos] remover', error.message)
}
