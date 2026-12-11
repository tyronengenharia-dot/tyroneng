import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Next 16: a antiga convenção `middleware.ts` passou a se chamar `proxy.ts`.
//
// Áreas do projeto:
//   /admin/**  → sistema interno: exige login e papel de equipe
//   /api/**    → rotas de API (cada uma faz a própria checagem)
//   resto      → público (site, login)

const ADMIN = '/admin'

// Primeiro segmento dos caminhos que o admin usava antes de ir para /admin.
// Redirecionamos com 307 (temporário) porque `/` e `/obras` vão virar páginas
// do site público na Fase 2 — um 308 ficaria preso no cache dos navegadores.
const CAMINHOS_ANTIGOS = new Set([
  'acervotecnico', 'agenda', 'auditoria', 'bancos', 'comparacao', 'compras',
  'configuracoes', 'contratos', 'emprestimos', 'estoque', 'financeiro', 'folha',
  'gestao-de-pessoas', 'insumos', 'licitacao', 'notas-fiscais', 'obras',
  'propostas', 'referencias', 'relatorios', 'servicos',
])

// Para onde cada papel vai ao abrir /admin
const HOME_POR_PAPEL: Record<string, string> = {
  admin: ADMIN,
  gestor: `${ADMIN}/acervotecnico`,
  funcionario: `${ADMIN}/compras`,
}

// Quais papéis acessam cada rota. A primeira que casar vale; /admin fica por último.
const PAPEIS_POR_ROTA: [string, string[]][] = [
  [`${ADMIN}/acervotecnico`, ['admin', 'gestor', 'funcionario']],
  [`${ADMIN}/agenda`, ['admin']],
  [`${ADMIN}/compras`, ['admin', 'funcionario']],
  [`${ADMIN}/contratos`, ['admin']],
  [`${ADMIN}/estoque`, ['admin', 'funcionario']],
  [`${ADMIN}/financeiro`, ['admin']],
  [`${ADMIN}/folha`, ['admin']],
  [`${ADMIN}/gestao-de-pessoas`, ['admin']],
  [`${ADMIN}/licitacao`, ['admin', 'gestor']],
  [`${ADMIN}/notas-fiscais`, ['admin', 'funcionario']],
  [`${ADMIN}/obras`, ['admin', 'funcionario']],
  [`${ADMIN}/propostas`, ['admin']],
  [ADMIN, ['admin']],
]

function casa(pathname: string, rota: string) {
  return pathname === rota || pathname.startsWith(rota + '/')
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  // Raiz: até o site público existir (Fase 2), quem abre "/" cai no admin.
  if (pathname === '/') {
    return NextResponse.redirect(new URL(ADMIN, request.url), 307)
  }

  // Caminhos antigos do admin → /admin/...
  const primeiro = pathname.split('/')[1] ?? ''
  if (CAMINHOS_ANTIGOS.has(primeiro)) {
    return NextResponse.redirect(new URL(`${ADMIN}${pathname}${search}`, request.url), 307)
  }

  // Tudo que não é admin é público.
  if (!casa(pathname, ADMIN)) {
    return NextResponse.next()
  }

  // Resposta mutável para o Supabase poder renovar os cookies de sessão
  const response = NextResponse.next({ request: { headers: request.headers } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value)
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', pathname + search)
    return NextResponse.redirect(loginUrl)
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const role: string = profile?.role ?? 'viewer'
  const home = HOME_POR_PAPEL[role]

  // Papel sem área no admin (ex.: futuro cliente) → login com aviso, sem laço de redirect.
  if (!home) {
    return NextResponse.redirect(new URL('/login?erro=sem-acesso', request.url))
  }

  if (pathname === ADMIN && home !== ADMIN) {
    return NextResponse.redirect(new URL(home, request.url))
  }

  const regra = PAPEIS_POR_ROTA.find(([rota]) => casa(pathname, rota))
  if (regra && !regra[1].includes(role)) {
    return NextResponse.redirect(new URL(home, request.url))
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
