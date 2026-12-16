import type { NextConfig } from "next";
import { REDIRECIONAMENTOS_WIX } from "./src/content/redirecionamentos-wix";

// Endereço único do site (3.03). O www e o *.workers.dev servem o mesmo Worker.
const DOMINIO = "tyronengenharia.com";

// Fotos das obras do site enviadas pelo admin (bucket público site-obras, 0069).
// O Next lê o .env antes deste arquivo; na Cloudflare, é variável de build.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  images: {
    remotePatterns: SUPABASE_URL
      ? [new URL(`${SUPABASE_URL}/storage/v1/object/public/site-obras/**`)]
      : [],
  },
  async redirects() {
    return [
      // www → raiz, mantendo caminho e parâmetros (um endereço só para o Google)
      {
        source: "/:caminho*",
        has: [{ type: "host", value: `www.${DOMINIO}` }],
        destination: `https://${DOMINIO}/:caminho*`,
        permanent: true,
      },
      // brief 6.8/6.9: endereços do site antigo (Wix) → páginas novas
      ...REDIRECIONAMENTOS_WIX,
    ];
  },
  async headers() {
    return [
      // Depois da primeira visita por https, o navegador não tenta mais http (1 ano).
      // Sem includeSubDomains: subdomínios (e-mail da Zoho etc.) ficam como estão.
      {
        source: "/:caminho*",
        has: [{ type: "host", value: DOMINIO }],
        headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000" }],
      },
      // O endereço de teste do Worker não entra no Google (o site é o domínio).
      {
        source: "/:caminho*",
        has: [{ type: "host", value: "(?<sub>.+)\\.workers\\.dev" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
