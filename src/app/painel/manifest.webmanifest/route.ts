// Manifesto do aplicativo "Obra Aberta" (PWA). Fica dentro de /painel para o
// aplicativo instalado abrir direto no painel e não no site.
export const dynamic = 'force-static'

export function GET() {
  const manifesto = {
    name: 'Obra Aberta · Tyron Engenharia',
    short_name: 'Obra Aberta',
    description: 'Acompanhe a sua obra: cronograma, diário com fotos, financeiro, documentos e decisões.',
    id: '/painel',
    start_url: '/painel',
    scope: '/painel',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0D0E10',
    theme_color: '#0D0E10',
    lang: 'pt-BR',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/painel/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/painel/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/painel/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
  return new Response(JSON.stringify(manifesto), {
    headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  })
}
