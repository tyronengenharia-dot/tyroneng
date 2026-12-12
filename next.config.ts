import type { NextConfig } from "next";
import { REDIRECIONAMENTOS_WIX } from "./src/content/redirecionamentos-wix";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // brief 6.8/6.9: endereços do site antigo (Wix) → páginas novas
  async redirects() {
    return REDIRECIONAMENTOS_WIX;
  },
};

export default nextConfig;
