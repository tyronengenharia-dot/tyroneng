import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { BUCKET_FOTOS, CAMINHO_FOTO } from '@/lib/obraFotos'

// Entrega uma foto do diário guardada no bucket PRIVADO obra-fotos (migration 0054).
// Gera uma URL assinada com a sessão de quem pede: a policy do Storage decide
// (equipe vê tudo; cliente só foto de diário liberado da obra dele, com o painel
// ligado). Sem permissão ou sem sessão → 404, sem dizer se o arquivo existe.

const VALIDADE_S = 3600 // URL assinada
const CACHE_S = 600 // o navegador reaproveita o redirecionamento por 10 min (bem antes de a URL vencer)

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/obra-foto/[...caminho]'>) {
  const { caminho } = await ctx.params
  const path = caminho.map(decodeURIComponent).join('/')
  if (!CAMINHO_FOTO.test(path)) return new NextResponse(null, { status: 404 })

  const db = await createSupabaseServer()
  const { data, error } = await db.storage.from(BUCKET_FOTOS).createSignedUrl(path, VALIDADE_S)
  if (error || !data?.signedUrl) return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })

  return NextResponse.redirect(data.signedUrl, {
    status: 302,
    headers: { 'Cache-Control': `private, max-age=${CACHE_S}` },
  })
}
