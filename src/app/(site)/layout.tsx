import type { Metadata } from 'next'
import Link from 'next/link'
import { BarraMobile } from '@/components/site/BarraMobile'
import { RastreioOrigem } from '@/components/site/RastreioOrigem'
import { Revelar } from '@/components/site/Revelar'
import { SiteFooter } from '@/components/site/SiteFooter'
import { SiteHeader } from '@/components/site/SiteHeader'
import { EMPRESA } from '@/content/empresa'

const PUBLICO = process.env.SITE_PUBLICO === '1'

export const metadata: Metadata = {
  metadataBase: new URL(EMPRESA.url),
  title: { default: EMPRESA.nome, template: `%s | ${EMPRESA.nome}` },
  // Enquanto o site está em prévia (só equipe), nada é indexado.
  robots: PUBLICO ? undefined : { index: false, follow: false },
  twitter: { card: 'summary_large_image' },
}

// Um só endereço, o mesmo do Google e do Instagram (brief 6.8; decisão de 11/12/2026).
function jsonLd() {
  const e = EMPRESA
  return {
    '@context': 'https://schema.org',
    '@type': 'GeneralContractor',
    name: e.nome,
    url: e.url,
    logo: `${e.url}/brand/tyron-logo-preto.png`,
    telephone: e.telefoneE164,
    taxID: typeof e.cnpj === 'string' ? e.cnpj : undefined,
    email: e.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${e.endereco.logradouro}, ${e.endereco.numero}`,
      addressLocality: e.endereco.cidade,
      addressRegion: e.endereco.uf,
      postalCode: e.endereco.cep,
      addressCountry: 'BR',
    },
    areaServed: e.cidadesAtendidas.map(name => ({ '@type': 'City', name })),
    openingHoursSpecification: e.horario.map(h => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.dias.map(d => `https://schema.org/${d}`),
      opens: h.abre,
      closes: h.fecha,
    })),
    sameAs: [e.instagram.url],
    founder: { '@type': 'Person', name: e.engenheiro.nome, jobTitle: 'Engenheiro civil' },
  }
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-area="site" className="marca min-h-screen bg-papel text-grafite">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-grafite focus:px-4 focus:py-3 focus:text-papel"
      >
        Pular para o conteúdo
      </a>

      {!PUBLICO && (
        <div className="bg-atencao-fundo text-atencao-texto">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-[clamp(20px,4vw,48px)] py-2 font-mono text-xs uppercase tracking-[0.08em]">
            <span>Prévia do site · visível só para a equipe · [colchetes] = dado pendente</span>
            <Link href="/admin" className="underline underline-offset-4">Ir para o sistema</Link>
          </div>
        </div>
      )}

      <SiteHeader />
      <main id="conteudo">{children}</main>
      <SiteFooter />
      <BarraMobile />
      <RastreioOrigem />
      <Revelar />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd()).replace(/</g, '\\u003c') }}
      />
    </div>
  )
}
