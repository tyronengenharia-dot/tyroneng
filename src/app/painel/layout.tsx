import type { Metadata, Viewport } from 'next'

// Painel do cliente "Obra Aberta" (Fase 4). Aplicativo instalável (PWA):
// manifesto em /painel/manifest.webmanifest. Fora dos buscadores.
export const metadata: Metadata = {
  title: { default: 'Obra Aberta', template: '%s · Obra Aberta' },
  description: 'Acompanhe a sua obra com a Tyron Engenharia: cronograma, diário com fotos, financeiro, documentos e decisões.',
  robots: { index: false, follow: false },
  manifest: '/painel/manifest.webmanifest',
  applicationName: 'Obra Aberta',
  appleWebApp: { capable: true, title: 'Obra Aberta', statusBarStyle: 'black-translucent' },
  icons: {
    apple: [{ url: '/painel/icone-180.png', sizes: '180x180' }],
  },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#0D0E10',
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
}

export default function PainelRaiz({ children }: { children: React.ReactNode }) {
  return (
    <div data-area="painel" className="marca min-h-dvh bg-papel text-grafite antialiased">
      {children}
    </div>
  )
}
