// Fotos das obras do site (item 6.01). Roda no navegador do admin.
//
// O navegador reduz e regrava cada foto antes de enviar, como no diário de obra
// (src/lib/obraFotos.ts): lado maior até 2400 px, JPEG 82%. Regravar pelo canvas
// descarta os metadados do arquivo, inclusive a localização (GPS) que o celular
// grava, que numa obra residencial mostraria o endereço do cliente. A orientação da
// foto é aplicada antes. Foto menor que isso não é ampliada.

/** Lado maior das fotos do site (a capa ocupa a tela inteira no computador). */
export const LADO_FOTO_SITE = 2400
const QUALIDADE = 0.82
/** Arquivo de origem acima disso nem é aberto (protege o navegador de imagens enormes). */
const MAX_ORIGEM = 40 * 1024 * 1024

export type FotoPreparada = { blob: Blob; largura: number; altura: number }

export async function prepararFotoSite(arquivo: File): Promise<FotoPreparada> {
  if (!arquivo.type.startsWith('image/')) throw new Error(`${arquivo.name}: não é uma imagem`)
  if (arquivo.size > MAX_ORIGEM) throw new Error(`${arquivo.name}: arquivo grande demais (máx. 40 MB)`)
  let img: ImageBitmap
  try {
    img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`${arquivo.name}: formato não suportado neste navegador (envie JPG ou PNG)`)
  }
  try {
    const escala = Math.min(1, LADO_FOTO_SITE / Math.max(img.width, img.height))
    const largura = Math.max(1, Math.round(img.width * escala))
    const altura = Math.max(1, Math.round(img.height * escala))
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Navegador sem suporte a canvas')
    ctx.fillStyle = '#ffffff' // PNG com transparência vira fundo branco no JPEG
    ctx.fillRect(0, 0, largura, altura)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, largura, altura)
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', QUALIDADE))
    if (!blob) throw new Error(`${arquivo.name}: não foi possível converter a imagem`)
    return { blob, largura, altura }
  } finally {
    img.close()
  }
}
