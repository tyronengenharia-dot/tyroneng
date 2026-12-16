import type { MetadataRoute } from 'next'
import { EMPRESA } from '@/content/empresa'

// brief 6.8: Disallow em /painel, /admin e nas páginas de login.
// Com o site desligado (SITE_PUBLICO≠1) nada é indexado: o domínio ainda serve
// só o sistema. A chave é lida no build, como o resto do site.
export default function robots(): MetadataRoute.Robots {
  if (process.env.SITE_PUBLICO !== '1') {
    return { rules: { userAgent: '*', disallow: '/' } }
  }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api', '/login', '/painel', '/contato/obrigado', '/_site-desligado'],
    },
    sitemap: `${EMPRESA.url}/sitemap.xml`,
  }
}
