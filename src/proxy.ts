import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Next 16: a antiga convenção `middleware.ts` passou a se chamar `proxy.ts`.
//
// Áreas do projeto:
//   /admin/**  → sistema interno: exige login e papel de equipe
//   /api/**    → rotas de API (cada uma faz a própria checagem)
//   /painel/** → painel do cliente (Obra Aberta): exige login; o banco decide a obra
//   site       → público quando SITE_PUBLICO=1; antes disso, só a equipe logada
//                vê (prévia) e o resto do mundo cai no comportamento antigo
//   resto      → público (login)

const ADMIN = '/admin'
const PAINEL = '/painel'

// Primeiro segmento dos caminhos que o admin usava antes de ir para /admin.
// Redirecionamos com 307 (temporário): `/` e `/obras` viram páginas do site
// quando ele for ligado, e um 308 ficaria preso no cache dos navegadores.
const CAMINHOS_ANTIGOS = new Set([
  'acervotecnico', 'agenda', 'auditoria', 'bancos', 'comparacao', 'compras',
  'configuracoes', 'contratos', 'emprestimos', 'estoque', 'financeiro', 'folha',
  'gestao-de-pessoas', 'insumos', 'licitacao', 'notas-fiscais', 'obras',
  'propostas', 'referencias', 'relatorios', 'servicos',
])

// Páginas do site público (brief 6.1). `/obras` é o portfólio (2.06); mas
// `/obras/<uuid>` e `/obras/nova` NÃO são do site: são links antigos do admin e
// continuam redirecionando.
const ROTAS_SITE = [
  '/como-funciona', '/obras', '/reformas', '/construcao',
  '/comercial', '/construcao-para-investidores', '/sobre', '/contato', '/privacidade',
]
const OBRAS_DO_ADMIN = new Set(['nova'])
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PAPEIS_EQUIPE = ['admin', 'gestor', 'funcionario']

function ehRotaSite(pathname: string) {
  return pathname === '/' || ROTAS_SITE.some(rota => casa(pathname, rota))
}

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

function clienteSupabase(request: NextRequest, response: NextResponse) {
  return createServerClient(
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
}

async function lerPapel(supabase: ReturnType<typeof clienteSupabase>) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { user: null, role: null }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  return { user, role: (profile?.role as string | undefined) ?? 'viewer' }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const segmentos = pathname.split('/')
  const primeiro = segmentos[1] ?? ''

  // Links antigos de obra do admin (/obras/<uuid>/...) → /admin/obras/<uuid>/...
  if (primeiro === 'obras' && (UUID.test(segmentos[2] ?? '') || OBRAS_DO_ADMIN.has(segmentos[2] ?? ''))) {
    return NextResponse.redirect(new URL(`${ADMIN}${pathname}${search}`, request.url), 307)
  }

  // Site público
  if (ehRotaSite(pathname)) {
    if (process.env.SITE_PUBLICO === '1') return NextResponse.next()

    // Site ainda desligado: só a equipe logada vê, como prévia.
    const response = NextResponse.next({ request: { headers: request.headers } })
    const { role } = await lerPapel(clienteSupabase(request, response))
    if (role && PAPEIS_EQUIPE.includes(role)) return response

    // Para os demais, o comportamento de antes do site.
    if (pathname === '/') return NextResponse.redirect(new URL(ADMIN, request.url), 307)
    // `/obras` continua levando ao admin, como antes do site; páginas de case dão 404
    if (pathname === '/obras') return NextResponse.redirect(new URL(`${ADMIN}/obras${search}`, request.url), 307)
    return NextResponse.rewrite(new URL('/_site-desligado', request.url), { status: 404 })
  }

  // Caminhos antigos do admin → /admin/...
  if (CAMINHOS_ANTIGOS.has(primeiro)) {
    return NextResponse.redirect(new URL(`${ADMIN}${pathname}${search}`, request.url), 307)
  }

  // Painel do cliente (Obra Aberta, Fase 4): exige login (cliente ou equipe).
  // Quem pode ver cada obra é decidido no banco (funções painel_*, 0048).
  if (casa(pathname, PAINEL)) {
    const livre =
      pathname === `${PAINEL}/entrar` ||
      casa(pathname, `${PAINEL}/auth`) ||
      /\.(png|webmanifest)$/.test(pathname) ||
      pathname === `${PAINEL}/sw.js` // service worker das notificações (5.06): o navegador busca sem seguir redirecionamento
    const response = NextResponse.next({ request: { headers: request.headers } })
    const supabase = clienteSupabase(request, response)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user && !livre) {
      const entrar = new URL(`${PAINEL}/entrar`, request.url)
      if (pathname !== PAINEL) entrar.searchParams.set('next', pathname + search)
      return NextResponse.redirect(entrar)
    }
    return response
  }

  // Tudo que não é admin é público.
  if (!casa(pathname, ADMIN)) {
    return NextResponse.next()
  }

  // Resposta mutável para o Supabase poder renovar os cookies de sessão
  const response = NextResponse.next({ request: { headers: request.headers } })
  const supabase = clienteSupabase(request, response)

  const { user, role } = await lerPapel(supabase)

  if (!user || !role) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', pathname + search)
    return NextResponse.redirect(loginUrl)
  }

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
