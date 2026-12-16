import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { caminhoValido, ehBucketPrivado } from '@/lib/arquivos'

// Entrega um arquivo dos buckets privados (comprovantes, documentos, acervo,
// receipts; item 1.5.03, migration 0061). Gera uma URL assinada com a sessão de
// quem pede: a policy do Storage decide (hoje, só a equipe). Sem permissão, sem
// sessão ou arquivo inexistente → 404, sem dizer qual dos três.
// ?baixar=1 força o download com o nome do arquivo.

const VALIDADE_S = 300 // a URL assinada vale 5 min: o suficiente para abrir ou baixar
const nada = () => new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })

export async function GET(req: NextRequest, ctx: RouteContext<'/api/arquivo/[bucket]/[...caminho]'>) {
  const { bucket, caminho } = await ctx.params
  let path: string
  try {
    path = caminho.map(decodeURIComponent).join('/')
  } catch {
    return nada()
  }
  if (!ehBucketPrivado(bucket) || !caminhoValido(path)) return nada()

  const db = await createSupabaseServer()
  const baixar = req.nextUrl.searchParams.get('baixar') === '1'
  const { data, error } = await db.storage.from(bucket).createSignedUrl(path, VALIDADE_S, baixar ? { download: path.split('/').pop() } : undefined)
  if (error || !data?.signedUrl) return nada()

  return NextResponse.redirect(data.signedUrl, {
    status: 302,
    // Sem cache: cada abertura confere a sessão de novo (computador compartilhado,
    // logo depois de sair, não reabre o comprovante pelo cache do navegador).
    headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  })
}
