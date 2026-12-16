import { Suspense } from 'react'
import CatalogoAbas from '@/components/catalogo/CatalogoAbas'

// Catálogo (OB1.03 do PLANO.obras.md): Insumos, Serviços e Referências numa página só,
// com a aba na URL (?aba=servicos). Por enquanto só o menu novo (chave NAV_V2) traz até
// aqui; /admin/insumos, /admin/servicos e /admin/referencias seguem abrindo as mesmas
// telas e viram redirecionamento para a aba certa na troca definitiva do menu.
//
// O Suspense é exigido pelo Next: página estática que lê a URL com useSearchParams sem ele
// quebra o build.
export default function CatalogoPage() {
  return (
    <Suspense fallback={null}>
      <CatalogoAbas />
    </Suspense>
  )
}
