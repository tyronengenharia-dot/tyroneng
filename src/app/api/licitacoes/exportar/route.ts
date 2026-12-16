import type { NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { filtroParaBanco, lerFiltro } from '@/lib/licitacaoFiltros'
import { ORDENS, lerVista } from '@/lib/licitacaoOportunidades'
import { COLUNAS_CSV, MAX_LINHAS_CSV, gerarCsv, nomeArquivoCsv, type LinhaCsv } from '@/lib/licitacaoCsv'
import { hojeBrasilia } from '@/lib/licitacaoPainel'

export const preferredRegion = 'gru1'

// 2.098 · CSV da lista de Oportunidades com o mesmo filtro e a mesma ordem da tela (parâmetros da URL).
// Lê em páginas de 1.000 (limite do PostgREST) até 10.000 linhas; o cabeçalho X-Linhas-Total informa o total.
export async function GET(request: NextRequest) {
  const db = await createSupabaseServer()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return Response.json({ erro: 'Entre no sistema para exportar.' }, { status: 401 })
  const { data: perfil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!perfil || !['admin', 'gestor'].includes(perfil.role)) {
    return Response.json({ erro: 'Acesso restrito a administradores e gestores.' }, { status: 403 })
  }

  const params = request.nextUrl.searchParams
  const filtro = lerFiltro(params)
  const ordem = ORDENS[lerVista(params, filtro).ordem]
  const linhas: LinhaCsv[] = []
  let total = 0
  for (let de = 0; de < MAX_LINHAS_CSV; de += 1000) {
    const { data, error, count } = await db.rpc('licitacao_oportunidades_filtradas', { p_filtro: filtroParaBanco(filtro) }, { count: de ? undefined : 'exact' })
      .select(COLUNAS_CSV).order(ordem.coluna, { ascending: ordem.crescente, nullsFirst: false }).order('chave')
      .range(de, Math.min(de + 999, MAX_LINHAS_CSV - 1))
    if (error) {
      console.error('Falha ao exportar as oportunidades', error)
      return Response.json({ erro: 'Não foi possível consultar as oportunidades.' }, { status: 502 })
    }
    if (!de) total = count ?? 0
    const pagina = (data ?? []) as unknown as LinhaCsv[]
    linhas.push(...pagina)
    if (pagina.length < 1000) break
  }

  return new Response(gerarCsv(linhas, request.nextUrl.origin), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nomeArquivoCsv(hojeBrasilia(new Date()))}"`,
      'Cache-Control': 'no-store',
      'X-Linhas-Total': String(total),
      'X-Linhas-Exportadas': String(linhas.length),
    },
  })
}
